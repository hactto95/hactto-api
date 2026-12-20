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
const COOLDOWN_MODEL_DEPRECATED_SEC = 60 * 60; // 1 hour (404 / 410)
const SECONDARY_GEMINI_TIMEOUT_MS = 40 * 1000; // 40 seconds
const CONSECUTIVE_TIMEOUT_THRESHOLD = 2;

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

      const extraGeminiRaw = process.env.GEMINI_FALLBACK_MODELS?.trim() || '';
      const extraGeminiModels = extraGeminiRaw
        .split(',')
        .map((m) => m.trim())
        .filter((m) => m.length > 0 && !seenGeminiModels.has(m));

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
      const fallbackModel = this.openAiCompatibleAdapter.getModelName();
      candidates.push({
        key: `openai-compatible:${fallbackModel}`,
        provider: 'openai-compatible',
        model: fallbackModel,
        isPrimary: candidates.length === 0,
      });
    }

    return candidates;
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

    for (const candidate of executionOrder) {
      try {
        const result = await this.executeCandidate(candidate, effectiveInput);
        await this.loungeRedis.resetLlmTimeoutCount(candidate.key);
        return result;
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        errors.push(`[${candidate.key}] ${errMsg}`);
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
  ): Promise<SummarizeOutput> {
    if (candidate.provider === 'gemini') {
      return this.geminiAdapter.summarizeWithOptions(input, {
        modelOverride: candidate.model,
        timeoutMs: candidate.isPrimary
          ? this.geminiAdapter.getTimeoutMs()
          : SECONDARY_GEMINI_TIMEOUT_MS,
        thinkingLevel: candidate.isPrimary ? input.thinkingLevel : 'off',
        maxAttempts: 2,
      });
    }

    return this.openAiCompatibleAdapter.summarize(input);
  }

  private async recordFailureAndCooldown(
    candidate: CandidateTier,
    err: unknown,
  ): Promise<void> {
    if (err instanceof LlmHttpError) {
      if (err.status === 404 || err.status === 410) {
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
