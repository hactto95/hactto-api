import {
  DEFAULT_GEMINI_SUMMARY_TIMEOUT_MS,
  GeminiSummarizerAdapter,
  GeminiTimeoutError,
} from './gemini-summarizer.adapter';
import { SummarizeInput } from './llm-summarizer.port';

class TestableGeminiSummarizerAdapter extends GeminiSummarizerAdapter {
  public mockPostJson = jest.fn();

  protected override postJson(
    url: string,
    body: string,
    model: string,
    timeoutMs: number,
  ) {
    return this.mockPostJson(url, body, model, timeoutMs);
  }
}

describe('GeminiSummarizerAdapter', () => {
  const originalEnv = process.env;
  let adapter: TestableGeminiSummarizerAdapter;

  const baseInput: SummarizeInput = {
    scope: 'ROOM_DAILY',
    round: 1201,
    summaryDate: '2026-12-18',
    roomSlug: 'carryover',
    roomTitle: '이월수·이웃수 토론방',
    topicTag: '이월수',
    messages: [
      { content: '#7 이월수 강세', createdAt: '2026-12-18T10:00:00Z' },
    ],
    topMentionedNumbers: [{ number: 7, uniqueUsers: 3 }],
    modelOverride: 'gemini-4-hydrogen',
  };

  const validGeminiBody = JSON.stringify({
    candidates: [
      {
        finishReason: 'STOP',
        content: {
          parts: [
            {
              text: JSON.stringify({
                relevanceReason: '이월수 번호 논의가 존재함',
                hasRelevantDiscussion: true,
                title: '[2026-12-18] 이월수·이웃수 토론방 요약',
                headline: '7번 이월수 강세 의견이 공유되었습니다.',
                keyPoints: ['7번 이월수 주목'],
                sentimentNote: '이월수 중심의 분석 흐름입니다.',
                disclaimer:
                  'AI 요약은 커뮤니티 토론 정리이며 당첨을 보장하지 않습니다.',
              }),
            },
          ],
        },
      },
    ],
    usageMetadata: {
      promptTokenCount: 200,
      candidatesTokenCount: 100,
    },
  });

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NODE_ENV: 'test',
      GEMINI_API_KEY: 'test-key',
    };
    delete process.env.GEMINI_SUMMARY_TIMEOUT_MS;
    adapter = new TestableGeminiSummarizerAdapter();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('defaults timeout to 30 minutes and supports GEMINI_SUMMARY_TIMEOUT_MS override', () => {
    expect(adapter.getTimeoutMs()).toBe(DEFAULT_GEMINI_SUMMARY_TIMEOUT_MS);
    expect(adapter.getTimeoutMs()).toBe(30 * 60 * 1000);

    process.env.GEMINI_SUMMARY_TIMEOUT_MS = '600000';
    expect(adapter.getTimeoutMs()).toBe(600_000);

    process.env.GEMINI_SUMMARY_TIMEOUT_MS = 'invalid';
    expect(adapter.getTimeoutMs()).toBe(DEFAULT_GEMINI_SUMMARY_TIMEOUT_MS);
  });

  it('does not retry when GeminiTimeoutError occurs', async () => {
    adapter.mockPostJson.mockRejectedValue(
      new GeminiTimeoutError('gemini-4-hydrogen', 1_800_000),
    );

    await expect(adapter.summarize(baseInput)).rejects.toThrow(
      'Gemini API request timed out after 1800000ms (gemini-4-hydrogen)',
    );
    expect(adapter.mockPostJson).toHaveBeenCalledTimes(1);
  });

  it('retries on HTTP 503 and succeeds on subsequent attempt', async () => {
    adapter.mockPostJson
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        bodyText: 'UNAVAILABLE',
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        bodyText: validGeminiBody,
      });

    const result = await adapter.summarize(baseInput);

    expect(adapter.mockPostJson).toHaveBeenCalledTimes(2);
    expect(result.hasRelevantDiscussion).toBe(true);
    expect(result.title).toBe('[2026-12-18] 이월수·이웃수 토론방 요약');
  });

  it('throws when finishReason is MAX_TOKENS to prevent saving truncated JSON', async () => {
    adapter.mockPostJson.mockResolvedValue({
      ok: true,
      status: 200,
      bodyText: JSON.stringify({
        candidates: [
          {
            finishReason: 'MAX_TOKENS',
            content: {
              parts: [{ text: '{"title":"truncated' }],
            },
          },
        ],
      }),
    });

    await expect(adapter.summarize(baseInput)).rejects.toThrow(
      'finishReason=MAX_TOKENS',
    );
  });
});
