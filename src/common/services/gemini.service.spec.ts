import {
  GeminiRetryExhaustedError,
  GeminiService,
  SHORTS_SERIES_LABELS,
  SHORTS_TITLE_HASHTAGS,
  buildTriviaCuriosityFallbackHook,
  containsTriviaAnswerSpoiler,
  formatCuriosityShortsTitle,
} from './gemini.service';

describe('GeminiService', () => {
  let service: GeminiService;

  beforeEach(() => {
    service = new GeminiService();
  });

  it('should assemble structured prompt with blogger persona, best pick and hactto guides', () => {
    const prompt = service.buildLottoBriefingPrompt({
      round: 1150,
      winningNumbers: [4, 8, 18, 24, 37, 45],
      bonusNumber: 7,
      oddEvenRatio: '3:3',
      sumRange: 136,
      recentHotNumbers: [18, 24, 37],
      recentColdNumbers: [5, 12, 40],
      analyzedGames: [
        {
          label: '게임 A',
          numbers: [3, 8, 19, 24, 33, 42],
          matchWithPrevious: 2,
          sourceType: 'ALGORITHM',
          sourceName: '핵또 총합 밸런스 최적화 알고리즘',
          description: '총합 129 및 3:3 홀짝 밸런스',
        },
        {
          label: '게임 B',
          numbers: [4, 18, 25, 29, 37, 45],
          matchWithPrevious: 4,
          sourceType: 'ALGORITHM',
          sourceName: '핵또 최다 출현 가중치 알고리즘',
          description: '직전 당첨번호 흐름 계승',
        },
        {
          label: '게임 C',
          numbers: [7, 14, 21, 28, 35, 44],
          matchWithPrevious: 0,
          sourceType: 'HISTORICAL_PATTERN',
          sourceName: '최근 5회차 콜드볼 반등 주기 분석',
          description: '보너스볼 이월 및 미출현 구간 반등',
        },
      ],
      bestPickGame: {
        label: '게임 B',
        numbers: [4, 18, 25, 29, 37, 45],
        sourceName: '핵또 최다 출현 가중치 알고리즘',
        reason:
          '직전 1150회차 당첨번호 중 3개 구간 번호대 일치 및 짝수 집중 흐름 계승',
      },
    });

    expect(prompt).toContain('1150회');
    expect(prompt).toContain('파워블로거');
    expect(prompt).toContain('핵또');
    expect(prompt).toContain('원픽');
    expect(prompt).toContain('게임 B');
    expect(prompt).toContain('면책 조항');
  });

  it('should parse markdown header as title', async () => {
    const globalFetch = global.fetch;
    const mockResponse = {
      candidates: [
        {
          content: {
            parts: [
              {
                text: '# [1150회 복기] 핵또 AI가 엄선한 이번 주 원픽 번호 대공개!\n\n안녕하세요 핵또 AI 분석관입니다.',
              },
            ],
          },
        },
      ],
    };

    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue(mockResponse),
    });

    process.env.GEMINI_API_KEY = 'test-key';
    const result = await service.generateBriefing({
      round: 1150,
      winningNumbers: [1, 2, 3, 4, 5, 6],
      bonusNumber: 7,
      oddEvenRatio: '3:3',
      sumRange: 21,
      analyzedGames: [],
      bestPickGame: {
        label: '게임 A',
        numbers: [1, 2, 3, 4, 5, 6],
        sourceName: '테스트 알고리즘',
        reason: '동일',
      },
    });

    expect(result.title).toBe(
      '[1150회 복기] 핵또 AI가 엄선한 이번 주 원픽 번호 대공개!',
    );
    expect(result.content).toBe('안녕하세요 핵또 AI 분석관입니다.');

    global.fetch = globalFetch;
  });

  it('should retry gemini-3.8-flash up to 3 times on timeout without falling back to gemini-3.5-flash', async () => {
    const globalFetch = global.fetch;
    process.env.GEMINI_API_KEY = 'test-key';
    process.env.GEMINI_MODEL = 'gemini-3.8-flash';

    const serviceWithCustom = new GeminiService();

    const mockSuccessResponse = {
      candidates: [
        {
          content: {
            parts: [{ text: '제목: 성공 타이틀\n\n성공 본문입니다.' }],
          },
        },
      ],
    };

    const mockFetch = jest
      .fn()
      .mockRejectedValueOnce(
        new Error('The operation was aborted due to timeout'),
      )
      .mockRejectedValueOnce(
        new Error('The operation was aborted due to timeout'),
      )
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue(mockSuccessResponse),
      });
    (global as any).fetch = mockFetch;

    const result = await serviceWithCustom.generateBriefing({
      round: 1150,
      targetRound: 1151,
      winningNumbers: [1, 2, 3, 4, 5, 6],
      bonusNumber: 7,
      oddEvenRatio: '3:3',
      sumRange: 21,
      bestPickGame: {
        label: 'AI ONE-PICK',
        numbers: [1, 2, 3, 4, 5, 6],
        sourceName: '테스트 알고리즘',
        reason: '동일',
      },
    });

    expect(result.title).toBe('성공 타이틀');
    expect(result.content).toBe('성공 본문입니다.');
    expect(mockFetch).toHaveBeenCalledTimes(3);
    for (const call of mockFetch.mock.calls) {
      expect(call[0]).toContain('models/gemini-3.8-flash:generateContent');
      expect(call[0]).not.toContain('gemini-3.5-flash');
    }

    global.fetch = globalFetch;
    delete process.env.GEMINI_MODEL;
  });

  it('should throw GeminiRetryExhaustedError after 3 failed attempts on gemini-3.8-flash', async () => {
    const globalFetch = global.fetch;
    process.env.GEMINI_API_KEY = 'test-key';
    process.env.GEMINI_MODEL = 'gemini-3.8-flash';

    const serviceWithCustom = new GeminiService();
    const mockFetch = jest
      .fn()
      .mockRejectedValue(new Error('The operation was aborted due to timeout'));
    (global as any).fetch = mockFetch;

    await expect(
      serviceWithCustom.generateBriefing({
        round: 1150,
        targetRound: 1151,
        winningNumbers: [1, 2, 3, 4, 5, 6],
        bonusNumber: 7,
        oddEvenRatio: '3:3',
        sumRange: 21,
        bestPickGame: {
          label: 'AI ONE-PICK',
          numbers: [1, 2, 3, 4, 5, 6],
          sourceName: '테스트 알고리즘',
          reason: '동일',
        },
      }),
    ).rejects.toThrow(GeminiRetryExhaustedError);

    expect(mockFetch).toHaveBeenCalledTimes(3);
    for (const call of mockFetch.mock.calls) {
      expect(call[0]).toContain('models/gemini-3.8-flash:generateContent');
      expect(call[0]).not.toContain('gemini-3.5-flash');
    }

    global.fetch = globalFetch;
    delete process.env.GEMINI_MODEL;
  });

  describe('YouTube Shorts script generators', () => {
    const originalApiKey = process.env.GEMINI_API_KEY;

    beforeEach(() => {
      delete process.env.GEMINI_API_KEY;
      service = new GeminiService();
    });

    afterEach(() => {
      if (originalApiKey === undefined) {
        delete process.env.GEMINI_API_KEY;
      } else {
        process.env.GEMINI_API_KEY = originalApiKey;
      }
    });

    const assertShortsScenePacingAndOutro = (
      scenes: Array<{
        id: string;
        type: 'INTRO' | 'BODY' | 'OUTRO';
        narration: string;
        subtitle: string;
        minDurationMs?: number;
        postSpeechHoldMs?: number;
        visualData?: Record<string, any>;
      }>,
    ) => {
      const nonOutroScenes = scenes.filter((s) => s.type !== 'OUTRO');
      const outroScene = scenes.find((s) => s.type === 'OUTRO');

      expect(nonOutroScenes.length).toBeGreaterThan(0);
      for (const scene of nonOutroScenes) {
        expect(scene.minDurationMs).toBeDefined();
        expect(scene.minDurationMs).toBeLessThanOrEqual(1500);
      }

      expect(outroScene).toBeDefined();
      expect(outroScene?.minDurationMs).toBe(2000);
      expect(outroScene?.narration).toContain('핵또');
      expect(outroScene?.narration).not.toContain('hactto.com');
      expect(outroScene?.subtitle).toContain('hactto.com');
      expect(outroScene?.visualData?.domain).toBe('hactto.com');
    };

    it('generateTuesdayTriviaShorts uses 1500ms non-OUTRO minDurationMs, 3000ms question hold, and 2000ms OUTRO with 핵또 narration', async () => {
      const result = await service.generateTuesdayTriviaShorts({
        episode: 1150,
        dayType: 'TUE_TRIVIA',
        trivia: {
          id: 'trivia-1',
          categoryLabel: '한국 로또',
          difficulty: '보통',
          question: '로또 1등 당첨 확률은 약 몇 분의 1일까요?',
          options: ['100만', '814만', '1500만'],
          answer: '814만',
          funFactTitle: '814만 5,060분의 1의 기적',
          explanation:
            '45개의 숫자 중 6개를 뽑는 조합은 총 8,145,060가지입니다.',
        },
      });

      assertShortsScenePacingAndOutro(result.scenes);
      const questionScene = result.scenes.find((s) => s.id === 'tue-intro');
      expect(questionScene?.postSpeechHoldMs).toBe(3000);
    });

    it('generateFridayRecommendShorts uses 1500ms non-OUTRO minDurationMs and 2000ms OUTRO with 핵또 narration', async () => {
      const result = await service.generateFridayRecommendShorts({
        episode: 1151,
        prevRound: 1150,
        prevWinningNumbers: [4, 8, 18, 24, 37, 45],
        prevBonusNumber: 7,
        recentHotNumbers: [18, 24, 37, 45],
        recentColdNumbers: [1, 5, 12, 40],
        recommendedGames: [
          {
            label: '게임 A',
            numbers: [3, 8, 19, 24, 33, 42],
            matchWithPrevious: 2,
            sourceType: 'ALGORITHM',
            sourceName: '핵또 총합 밸런스 알고리즘',
            description: '총합 밸런스 최적화',
          },
          {
            label: '게임 B',
            numbers: [4, 11, 18, 27, 35, 44],
            matchWithPrevious: 2,
            sourceType: 'ALGORITHM',
            sourceName: '핵또 핫볼 가중치 알고리즘',
            description: '최근 다출현 번호 반영',
          },
        ],
        bestPickGame: {
          label: '게임 A',
          numbers: [3, 8, 19, 24, 33, 42],
          sourceName: '핵또 총합 밸런스 알고리즘',
          reason: '총합 및 홀짝 균형 우수',
        },
      });

      assertShortsScenePacingAndOutro(result.scenes);
    });

    it('generateSundayReviewShorts uses 1500ms non-OUTRO minDurationMs and 2000ms OUTRO with 핵또 narration', async () => {
      const result = await service.generateSundayReviewShorts({
        episode: 1151,
        winningNumbers: [3, 11, 18, 24, 33, 44],
        bonusNumber: 9,
        oddEvenRatio: '3:3',
        highLowRatio: '3:3',
        sumTotal: 133,
        acValue: 8,
        carryOverNumbers: [18, 24],
        consecutivePairs: [],
        gameComparisons: [
          {
            label: '게임 A',
            sourceName: '핵또 총합 밸런스 알고리즘',
            numbers: [3, 8, 19, 24, 33, 42],
            matchedNumbers: [3, 24, 33],
            bonusMatched: false,
            nearMissNumbers: [19],
            matchCount: 3,
            rankLabel: '5등',
          },
        ],
      });

      assertShortsScenePacingAndOutro(result.scenes);
    });

    it('generateSaturdayWeatherShorts builds 3rd -> 2nd -> 1st countdown scenes with honest copy, common numbers, and 2000ms OUTRO', async () => {
      const result = await service.generateSaturdayWeatherShorts({
        episode: 1151,
        todayDate: '2025-01-18',
        todayWeather: {
          minTemp: -3.2,
          maxTemp: 4.5,
          avgHumidity: 52,
          conditionLabel: '맑음',
          skyCode: 'CLEAR',
        },
        matchedEpisode: 842,
        matchedDate: '2019-01-19',
        matchedWeather: {
          minTemp: -3.0,
          maxTemp: 4.8,
          avgHumidity: 50,
          conditionLabel: '맑음',
        },
        similarityPercent: 98.4,
        matchedWinningNumbers: [7, 14, 21, 28, 35, 42],
        matchedBonusNumber: 9,
        fridayOnePick: {
          label: '게임 E',
          sourceName: '핵또 베이지안 프리미엄',
          numbers: [7, 15, 21, 29, 36, 44],
          tier: 'PREMIUM',
        },
        overlappingNumbers: [7, 21],
        topMatches: [
          {
            rank: 1,
            episode: 842,
            drawDate: '2019-01-19',
            similarityPercent: 98.4,
            weather: {
              minTemp: -3.0,
              maxTemp: 4.8,
              avgHumidity: 50,
              conditionLabel: '맑음',
              skyCode: 'CLEAR',
            },
            winningNumbers: [7, 14, 21, 28, 35, 42],
            bonusNumber: 9,
          },
          {
            rank: 2,
            episode: 710,
            drawDate: '2016-07-09',
            similarityPercent: 95.1,
            weather: {
              minTemp: -2.5,
              maxTemp: 5.2,
              avgHumidity: 55,
              conditionLabel: '맑음',
              skyCode: 'CLEAR',
            },
            winningNumbers: [3, 7, 18, 28, 33, 41],
            bonusNumber: 12,
          },
          {
            rank: 3,
            episode: 605,
            drawDate: '2014-07-05',
            similarityPercent: 92.6,
            weather: {
              minTemp: -2.0,
              maxTemp: 5.9,
              avgHumidity: 58,
              conditionLabel: '흐림',
              skyCode: 'PARTLY_CLOUDY',
            },
            winningNumbers: [5, 7, 14, 24, 30, 40],
            bonusNumber: 11,
          },
        ],
        topThreeCommonNumbers: [
          { number: 7, count: 3 },
          { number: 14, count: 2 },
          { number: 28, count: 2 },
        ],
      });

      assertShortsScenePacingAndOutro(result.scenes);
      expect(result.scenes).toHaveLength(6);
      expect(result.scenes.map((s) => s.id)).toEqual([
        'sat-hook',
        'sat-rank3',
        'sat-rank2',
        'sat-rank1',
        'sat-versus',
        'scene-outro',
      ]);
      expect(result.scenes.map((s) => s.type)).toEqual([
        'INTRO',
        'BODY',
        'BODY',
        'BODY',
        'BODY',
        'OUTRO',
      ]);
      expect(result.scenes.map((s) => s.visualData?.phase)).toEqual([
        'HOOK',
        'RANK_3_REVEAL',
        'RANK_2_REVEAL',
        'RANK_1_SPOTLIGHT',
        'VERSUS_ONE_PICK',
        'OUTRO',
      ]);
      expect(result.scenes[0].subtitle).toContain('TOP 3');
      expect(result.scenes[1].subtitle).toContain('3위 · 제 605회');
      expect(result.scenes[2].subtitle).toContain('2위 · 제 710회');
      expect(result.scenes[3].subtitle).toContain('1위 · 제 842회');
      expect(result.title).not.toContain('역대 1위');
      expect(result.scenes[0].narration).not.toContain('안녕하세요');
      expect(result.scenes[4].narration).toContain('7, 21');
      expect(result.description).toContain('TOP 3 공통 출현 번호');
    });

    it('formats curiosity-gap shorts titles with unified hashtags and blocks trivia spoilers', async () => {
      const formatted = formatCuriosityShortsTitle(
        '로또 추첨기의 이름을 알고 계셨나요? | 핵또 과학·확률 퀴즈 #Shorts #로또 #Hactto',
        SHORTS_SERIES_LABELS.TRIVIA,
      );
      expect(formatted).toBe(
        `로또 추첨기의 이름을 알고 계셨나요? | 핵또 데일리 퀴즈 ${SHORTS_TITLE_HASHTAGS}`,
      );
      expect(formatted.length).toBeLessThanOrEqual(100);
      expect(
        containsTriviaAnswerSpoiler('프랑스 비너스 추첨기!', '비너스(Venus)'),
      ).toBe(true);
      expect(
        buildTriviaCuriosityFallbackHook({
          question:
            '대한민국 로또 6/45 추첨 방송에서 사용하고 있는 프랑스 아카니스(Akanis)사의 공기 혼합 방식 추첨기 모델 이름은 무엇일까요?',
          categoryLabel: '과학·확률',
          answer: '비너스(Venus)',
        }),
      ).toBe('로또 추첨기 모델 이름, 알고 계셨나요?');

      const triviaResult = await service.generateTuesdayTriviaShorts({
        episode: 1234,
        dayType: 'THU_TRIVIA',
        trivia: {
          id: 'sm-001',
          category: 'SCIENCE_MATH',
          categoryLabel: '과학·확률',
          difficulty: '보통',
          question:
            '대한민국 로또 6/45 추첨 방송에서 사용하고 있는 프랑스 아카니스(Akanis)사의 공기 혼합 방식 추첨기 모델 이름은 무엇일까요?',
          options: ['비너스', '아폴로', '헤르메스'],
          answer: '비너스(Venus)',
          funFactTitle:
            '강력한 공기 제트로 공을 섞는 프랑스제 비너스(Venus) 추첨기!',
          explanation: '프랑스 아카니스사의 비너스 추첨기를 사용합니다.',
        },
      });
      expect(triviaResult.title).not.toContain('비너스');
      expect(triviaResult.title).not.toContain('아카니스');
      expect(triviaResult.title).toContain(
        '| 핵또 데일리 퀴즈 #Shorts #로또 #Hactto',
      );
    });
  });
});
