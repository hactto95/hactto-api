import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import type { ClientRequest } from 'node:http';
import * as https from 'node:https';
import {
  ILlmSummarizerPort,
  SummarizeInput,
  SummarizeOutput,
} from './llm-summarizer.port';
import {
  DEFAULT_AI_SUMMARY_DISCLAIMER,
  GEMINI_SUMMARY_RESPONSE_SCHEMA,
  buildSummarySystemPrompt,
  buildSummaryUserPrompt,
  parseSummaryJson,
} from './summary-prompt-builder';

export { DEFAULT_AI_SUMMARY_DISCLAIMER };

export const DEFAULT_GEMINI_SUMMARY_TIMEOUT_MS = 80 * 1000; // 80 seconds

export class GeminiTimeoutError extends Error {
  constructor(
    public readonly model: string,
    public readonly timeoutMs: number,
  ) {
    super(`Gemini API request timed out after ${timeoutMs}ms (${model})`);
    this.name = 'GeminiTimeoutError';
  }
}

export class LlmHttpError extends Error {
  constructor(
    public readonly provider: string,
    public readonly model: string,
    public readonly status: number,
    public readonly detail: string,
  ) {
    super(
      `${provider} API error (${model}): HTTP ${status}${detail ? ` - ${detail}` : ''}`,
    );
    this.name = 'LlmHttpError';
  }
}

export interface GeminiSummarizeOptions {
  modelOverride?: string;
  timeoutMs?: number;
  maxAttempts?: number;
  thinkingLevel?: string;
}

interface HttpJsonResponse {
  ok: boolean;
  status: number;
  bodyText: string;
}

interface GeminiCandidatePart {
  text?: string;
  thought?: boolean;
}

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: GeminiCandidatePart[];
    };
    finishReason?: string;
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
  };
}

@Injectable()
export class GeminiSummarizerAdapter
  implements ILlmSummarizerPort, OnModuleDestroy
{
  private readonly logger = new Logger(GeminiSummarizerAdapter.name);
  private readonly retryDelaysMs =
    process.env.NODE_ENV === 'test' ? [0, 0] : [2000, 5000];
  private readonly activeRequests = new Set<ClientRequest>();

  onModuleDestroy(): void {
    for (const req of this.activeRequests) {
      req.destroy(new Error('Application shutting down'));
    }
    this.activeRequests.clear();
  }

  getTimeoutMs(): number {
    const raw = process.env.GEMINI_SUMMARY_TIMEOUT_MS?.trim();
    if (!raw) {
      return DEFAULT_GEMINI_SUMMARY_TIMEOUT_MS;
    }
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.floor(parsed);
    }
    return DEFAULT_GEMINI_SUMMARY_TIMEOUT_MS;
  }

  async summarize(input: SummarizeInput): Promise<SummarizeOutput> {
    return this.summarizeWithOptions(input);
  }

  async summarizeWithOptions(
    input: SummarizeInput,
    options?: GeminiSummarizeOptions,
  ): Promise<SummarizeOutput> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error(
        'GEMINI_API_KEY is not configured in environment variables.',
      );
    }

    const model =
      options?.modelOverride?.trim() ||
      input.modelOverride?.trim() ||
      process.env.GEMINI_MODEL ||
      'gemini-4-hydrogen';

    const thinkingLevel = options?.thinkingLevel ?? input.thinkingLevel;
    const timeoutMs = options?.timeoutMs ?? this.getTimeoutMs();
    const maxAttempts = options?.maxAttempts ?? 2;

    const systemInstruction = buildSummarySystemPrompt(input);
    const userPrompt = buildSummaryUserPrompt(input);
    const startedAt = Date.now();

    const response = await this.callGeminiWithRetry(
      model,
      apiKey,
      systemInstruction,
      userPrompt,
      thinkingLevel,
      timeoutMs,
      maxAttempts,
    );

    const data = JSON.parse(response.bodyText) as GeminiResponsePayload;
    const candidate = data?.candidates?.[0];
    const finishReason = candidate?.finishReason;

    if (finishReason === 'MAX_TOKENS') {
      throw new Error(
        `Gemini API response truncated (finishReason=MAX_TOKENS, model=${model})`,
      );
    }

    const rawText = this.extractTextFromCandidate(candidate);

    if (!rawText) {
      throw new Error(`Gemini API returned empty summary text (${model})`);
    }

    const parsed = parseSummaryJson(rawText, input);
    const promptTokens = data?.usageMetadata?.promptTokenCount ?? 0;
    const completionTokens = data?.usageMetadata?.candidatesTokenCount ?? 0;
    const durationMs = Date.now() - startedAt;

    this.logger.log(
      `Gemini summary completed (scope=${input.scope}, room=${input.roomSlug ?? 'global'}, model=${model}, messages=${input.messages?.length ?? 0}, durationMs=${durationMs}, promptTokens=${promptTokens}, completionTokens=${completionTokens}, finishReason=${finishReason ?? 'UNKNOWN'})`,
    );

    return {
      hasRelevantDiscussion: parsed.hasRelevantDiscussion,
      relevanceReason: parsed.relevanceReason,
      title: parsed.title,
      content: parsed.content,
      modelName: model,
      promptTokens,
      completionTokens,
    };
  }

  private buildGenerationConfig(
    model: string,
    thinkingLevel?: string,
  ): Record<string, unknown> {
    const config: Record<string, unknown> = {
      responseMimeType: 'application/json',
      responseSchema: GEMINI_SUMMARY_RESPONSE_SCHEMA,
      temperature: 0.3,
      maxOutputTokens: 1800,
    };

    const isThinkingCapable = /gemini-(?:2\.5|3|4)/i.test(model);
    if (isThinkingCapable) {
      const isFlashOrLite = /flash|lite/i.test(model);
      const level = thinkingLevel?.toLowerCase();
      if (level === 'off' || level === 'none' || isFlashOrLite) {
        config.thinkingConfig = { thinkingBudget: 0 };
      } else if (level === 'high') {
        config.thinkingConfig = { thinkingBudget: 512 };
      } else {
        config.thinkingConfig = { thinkingBudget: 256 };
      }
    }

    return config;
  }

  private isRetryableStatus(status: number): boolean {
    return (
      status === 429 ||
      status === 500 ||
      status === 502 ||
      status === 503 ||
      status === 504
    );
  }

  private getBackoffWithJitter(attemptIndex: number): number {
    const base = this.retryDelaysMs[attemptIndex] ?? 5000;
    if (base <= 0) return 0;
    const jitter = Math.floor(Math.random() * 500);
    return base + jitter;
  }

  private sleep(ms: number): Promise<void> {
    if (ms <= 0) return Promise.resolve();
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  protected postJson(
    url: string,
    body: string,
    model: string,
    timeoutMs: number,
  ): Promise<HttpJsonResponse> {
    return new Promise((resolve, reject) => {
      const parsedUrl = new URL(url);
      const bodyBuffer = Buffer.from(body, 'utf8');
      let settled = false;

      const finishResolve = (res: HttpJsonResponse) => {
        if (settled) return;
        settled = true;
        resolve(res);
      };

      const finishReject = (err: Error) => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      const req = https.request(
        {
          protocol: parsedUrl.protocol,
          hostname: parsedUrl.hostname,
          port: parsedUrl.port ? Number(parsedUrl.port) : 443,
          path: `${parsedUrl.pathname}${parsedUrl.search}`,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': bodyBuffer.byteLength,
            'Accept-Encoding': 'identity',
          },
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer | string) => {
            chunks.push(
              typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk,
            );
          });
          res.on('end', () => {
            const status = res.statusCode ?? 0;
            const bodyText = Buffer.concat(chunks).toString('utf8');
            finishResolve({
              ok: status >= 200 && status < 300,
              status,
              bodyText,
            });
          });
          res.on('error', (err) => {
            finishReject(err);
          });
        },
      );

      this.activeRequests.add(req);
      req.on('close', () => {
        this.activeRequests.delete(req);
      });

      req.on('socket', (socket) => {
        socket.setKeepAlive(true, 30_000);
      });

      const timer = setTimeout(() => {
        const timeoutErr = new GeminiTimeoutError(model, timeoutMs);
        req.destroy(timeoutErr);
        finishReject(timeoutErr);
      }, timeoutMs);

      req.on('close', () => {
        clearTimeout(timer);
      });

      req.on('error', (err) => {
        clearTimeout(timer);
        finishReject(err);
      });

      req.write(bodyBuffer);
      req.end();
    });
  }

  private async callGeminiWithRetry(
    model: string,
    apiKey: string,
    systemInstruction: string,
    userPrompt: string,
    thinkingLevel: string | undefined,
    timeoutMs: number,
    maxAttempts: number,
  ): Promise<HttpJsonResponse> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const body = JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: this.buildGenerationConfig(model, thinkingLevel),
    });

    let lastHttpError: LlmHttpError | null = null;
    let lastError = 'Unknown error';

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await this.postJson(url, body, model, timeoutMs);

        if (response.ok) {
          return response;
        }

        const errText = response.bodyText || '';
        const httpErr = new LlmHttpError(
          'Gemini',
          model,
          response.status,
          errText.slice(0, 300),
        );
        lastHttpError = httpErr;
        lastError = httpErr.message;

        if (!this.isRetryableStatus(response.status)) {
          throw httpErr;
        }

        this.logger.warn(
          `Gemini summarizer retryable response (${model}, attempt ${attempt}/${maxAttempts}): ${lastError}`,
        );
      } catch (err: unknown) {
        if (err instanceof GeminiTimeoutError) {
          this.logger.error(
            `Gemini summarizer timed out without retry (${model}, timeoutMs=${timeoutMs}): ${err.message}`,
          );
          throw err;
        }
        if (err instanceof LlmHttpError) {
          throw err;
        }
        lastHttpError = null;
        lastError = err instanceof Error ? err.message : String(err);
        this.logger.warn(
          `Gemini summarizer request failed (${model}, attempt ${attempt}/${maxAttempts}): ${lastError}`,
        );
      }

      if (attempt < maxAttempts) {
        const delayMs = this.getBackoffWithJitter(attempt - 1);
        await this.sleep(delayMs);
      }
    }

    if (lastHttpError) {
      throw lastHttpError;
    }

    throw new Error(
      `Gemini summarizer failed after ${maxAttempts} attempts (${model}): ${lastError}`,
    );
  }

  private extractTextFromCandidate(
    candidate?: NonNullable<GeminiResponsePayload['candidates']>[number],
  ): string {
    const parts = candidate?.content?.parts ?? [];
    const nonThought = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
      .trim();

    if (nonThought) {
      return nonThought;
    }

    return parts
      .filter((p) => typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
      .trim();
  }
}
