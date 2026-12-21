import { GeminiService } from './gemini.service';
import { GroqFallbackService } from './groq-fallback.service';

describe('GroqFallbackService & GeminiService fallback', () => {
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    process.env.NODE_ENV = 'test';
  });

  afterEach(() => {
    global.fetch = originalFetch;
    process.env = { ...originalEnv };
    jest.restoreAllMocks();
  });

  it('fails over from deprecated/404 model to live Groq production model automatically', async () => {
    process.env.FALLBACK_LLM_API_KEY = 'test-groq-key';
    process.env.FALLBACK_LLM_MODEL = 'llama-3.3-70b-versatile';

    const mockFetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        text: jest
          .fn()
          .mockResolvedValue('{"error":{"code":"model_not_found"}}'),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({
          choices: [
            {
              finish_reason: 'stop',
              message: { content: '# [테스트]\n\n신규 모델 응답 본문' },
            },
          ],
          usage: { prompt_tokens: 90, completion_tokens: 40 },
        }),
      });
    (global as any).fetch = mockFetch;

    const groqService = new GroqFallbackService();
    const result = await groqService.generateText('테스트 프롬프트');

    expect(result.model).toBe('openai/gpt-oss-120b');
    expect(result.text).toContain('신규 모델 응답 본문');
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('fails over from primary Groq model to secondary model on HTTP 429', async () => {
    process.env.FALLBACK_LLM_API_KEY = 'test-groq-key';
    process.env.FALLBACK_LLM_MODEL = 'openai/gpt-oss-120b';
    process.env.FALLBACK_LLM_SECONDARY_MODEL = 'qwen/qwen3.8-27b';

    const mockFetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        text: jest.fn().mockResolvedValue('Rate limit exceeded'),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({
          choices: [
            {
              finish_reason: 'stop',
              message: { content: '# [테스트 제목]\n\n보조 모델 응답 본문' },
            },
          ],
          usage: { prompt_tokens: 100, completion_tokens: 50 },
        }),
      });
    (global as any).fetch = mockFetch;

    const groqService = new GroqFallbackService();
    const result = await groqService.generateText('테스트 프롬프트');

    expect(result.model).toBe('qwen/qwen3.8-27b');
    expect(result.text).toContain('보조 모델 응답 본문');
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('automatically falls back to Groq when Gemini exhausts retries on HTTP 503', async () => {
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    process.env.FALLBACK_LLM_API_KEY = 'test-groq-key';

    const mockFetch = jest
      .fn()
      // 3 Gemini 503 failures
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        text: jest.fn().mockResolvedValue('Service Unavailable'),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        text: jest.fn().mockResolvedValue('Service Unavailable'),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        text: jest.fn().mockResolvedValue('Service Unavailable'),
      })
      // 1 Groq success
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({
          choices: [
            {
              finish_reason: 'stop',
              message: {
                content:
                  '# [1200회 노하우] Groq 폴백 생성 브리핑\n\n안정적으로 생성된 본문입니다.',
              },
            },
          ],
        }),
      });
    (global as any).fetch = mockFetch;

    const groqService = new GroqFallbackService();
    const geminiService = new GeminiService(groqService);

    const result = await geminiService.generateBriefing({
      round: 1199,
      winningNumbers: [1, 2, 3, 4, 5, 6],
      bonusNumber: 7,
      oddEvenRatio: '3:3',
      sumRange: 21,
      analyzedGames: [],
      bestPickGame: {
        label: '게임 A',
        numbers: [1, 2, 3, 4, 5, 6],
        sourceName: '테스트',
        reason: '테스트',
      },
    });

    expect(result.title).toBe('[1200회 노하우] Groq 폴백 생성 브리핑');
    expect(result.content).toBe('안정적으로 생성된 본문입니다.');
    expect(mockFetch).toHaveBeenCalledTimes(4);
    expect(String(mockFetch.mock.calls[3][0])).toContain(
      'api.groq.com/openai/v1/chat/completions',
    );
  });

  it('automatically falls back to Groq when Gemini times out', async () => {
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    process.env.FALLBACK_LLM_API_KEY = 'test-groq-key';

    const timeoutErr = new Error('The operation was aborted due to timeout');
    timeoutErr.name = 'TimeoutError';

    const mockFetch = jest
      .fn()
      .mockRejectedValueOnce(timeoutErr)
      .mockRejectedValueOnce(timeoutErr)
      .mockRejectedValueOnce(timeoutErr)
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({
          choices: [
            {
              finish_reason: 'stop',
              message: {
                content: '# 타임아웃 폴백 성공\n\nGroq 응답 본문',
              },
            },
          ],
        }),
      });
    (global as any).fetch = mockFetch;

    const groqService = new GroqFallbackService();
    const geminiService = new GeminiService(groqService);

    const result = await geminiService.generateBriefing({
      round: 1199,
      winningNumbers: [1, 2, 3, 4, 5, 6],
      bonusNumber: 7,
      oddEvenRatio: '3:3',
      sumRange: 21,
      analyzedGames: [],
      bestPickGame: {
        label: '게임 A',
        numbers: [1, 2, 3, 4, 5, 6],
        sourceName: '테스트',
        reason: '테스트',
      },
    });

    expect(result.title).toBe('타임아웃 폴백 성공');
    expect(result.content).toBe('Groq 응답 본문');
  });

  it('does NOT fall back to Groq on non-retryable HTTP 400 from Gemini', async () => {
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    process.env.FALLBACK_LLM_API_KEY = 'test-groq-key';

    const mockFetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 400,
      text: jest.fn().mockResolvedValue('Invalid argument'),
    });
    (global as any).fetch = mockFetch;

    const groqService = new GroqFallbackService();
    const geminiService = new GeminiService(groqService);

    await expect(
      geminiService.generateBriefing({
        round: 1199,
        winningNumbers: [1, 2, 3, 4, 5, 6],
        bonusNumber: 7,
        oddEvenRatio: '3:3',
        sumRange: 21,
        analyzedGames: [],
        bestPickGame: {
          label: '게임 A',
          numbers: [1, 2, 3, 4, 5, 6],
          sourceName: '테스트',
          reason: '테스트',
        },
      }),
    ).rejects.toThrow('Gemini API error');

    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
