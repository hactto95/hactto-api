import { FallbackLlmSummarizerAdapter } from './fallback-llm-summarizer.adapter';
import {
  GeminiSummarizerAdapter,
  GeminiTimeoutError,
  LlmHttpError,
} from './gemini-summarizer.adapter';
import { SummarizeInput, SummarizeOutput } from './llm-summarizer.port';
import { LoungeRedisService } from './lounge-redis.service';
import { OpenAiCompatibleSummarizerAdapter } from './openai-compatible-summarizer.adapter';
import {
  filterMessagesForSummary,
  parseSummaryJson,
} from './summary-prompt-builder';

describe('FallbackLlmSummarizerAdapter & SummaryPromptBuilder', () => {
  const originalEnv = process.env;
  let geminiAdapter: jest.Mocked<
    Pick<GeminiSummarizerAdapter, 'summarizeWithOptions' | 'getTimeoutMs'>
  >;
  let openAiAdapter: jest.Mocked<
    Pick<
      OpenAiCompatibleSummarizerAdapter,
      'isConfigured' | 'getModelName' | 'summarize'
    >
  >;
  let loungeRedis: jest.Mocked<
    Pick<
      LoungeRedisService,
      | 'isLlmModelInCooldown'
      | 'setLlmModelCooldown'
      | 'incrementLlmTimeoutCount'
      | 'resetLlmTimeoutCount'
    >
  >;
  let fallbackAdapter: FallbackLlmSummarizerAdapter;

  const baseInput: SummarizeInput = {
    scope: 'ROOM_DAILY',
    round: 1205,
    summaryDate: '2026-12-20',
    roomSlug: 'carryover',
    roomTitle: '이월수·이웃수 토론방',
    topicTag: '이월수',
    messages: [
      { content: '안녕하세요', createdAt: '2026-12-20T10:00:00Z' },
      { content: '#33 이월 각', createdAt: '2026-12-20T10:01:00Z' },
      { content: 'ㅋㅋㅋ', createdAt: '2026-12-20T10:01:30Z' },
      { content: '7 옆수 8 본다', createdAt: '2026-12-20T10:05:00Z' },
    ],
    topMentionedNumbers: [{ number: 33, uniqueUsers: 2 }],
    modelOverride: 'gemini-4-hydrogen',
  };

  const sampleSuccess: SummarizeOutput = {
    hasRelevantDiscussion: true,
    relevanceReason: '33번 이월수 및 7번 이웃수(8번) 논의가 존재함',
    title: '[2026-12-20] 이월수·이웃수 토론방 요약',
    content: {
      headline: '33번 이월수와 7번 이웃수(8번)가 주목받았습니다.',
      keyPoints: ['33번 이월수 재출현 의견', '7번 이웃수 8번 동반 출현 전망'],
      sentimentNote: '이월·이웃 중심 분석 흐름입니다.',
      disclaimer: 'AI 요약은 커뮤니티 토론 정리이며 당첨을 보장하지 않습니다.',
    },
    modelName: 'fallback:llama-3.3-70b-versatile',
    promptTokens: 210,
    completionTokens: 95,
  };

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NODE_ENV: 'test',
      GEMINI_API_KEY: 'test-gemini-key',
      FALLBACK_LLM_API_KEY: 'test-groq-key',
    };
    delete process.env.GEMINI_FALLBACK_MODELS;

    geminiAdapter = {
      summarizeWithOptions: jest.fn(),
      getTimeoutMs: jest.fn().mockReturnValue(80_000),
    };
    openAiAdapter = {
      isConfigured: jest.fn().mockReturnValue(true),
      getModelName: jest.fn().mockReturnValue('llama-3.3-70b-versatile'),
      summarize: jest.fn().mockResolvedValue(sampleSuccess),
    };
    loungeRedis = {
      isLlmModelInCooldown: jest.fn().mockResolvedValue(false),
      setLlmModelCooldown: jest.fn().mockResolvedValue(undefined),
      incrementLlmTimeoutCount: jest.fn().mockResolvedValue(1),
      resetLlmTimeoutCount: jest.fn().mockResolvedValue(undefined),
    };

    fallbackAdapter = new FallbackLlmSummarizerAdapter(
      geminiAdapter as unknown as GeminiSummarizerAdapter,
      openAiAdapter as unknown as OpenAiCompatibleSummarizerAdapter,
      loungeRedis as unknown as LoungeRedisService,
    );
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('filterMessagesForSummary (conservative noise gate)', () => {
    it('preserves lotto slang, numbers, LOTTO_SHARE, and strips pure greetings/jamo', () => {
      const result = filterMessagesForSummary([
        { content: '안녕하세요', createdAt: '2026-12-20T09:00:00Z' },
        { content: 'ㅋㅋㅋ', createdAt: '2026-12-20T09:05:00Z' },
        { content: '#33 이월 각', createdAt: '2026-12-20T09:10:00Z' },
        { content: '3끝 2개 챙겨감', createdAt: '2026-12-20T09:15:00Z' },
        {
          content: '조합 공유',
          createdAt: '2026-12-20T09:20:00Z',
          messageType: 'LOTTO_SHARE',
        },
        { content: '테스트', createdAt: '2026-12-20T09:30:00Z' },
      ]);

      expect(result.filtered.map((m) => m.content)).toEqual([
        '#33 이월 각',
        '3끝 2개 챙겨감',
        '조합 공유',
      ]);
      expect(result.removedCount).toBe(3);
    });
  });

  describe('parseSummaryJson (Fail-Closed)', () => {
    it('defaults hasRelevantDiscussion to false when omitted in ROOM_DAILY', () => {
      const parsed = parseSummaryJson(
        JSON.stringify({
          title: '제목',
          headline: '헤드라인',
          keyPoints: ['포인트'],
          sentimentNote: '흐름',
        }),
        baseInput,
      );

      expect(parsed.hasRelevantDiscussion).toBe(false);
    });

    it('returns hasRelevantDiscussion=false when topicMatchCount is 0', () => {
      const parsed = parseSummaryJson(
        JSON.stringify({
          topicMatchCount: 0,
          relevanceReason: '잡담뿐임',
          hasRelevantDiscussion: true,
          title: '제목',
          headline: '헤드라인',
          keyPoints: ['억지 포인트'],
          sentimentNote: '흐름',
        }),
        baseInput,
      );

      expect(parsed.hasRelevantDiscussion).toBe(false);
    });
  });

  it('skips LLM completely when all room messages are pure noise', async () => {
    const result = await fallbackAdapter.summarize({
      ...baseInput,
      messages: [
        { content: '안녕하세요' },
        { content: 'ㅋㅋㅋ' },
        { content: '출석' },
        { content: '테스트' },
      ],
    });

    expect(result.hasRelevantDiscussion).toBe(false);
    expect(result.modelName).toBe('pre-filter:skipped');
    expect(geminiAdapter.summarizeWithOptions).not.toHaveBeenCalled();
    expect(openAiAdapter.summarize).not.toHaveBeenCalled();
  });

  it('falls back to OpenAI-compatible adapter and sets 10m cooldown when Gemini returns 503', async () => {
    geminiAdapter.summarizeWithOptions.mockRejectedValue(
      new LlmHttpError('Gemini', 'gemini-4-hydrogen', 503, 'UNAVAILABLE'),
    );

    const result = await fallbackAdapter.summarize(baseInput);

    expect(result.modelName).toBe('fallback:llama-3.3-70b-versatile');
    expect(loungeRedis.setLlmModelCooldown).toHaveBeenCalledWith(
      'gemini:gemini-4-hydrogen',
      600,
      'http_503',
    );
    expect(openAiAdapter.summarize).toHaveBeenCalledTimes(1);
  });

  it('places deprecated Gemini model (HTTP 404) in 1h cooldown and falls back immediately', async () => {
    geminiAdapter.summarizeWithOptions.mockRejectedValue(
      new LlmHttpError('Gemini', 'gemini-4-hydrogen', 404, 'Model not found'),
    );

    const result = await fallbackAdapter.summarize(baseInput);

    expect(result.modelName).toBe('fallback:llama-3.3-70b-versatile');
    expect(loungeRedis.setLlmModelCooldown).toHaveBeenCalledWith(
      'gemini:gemini-4-hydrogen',
      3600,
      'http_404',
    );
  });

  it('places model in 10m cooldown only after 2 consecutive timeouts', async () => {
    geminiAdapter.summarizeWithOptions.mockRejectedValue(
      new GeminiTimeoutError('gemini-4-hydrogen', 80_000),
    );
    loungeRedis.incrementLlmTimeoutCount
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(2);

    await fallbackAdapter.summarize(baseInput);
    expect(loungeRedis.setLlmModelCooldown).not.toHaveBeenCalled();

    await fallbackAdapter.summarize(baseInput);
    expect(loungeRedis.setLlmModelCooldown).toHaveBeenCalledWith(
      'gemini:gemini-4-hydrogen',
      600,
      'consecutive_timeout',
    );
  });

  it('skips cooled-down Gemini primary and calls fallback directly', async () => {
    loungeRedis.isLlmModelInCooldown.mockImplementation(
      async (key) => key === 'gemini:gemini-4-hydrogen',
    );

    const result = await fallbackAdapter.summarize(baseInput);

    expect(geminiAdapter.summarizeWithOptions).not.toHaveBeenCalled();
    expect(openAiAdapter.summarize).toHaveBeenCalledTimes(1);
    expect(result.modelName).toBe('fallback:llama-3.3-70b-versatile');
  });
});
