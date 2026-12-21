import { Injectable, Logger } from '@nestjs/common';

export const DEFAULT_GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
export const DEFAULT_GROQ_PRIMARY_MODEL = 'openai/gpt-oss-120b';
export const DEFAULT_GROQ_SECONDARY_MODEL = 'qwen/qwen3.8-27b';
export const DEFAULT_GROQ_TERTIARY_MODEL = 'openai/gpt-oss-20b';
export const DEFAULT_GROQ_TIMEOUT_MS = 45000;

export interface GroqCompletionOptions {
  systemPrompt?: string;
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

export interface GroqCompletionResult {
  text: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
}

interface OpenAiChatCompletionResponse {
  choices?: Array<{
    finish_reason?: string;
    message?: {
      content?: string | null;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
  };
}

@Injectable()
export class GroqFallbackService {
  private readonly logger = new Logger(GroqFallbackService.name);
  private readonly retryDelaysMs =
    process.env.NODE_ENV === 'test' ? [0, 0] : [1500, 3500];

  getApiKey(): string | null {
    const key =
      process.env.FALLBACK_LLM_API_KEY?.trim() ||
      process.env.GROQ_API_KEY?.trim();
    return key && key.length > 0 ? key : null;
  }

  isConfigured(): boolean {
    return this.getApiKey() !== null;
  }

  getBaseUrl(): string {
    const raw = process.env.FALLBACK_LLM_BASE_URL?.trim();
    const url = raw && raw.length > 0 ? raw : DEFAULT_GROQ_BASE_URL;
    return url.replace(/\/+$/, '');
  }

  getCandidateModels(): string[] {
    const candidates = [
      process.env.FALLBACK_LLM_MODEL?.trim(),
      process.env.FALLBACK_LLM_SECONDARY_MODEL?.trim(),
      DEFAULT_GROQ_PRIMARY_MODEL,
      DEFAULT_GROQ_SECONDARY_MODEL,
      DEFAULT_GROQ_TERTIARY_MODEL,
    ].filter((m): m is string => Boolean(m && m.length > 0));

    return Array.from(new Set(candidates));
  }

  getTimeoutMs(override?: number): number {
    if (override && Number.isFinite(override) && override > 0) {
      return Math.floor(override);
    }
    const raw = process.env.FALLBACK_LLM_TIMEOUT_MS?.trim();
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) {
        return Math.floor(parsed);
      }
    }
    return DEFAULT_GROQ_TIMEOUT_MS;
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

  private sleep(ms: number): Promise<void> {
    if (ms <= 0) return Promise.resolve();
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async generateText(
    prompt: string,
    options?: GroqCompletionOptions,
  ): Promise<GroqCompletionResult> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error(
        'FALLBACK_LLM_API_KEY is not configured in environment variables.',
      );
    }

    const baseUrl = this.getBaseUrl();
    const models = this.getCandidateModels();
    const timeoutMs = this.getTimeoutMs(options?.timeoutMs);
    let lastError = 'Unknown Groq fallback error';

    for (let mIdx = 0; mIdx < models.length; mIdx++) {
      const model = models[mIdx];
      const maxAttempts = mIdx === 0 ? 2 : 1;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const startedAt = Date.now();
        try {
          const messages: Array<{ role: 'system' | 'user'; content: string }> =
            [];
          if (options?.systemPrompt) {
            messages.push({ role: 'system', content: options.systemPrompt });
          }
          messages.push({ role: 'user', content: prompt });

          const body: Record<string, unknown> = {
            model,
            messages,
            temperature: options?.temperature ?? 0.7,
            max_tokens: options?.maxTokens ?? 4096,
          };

          if (options?.jsonMode) {
            body.response_format = { type: 'json_object' };
          }

          const response = await fetch(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(timeoutMs),
          });

          if (!response.ok) {
            const errText = await response.text().catch(() => '');
            lastError = `HTTP ${response.status}${errText ? ` - ${errText.slice(0, 300)}` : ''}`;

            const isModelNotFound =
              response.status === 404 || errText.includes('model_not_found');

            if (isModelNotFound && mIdx < models.length - 1) {
              this.logger.warn(
                `Groq fallback model unavailable (${model}, HTTP ${response.status}). Failing over to next candidate model...`,
              );
              break;
            }

            if (!this.isRetryableStatus(response.status)) {
              throw new Error(
                `Groq fallback API error (${model}): ${lastError}`,
              );
            }

            this.logger.warn(
              `Groq fallback retryable response on ${model} (attempt ${attempt}/${maxAttempts}): ${lastError}`,
            );

            // On 429 rate-limit, immediately fail over to secondary model if available
            if (response.status === 429 && mIdx < models.length - 1) {
              break;
            }
          } else {
            const data =
              (await response.json()) as OpenAiChatCompletionResponse;
            const choice = data?.choices?.[0];
            const text = choice?.message?.content?.trim() ?? '';

            if (!text) {
              lastError = `Groq fallback returned empty text (${model})`;
              this.logger.warn(lastError);
            } else {
              const durationMs = Date.now() - startedAt;
              const promptTokens = data?.usage?.prompt_tokens ?? 0;
              const completionTokens = data?.usage?.completion_tokens ?? 0;

              this.logger.log(
                `Groq fallback succeeded (model=${model}, durationMs=${durationMs}, promptTokens=${promptTokens}, completionTokens=${completionTokens}, finishReason=${choice?.finish_reason ?? 'UNKNOWN'})`,
              );

              return {
                text,
                model,
                promptTokens,
                completionTokens,
              };
            }
          }
        } catch (err: any) {
          if (
            err instanceof Error &&
            err.message.startsWith('Groq fallback API error')
          ) {
            throw err;
          }
          lastError = err?.message || String(err);
          this.logger.warn(
            `Groq fallback request failed on ${model} (attempt ${attempt}/${maxAttempts}): ${lastError}`,
          );
        }

        if (attempt < maxAttempts) {
          await this.sleep(this.retryDelaysMs[attempt - 1] ?? 1500);
        }
      }
    }

    throw new Error(`Groq fallback exhausted all models: ${lastError}`);
  }
}
