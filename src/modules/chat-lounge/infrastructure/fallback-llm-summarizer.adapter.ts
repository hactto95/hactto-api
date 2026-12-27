import { Injectable, Logger } from '@nestjs/common';
import {
  GeminiSummarizerAdapter,
  GeminiTimeoutError,
  LlmHttpError,
} from './gemini-summarizer.adapter';
import {
  ILlmSummarizerPort,
  SummarizeInput,
  SummarizeOutput,
} from './llm-summarizer.port';
import { LoungeRedisService } from './lounge-redis.service';
import {
  OpenAiCompatibleSummarizerAdapter,
  OpenAiCompatibleTimeoutError,
} from './openai-compatible-summarizer.adapter';
import {
  DEFAULT_AI_SUMMARY_DISCLAIMER,
  filterMessagesForSummary,
} from './summary-prompt-builder';

const COOLDOWN_SERVICE_UNAVAILABLE_SEC = 10 * 60; // 10 minutes (503 / 429 / 2x timeout)
const COOLDOWN_MODEL_DEPRECATED_SEC = 60 * 60; // 1 hour (404 / 410 / decommissioned)
const SECONDARY_GEMINI_TIMEOUT_MS = 35 * 1000; // 35 seconds
const FALLBACK_OPENAI_TIMEOUT_MS = 30 * 1000; // 30 seconds
const DEFAULT_ROOM_SUMMARY_DEADLINE_MS = 90 * 1000; // 90 seconds per room budget
const MIN_REMAINING_BUDGET_MS = 5 * 1000;
const CONSECUTIVE_TIMEOUT_THRESHOLD = 2;
const DEFAULT_GEMINI_FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
];
const MAX_TIER_ERROR_CHARS = 140;

interface CandidateTier {
  key: string;
  provider: 'gemini' | 'openai-compatible';
  model: string;
  isPrimary: boolean;
}

@Injectable()
export class FallbackLlmSummarizerAdapter implements ILlmSummarizerPort {
  private readonly logger = new Logger(FallbackLlmSummarizerAdapter.name);

  constructor(
    private readonly geminiAdapter: GeminiSummarizerAdapter,
    private readonly openAiCompatibleAdapter: OpenAiCompatibleSummarizerAdapter,
    private readonly loungeRedis: LoungeRedisService,
  ) {}

  private buildCandidateChain(input: SummarizeInput): CandidateTier[] {
    const candidates: CandidateTier[] = [];
    const seenGeminiModels = new Set<string>();

    const primaryGeminiModel =
      input.modelOverride?.trim() ||
      process.env.GEMINI_MODEL?.trim() ||
      'gemini-4-hydrogen';

    if (process.env.GEMINI_API_KEY?.trim()) {
      seenGeminiModels.add(primaryGeminiModel);
      candidates.push({
        key: `gemini:${primaryGeminiModel}`,
        provider: 'gemini',
        model: primaryGeminiModel,
        isPrimary: true,
      });

      const envFallbackRaw = process.env.GEMINI_FALLBACK_MODELS;
      const extraGeminiModels =
        envFallbackRaw !== undefined
          ? envFallbackRaw
              .split(',')
              .map((m) => m.trim())
              .filter((m) => m.length > 0 && !seenGeminiModels.has(m))
          : DEFAULT_GEMINI_FALLBACK_MODELS.filter(
              (m) => !seenGeminiModels.has(m),
            );

      for (const fallbackModel of extraGeminiModels) {
        seenGeminiModels.add(fallbackModel);
        candidates.push({
          key: `gemini:${fallbackModel}`,
          provider: 'gemini',
          model: fallbackModel,
          isPrimary: false,
        });
      }
    }

    if (this.openAiCompatibleAdapter.isConfigured()) {
      const openAiModels =
        typeof this.openAiCompatibleAdapter.getCandidateModels === 'function'
          ? this.openAiCompatibleAdapter.getCandidateModels()
          : [this.openAiCompatibleAdapter.getModelName()];

      for (const fallbackModel of openAiModels) {
        candidates.push({
          key: `openai-compatible:${fallbackModel}`,
          provider: 'openai-compatible',
          model: fallbackModel,
          isPrimary: candidates.length === 0,
        });
      }
    }

    return candidates;
  }

  private getDeadlineBudgetMs(): number {
    const raw = process.env.LOUNGE_SUMMARY_DEADLINE_MS?.trim();
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= MIN_REMAINING_BUDGET_MS) {
        return Math.floor(parsed);
      }
    }
    return DEFAULT_ROOM_SUMMARY_DEADLINE_MS;
  }

  private compactTierError(errMsg: string): string {
    const singleLine = errMsg.replace(/\s+/g, ' ').trim();
    if (singleLine.length <= MAX_TIER_ERROR_CHARS) {
      return singleLine;
    }
    return `${singleLine.slice(0, MAX_TIER_ERROR_CHARS - 1)}…`;
  }

  async summarize(input: SummarizeInput): Promise<SummarizeOutput> {
    let effectiveInput = input;

    // Conservative noise gate for ROOM_DAILY before calling any LLM
    if (input.scope === 'ROOM_DAILY' && Array.isArray(input.messages)) {
      const filterResult = filterMessagesForSummary(input.messages);
      if (filterResult.removedCount > 0) {
        this.logger.log(
          `Pre-filter stripped ${filterResult.removedCount}/${filterResult.originalCount} noise message(s) for room=${input.roomSlug ?? 'unknown'}`,
        );
      }

      if (
        filterResult.originalCount > 0 &&
        filterResult.filtered.length === 0
      ) {
        this.logger.log(
          `Skipping LLM call for room=${input.roomSlug ?? 'unknown'}: all ${filterResult.originalCount} messages were pure noise`,
        );
        return {
          hasRelevantDiscussion: false,
          relevanceReason:
            '유효한 로또 토론 메시지 없음 (단순 인사·자모·잡담 사전 필터링)',
          title: '',
          content: {
            headline: '',
            keyPoints: [],
            sentimentNote: '',
            disclaimer: DEFAULT_AI_SUMMARY_DISCLAIMER,
          },
          modelName: 'pre-filter:skipped',
          promptTokens: 0,
          completionTokens: 0,
        };
      }

      effectiveInput = {
        ...input,
        messages: filterResult.filtered,
      };
    }

    const candidates = this.buildCandidateChain(effectiveInput);
    if (candidates.length === 0) {
      throw new Error(
        'No LLM summarizer provider is configured (set GEMINI_API_KEY or FALLBACK_LLM_API_KEY).',
      );
    }

    // Check cooldown status for each tier; if all tiers are in cooldown, still try all in order
    const cooldownFlags = await Promise.all(
      candidates.map((c) => this.loungeRedis.isLlmModelInCooldown(c.key)),
    );
    const activeCandidates = candidates.filter((_, idx) => !cooldownFlags[idx]);
    const executionOrder =
      activeCandidates.length > 0 ? activeCandidates : candidates;

    if (
      activeCandidates.length > 0 &&
      activeCandidates.length < candidates.length
    ) {
      const skippedKeys = candidates
        .filter((_, idx) => cooldownFlags[idx])
        .map((c) => c.key)
        .join(', ');
      this.logger.warn(
        `Skipping cooled-down LLM tier(s) [${skippedKeys}] for room=${effectiveInput.roomSlug ?? 'global'}`,
      );
    }

    const errors: string[] = [];
    const deadlineAt = Date.now() + this.getDeadlineBudgetMs();

    for (const candidate of executionOrder) {
      const remainingMs = deadlineAt - Date.now();
      if (errors.length > 0 && remainingMs < MIN_REMAINING_BUDGET_MS) {
        errors.push(
          `[budget] Remaining deadline budget exhausted (${Math.max(0, remainingMs)}ms left), skipped remaining tier(s)`,
        );
        break;
      }

      try {
        const result = await this.executeCandidate(
          candidate,
          effectiveInput,
          remainingMs,
        );
        await this.loungeRedis.resetLlmTimeoutCount(candidate.key);
        return result;
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        errors.push(`[${candidate.key}] ${this.compactTierError(errMsg)}`);
        await this.recordFailureAndCooldown(candidate, err);
        this.logger.warn(
          `LLM tier failed (${candidate.key}) for room=${effectiveInput.roomSlug ?? 'global'}: ${errMsg}`,
        );
      }
    }

    throw new Error(
      `All LLM summarizer tiers failed (${errors.length}): ${errors.join(' | ')}`,
    );
  }

  private async executeCandidate(
    candidate: CandidateTier,
    input: SummarizeInput,
    remainingBudgetMs: number,
  ): Promise<SummarizeOutput> {
    if (candidate.provider === 'gemini') {
      const baseTimeoutMs = candidate.isPrimary
        ? this.geminiAdapter.getTimeoutMs()
        : SECONDARY_GEMINI_TIMEOUT_MS;
      const effectiveTimeoutMs = Math.max(
        MIN_REMAINING_BUDGET_MS,
        Math.min(baseTimeoutMs, remainingBudgetMs),
      );
      return this.geminiAdapter.summarizeWithOptions(input, {
        modelOverride: candidate.model,
        timeoutMs: effectiveTimeoutMs,
        thinkingLevel: candidate.isPrimary ? input.thinkingLevel : 'off',
        maxAttempts: candidate.isPrimary ? 2 : 1,
      });
    }

    if (
      typeof this.openAiCompatibleAdapter.summarizeWithOptions === 'function'
    ) {
      const baseTimeoutMs =
        typeof this.openAiCompatibleAdapter.getTimeoutMs === 'function'
          ? this.openAiCompatibleAdapter.getTimeoutMs()
          : FALLBACK_OPENAI_TIMEOUT_MS;
      const effectiveTimeoutMs = Math.max(
        MIN_REMAINING_BUDGET_MS,
        Math.min(baseTimeoutMs, remainingBudgetMs),
      );
      return this.openAiCompatibleAdapter.summarizeWithOptions(input, {
        modelOverride: candidate.model,
        timeoutMs: effectiveTimeoutMs,
        maxAttempts: candidate.isPrimary ? 2 : 1,
      });
    }

    return this.openAiCompatibleAdapter.summarize(input);
  }

  private async recordFailureAndCooldown(
    candidate: CandidateTier,
    err: unknown,
  ): Promise<void> {
    if (err instanceof LlmHttpError) {
      const lowerDetail = (err.detail || err.message || '').toLowerCase();
      const isDecommissioned =
        err.status === 404 ||
        err.status === 410 ||
        (err.status === 400 &&
          (lowerDetail.includes('decommissioned') ||
            lowerDetail.includes('model_not_found')));

      if (isDecommissioned) {
        this.logger.error(
          `Model ${candidate.key} returned HTTP ${err.status} (deprecated/not found); placing in 1h cooldown`,
        );
        await this.loungeRedis.setLlmModelCooldown(
          candidate.key,
          COOLDOWN_MODEL_DEPRECATED_SEC,
          `http_${err.status}`,
        );
        return;
      }
      if (err.status === 503 || err.status === 429) {
        await this.loungeRedis.setLlmModelCooldown(
          candidate.key,
          COOLDOWN_SERVICE_UNAVAILABLE_SEC,
          `http_${err.status}`,
        );
        return;
      }
      // General HTTP 400 (prompt/schema/request error) fails over without poisoning model cooldown
      return;
    }

    if (
      err instanceof GeminiTimeoutError ||
      err instanceof OpenAiCompatibleTimeoutError
    ) {
      const timeoutCount = await this.loungeRedis.incrementLlmTimeoutCount(
        candidate.key,
        COOLDOWN_SERVICE_UNAVAILABLE_SEC,
      );
      if (timeoutCount >= CONSECUTIVE_TIMEOUT_THRESHOLD) {
        this.logger.warn(
          `Model ${candidate.key} hit ${timeoutCount} consecutive timeouts; placing in 10m cooldown`,
        );
        await this.loungeRedis.setLlmModelCooldown(
          candidate.key,
          COOLDOWN_SERVICE_UNAVAILABLE_SEC,
          'consecutive_timeout',
        );
      }
    }
  }
}
