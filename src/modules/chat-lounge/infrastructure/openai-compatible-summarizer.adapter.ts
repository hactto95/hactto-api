import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import type { ClientRequest } from 'node:http';
import * as http from 'node:http';
import * as https from 'node:https';
import { LlmHttpError } from './gemini-summarizer.adapter';
import {
  ILlmSummarizerPort,
  SummarizeInput,
  SummarizeOutput,
} from './llm-summarizer.port';
import {
  buildSummarySystemPrompt,
  buildSummaryUserPrompt,
  parseSummaryJson,
} from './summary-prompt-builder';

export const DEFAULT_FALLBACK_LLM_BASE_URL = 'https://api.groq.com/openai/v1';
export const DEFAULT_FALLBACK_LLM_MODEL = 'openai/gpt-oss-120b';
export const DEFAULT_FALLBACK_LLM_SECONDARY_MODEL = 'qwen/qwen3.8-27b';
export const DEFAULT_FALLBACK_LLM_TERTIARY_MODEL = 'openai/gpt-oss-20b';
export const DEFAULT_FALLBACK_LLM_TIMEOUT_MS = 35 * 1000; // 35 seconds

export interface OpenAiCompatibleSummarizeOptions {
  modelOverride?: string;
  timeoutMs?: number;
  maxAttempts?: number;
}

export class OpenAiCompatibleTimeoutError extends Error {
  constructor(
    public readonly model: string,
    public readonly timeoutMs: number,
  ) {
    super(`Fallback LLM API request timed out after ${timeoutMs}ms (${model})`);
    this.name = 'OpenAiCompatibleTimeoutError';
  }
}

interface HttpJsonResponse {
  ok: boolean;
  status: number;
  bodyText: string;
}

interface ChatCompletionPayload {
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
export class OpenAiCompatibleSummarizerAdapter
  implements ILlmSummarizerPort, OnModuleDestroy
{
  private readonly logger = new Logger(OpenAiCompatibleSummarizerAdapter.name);
  private readonly retryDelaysMs =
    process.env.NODE_ENV === 'test' ? [0, 0] : [1500, 3500];
  private readonly activeRequests = new Set<ClientRequest>();

  onModuleDestroy(): void {
    for (const req of this.activeRequests) {
      req.destroy(new Error('Application shutting down'));
    }
    this.activeRequests.clear();
  }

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
    const url = raw && raw.length > 0 ? raw : DEFAULT_FALLBACK_LLM_BASE_URL;
    return url.replace(/\/+$/, '');
  }

  isGroqBaseUrl(): boolean {
    return this.getBaseUrl().toLowerCase().includes('api.groq.com');
  }

  getModelName(): string {
    const raw = process.env.FALLBACK_LLM_MODEL?.trim();
    return raw && raw.length > 0 ? raw : DEFAULT_FALLBACK_LLM_MODEL;
  }

  getCandidateModels(): string[] {
    const configured = [
      process.env.FALLBACK_LLM_MODEL?.trim(),
      process.env.FALLBACK_LLM_SECONDARY_MODEL?.trim(),
    ].filter((m): m is string => Boolean(m && m.length > 0));

    if (!this.isGroqBaseUrl()) {
      return configured.length > 0
        ? Array.from(new Set(configured))
        : [DEFAULT_FALLBACK_LLM_MODEL];
    }

    const candidates = [
      ...configured,
      DEFAULT_FALLBACK_LLM_MODEL,
      DEFAULT_FALLBACK_LLM_SECONDARY_MODEL,
      DEFAULT_FALLBACK_LLM_TERTIARY_MODEL,
    ];
    return Array.from(new Set(candidates));
  }

  getTimeoutMs(): number {
    const raw = process.env.FALLBACK_LLM_TIMEOUT_MS?.trim();
    if (!raw) {
      return DEFAULT_FALLBACK_LLM_TIMEOUT_MS;
    }
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.floor(parsed);
    }
    return DEFAULT_FALLBACK_LLM_TIMEOUT_MS;
  }

  async summarize(input: SummarizeInput): Promise<SummarizeOutput> {
    return this.summarizeWithOptions(input);
  }

  async summarizeWithOptions(
    input: SummarizeInput,
    options?: OpenAiCompatibleSummarizeOptions,
  ): Promise<SummarizeOutput> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error(
        'FALLBACK_LLM_API_KEY (or GROQ_API_KEY) is not configured in environment variables.',
      );
    }

    const baseUrl = this.getBaseUrl();
    const model = options?.modelOverride?.trim() || this.getModelName();
    const timeoutMs = options?.timeoutMs ?? this.getTimeoutMs();
    const maxAttempts = options?.maxAttempts ?? 2;
    const systemPrompt = buildSummarySystemPrompt(input);
    const userPrompt = buildSummaryUserPrompt(input);
    const startedAt = Date.now();

    const response = await this.callWithRetry(
      `${baseUrl}/chat/completions`,
      apiKey,
      model,
      systemPrompt,
      userPrompt,
      timeoutMs,
      maxAttempts,
    );

    const data = JSON.parse(response.bodyText) as ChatCompletionPayload;
    const choice = data?.choices?.[0];
    const finishReason = choice?.finish_reason;

    if (finishReason === 'length') {
      throw new Error(
        `Fallback LLM API response truncated (finish_reason=length, model=${model})`,
      );
    }

    const rawText = choice?.message?.content?.trim() ?? '';
    if (!rawText) {
      throw new Error(
        `Fallback LLM API returned empty summary text (${model})`,
      );
    }

    const parsed = parseSummaryJson(rawText, input);
    const promptTokens = data?.usage?.prompt_tokens ?? 0;
    const completionTokens = data?.usage?.completion_tokens ?? 0;
    const durationMs = Date.now() - startedAt;

    this.logger.log(
      `Fallback LLM summary completed (scope=${input.scope}, room=${input.roomSlug ?? 'global'}, model=${model}, messages=${input.messages?.length ?? 0}, durationMs=${durationMs}, promptTokens=${promptTokens}, completionTokens=${completionTokens}, finishReason=${finishReason ?? 'UNKNOWN'})`,
    );

    return {
      hasRelevantDiscussion: parsed.hasRelevantDiscussion,
      relevanceReason: parsed.relevanceReason,
      title: parsed.title,
      content: parsed.content,
      modelName: `fallback:${model}`,
      promptTokens,
      completionTokens,
    };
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

  protected postJson(
    url: string,
    apiKey: string,
    body: string,
    model: string,
    timeoutMs: number,
  ): Promise<HttpJsonResponse> {
    return new Promise((resolve, reject) => {
      const parsedUrl = new URL(url);
      const isHttp = parsedUrl.protocol === 'http:';
      const transport = isHttp ? http : https;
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

      const req = transport.request(
        {
          protocol: parsedUrl.protocol,
          hostname: parsedUrl.hostname,
          port: parsedUrl.port ? Number(parsedUrl.port) : isHttp ? 80 : 443,
          path: `${parsedUrl.pathname}${parsedUrl.search}`,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': bodyBuffer.byteLength,
            Authorization: `Bearer ${apiKey}`,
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
        const timeoutErr = new OpenAiCompatibleTimeoutError(model, timeoutMs);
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

  private async callWithRetry(
    url: string,
    apiKey: string,
    model: string,
    systemPrompt: string,
    userPrompt: string,
    timeoutMs: number,
    maxAttempts: number,
  ): Promise<HttpJsonResponse> {
    const body = JSON.stringify({
      model,
      temperature: 0.3,
      max_tokens: 1800,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    });

    let lastHttpError: LlmHttpError | null = null;
    let lastError = 'Unknown error';

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await this.postJson(
          url,
          apiKey,
          body,
          model,
          timeoutMs,
        );

        if (response.ok) {
          return response;
        }

        const errText = response.bodyText || '';
        const httpErr = new LlmHttpError(
          'FallbackLLM',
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
          `Fallback LLM retryable response (${model}, attempt ${attempt}/${maxAttempts}): ${lastError}`,
        );
      } catch (err: unknown) {
        if (err instanceof OpenAiCompatibleTimeoutError) {
          this.logger.error(
            `Fallback LLM timed out without retry (${model}, timeoutMs=${timeoutMs}): ${err.message}`,
          );
          throw err;
        }
        if (err instanceof LlmHttpError) {
          throw err;
        }
        lastHttpError = null;
        lastError = err instanceof Error ? err.message : String(err);
        this.logger.warn(
          `Fallback LLM request failed (${model}, attempt ${attempt}/${maxAttempts}): ${lastError}`,
        );
      }

      if (attempt < maxAttempts) {
        const delayMs = this.retryDelaysMs[attempt - 1] ?? 3500;
        await this.sleep(delayMs);
      }
    }

    if (lastHttpError) {
      throw lastHttpError;
    }

    throw new Error(
      `Fallback LLM failed after ${maxAttempts} attempts (${model}): ${lastError}`,
    );
  }
}
