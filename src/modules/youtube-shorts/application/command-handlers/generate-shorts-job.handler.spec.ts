import {
  computeDefaultUploadTime,
  GenerateShortsJobHandler,
  PREMIUM_ALGORITHM_TYPES,
  pickRandomPremiumAlgorithm,
} from './generate-shorts-job.handler';
import { GenerateShortsJobCommand } from '../commands/generate-shorts-job.command';
import { GeminiService } from '../../../../common/services/gemini.service';
import { GoogleTtsService } from '../../infrastructure/services/google-tts.service';
import { KmaWeatherService } from '../../infrastructure/services/kma-weather.service';
import { PremiumCommand } from '../../../lottery-analysis/domain/services/executor/commands/premium-command';
import { prisma } from '../../../../libs/prisma';
import {
  ShortsDayType,
  ShortsJobStatus,
} from '../../../../generated/prisma/client';
import {
  LOTTO_TRIVIA_QUESTIONS,
  THEME_QUESTION_POOLS,
  normalizeLegacyTriviaId,
  pickNextShortsTriviaByDay,
  sanitizeTriviaNarrationForTts,
} from '../../domain/constants/lotto-trivia.constants';

jest.mock('../../../../libs/prisma', () => ({
  prisma: {
    winningNumber: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    prediction: {
      findMany: jest.fn(),
    },
    youtubeShortsJob: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
    episodeWeather: {
      findMany: jest.fn(),
    },
  },
}));

describe('GenerateShortsJobHandler & Tue/Thu Themed Trivia Rotation', () => {
  let handler: GenerateShortsJobHandler;
  let geminiService: GeminiService;
  let googleTtsService: GoogleTtsService;

  beforeEach(() => {
    jest.clearAllMocks();
    geminiService = new GeminiService();
    googleTtsService = new GoogleTtsService();
    handler = new GenerateShortsJobHandler(geminiService, googleTtsService);

    (prisma.winningNumber.findFirst as jest.Mock).mockResolvedValue({
      episode: 1150,
      lt1WnNo: 3,
      lt2WnNo: 11,
      lt3WnNo: 19,
      lt4WnNo: 25,
      lt5WnNo: 34,
      lt6WnNo: 42,
      ltBnsWnNo: 7,
      isDrawn: true,
    });

    (prisma.winningNumber.findUnique as jest.Mock).mockResolvedValue({
      episode: 1150,
      lt1WnNo: 3,
      lt2WnNo: 11,
      lt3WnNo: 19,
      lt4WnNo: 25,
      lt5WnNo: 34,
      lt6WnNo: 42,
      ltBnsWnNo: 7,
      isDrawn: true,
    });

    (prisma.winningNumber.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.prediction.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.youtubeShortsJob.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.youtubeShortsJob.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.youtubeShortsJob.create as jest.Mock).mockImplementation(
      async ({ data }) => ({
        id: 'test-job-uuid',
        ...data,
      }),
    );
  });

  it('verifies 820 synced trivia questions across 4 themes with zero parenthetical blank spoilers', () => {
    expect(LOTTO_TRIVIA_QUESTIONS).toHaveLength(820);
    expect(THEME_QUESTION_POOLS.KOREA_LOTTO).toHaveLength(205);
    expect(THEME_QUESTION_POOLS.WORLD_HISTORY).toHaveLength(205);
    expect(THEME_QUESTION_POOLS.SCIENCE_MATH).toHaveLength(205);
    expect(THEME_QUESTION_POOLS.NUMBER_LORE).toHaveLength(205);

    const uniqueIds = new Set(LOTTO_TRIVIA_QUESTIONS.map((q) => q.id));
    expect(uniqueIds.size).toBe(820);

    for (const q of LOTTO_TRIVIA_QUESTIONS) {
      expect(q.options).toHaveLength(4);
      expect(q.options).toContain(q.answer);
      const hasAdjacentParenSpoiler =
        /ㅁ+[^\s,.?!)]*\s*\([^)]+\)/.test(q.question) ||
        /\([^)]*ㅁ+[^)]*\)/.test(q.question);
      expect(hasAdjacentParenSpoiler).toBe(false);
    }
  });

  it('normalizes legacy 2-digit trivia IDs and maps Mon/Tue/Wed/Thu 1:1 to Korea/Number/World/Science pools', () => {
    expect(normalizeLegacyTriviaId('kr-01')).toBe('kr-001');
    expect(normalizeLegacyTriviaId('hi-05')).toBe('wh-005');
    expect(normalizeLegacyTriviaId('sc-02')).toBe('sm-002');
    expect(normalizeLegacyTriviaId('ma-01')).toBe('sm-017');

    // MON_TRIVIA -> KOREA_LOTTO (skips legacy 'kr-01' -> 'kr-001' and picks 'kr-002')
    const monPick = pickNextShortsTriviaByDay({
      dayType: 'MON_TRIVIA',
      history: [{ triviaId: 'kr-01', triviaCycle: 1 }],
      episode: 1151,
    });
    expect(monPick.selectedCategory).toBe('KOREA_LOTTO');
    expect(monPick.trivia.id).toBe('kr-002');
    expect(monPick.triviaCycle).toBe(1);

    // TUE_TRIVIA -> NUMBER_LORE
    const tuePick = pickNextShortsTriviaByDay({
      dayType: 'TUE_TRIVIA',
      history: [{ triviaId: 'kr-001', triviaCycle: 1 }],
      episode: 1151,
    });
    expect(tuePick.selectedCategory).toBe('NUMBER_LORE');
    expect(tuePick.trivia.id).toBe('nl-001');
    expect(tuePick.triviaCycle).toBe(1);

    // WED_TRIVIA -> WORLD_HISTORY (skips legacy 'hi-01' -> 'wh-001' and picks 'wh-002')
    const wedPick = pickNextShortsTriviaByDay({
      dayType: 'WED_TRIVIA',
      history: [{ triviaId: 'hi-01', triviaCycle: 1 }],
      episode: 1151,
    });
    expect(wedPick.selectedCategory).toBe('WORLD_HISTORY');
    expect(wedPick.trivia.id).toBe('wh-002');
    expect(wedPick.triviaCycle).toBe(1);

    // THU_TRIVIA -> SCIENCE_MATH (skips 'sm-001' and picks 'sm-002')
    const thuPick = pickNextShortsTriviaByDay({
      dayType: 'THU_TRIVIA',
      history: [{ triviaId: 'sm-001', triviaCycle: 1 }],
      episode: 1151,
    });
    expect(thuPick.selectedCategory).toBe('SCIENCE_MATH');
    expect(thuPick.trivia.id).toBe('sm-002');
    expect(thuPick.triviaCycle).toBe(1);
  });

  it('automatically promotes triviaCycle from 1 to 2 when all 205 day-type questions are exhausted', () => {
    const allMondayIds = THEME_QUESTION_POOLS.KOREA_LOTTO.map((q) => q.id);
    expect(allMondayIds).toHaveLength(205);

    const exhaustedCycle1History = allMondayIds.map((id) => ({
      triviaId: id,
      triviaCycle: 1,
    }));

    const cycle2Pick = pickNextShortsTriviaByDay({
      dayType: 'MON_TRIVIA',
      history: exhaustedCycle1History,
      episode: 1356,
    });

    expect(cycle2Pick.triviaCycle).toBe(2);
    expect(cycle2Pick.selectedCategory).toBe('KOREA_LOTTO');
    expect(cycle2Pick.trivia.id).toBe('kr-001');
  });

  it('sanitizes blank markers (ㅁㅁ, □□) and replaces N-second countdown CTAs with "정답은 잠시 후 공개됩니다!" while preserving legitimate "3초" in quiz body', () => {
    expect(
      sanitizeTriviaNarrationForTts('제1회 추첨이 열린 연도는 ㅁㅁㅁㅁ년이다.'),
    ).toBe('제1회 추첨이 열린 연도는 몇 년이다.');
    expect(
      sanitizeTriviaNarrationForTts('추첨기 모델 이름은 [ㅁㅁㅁ]이다.'),
    ).toBe('추첨기 모델 이름은 [무엇]이다.');

    // Case 1: Standard sentence ending with "3초 안에 맞춰보세요!"
    expect(
      sanitizeTriviaNarrationForTts(
        '로또 1회차 1등 당첨자는 몇 명이었을까요? 3초 안에 맞춰보세요!',
      ),
    ).toBe(
      '로또 1회차 1등 당첨자는 몇 명이었을까요? 정답은 잠시 후 공개됩니다!',
    );

    // Case 2: Discourse markers ("자, 딱 3초 안에 맞혀보세요!") without leaving orphaned adverbs
    expect(
      sanitizeTriviaNarrationForTts(
        '로또 1회차 1등 당첨자는 몇 명이었을까요? 자, 딱 3초 안에 맞혀보세요!',
      ),
    ).toBe(
      '로또 1회차 1등 당첨자는 몇 명이었을까요? 정답은 잠시 후 공개됩니다!',
    );

    // Case 3: Comma-connected compound sentence preserves the preceding question body
    expect(
      sanitizeTriviaNarrationForTts(
        '벼락 맞을 확률과 로또 1등 당첨 확률 중 어느 쪽이 더 높을지, 딱 3초 안에 맞춰보세요!',
      ),
    ).toBe(
      '벼락 맞을 확률과 로또 1등 당첨 확률 중 어느 쪽이 더 높을지, 정답은 잠시 후 공개됩니다!',
    );

    // Case 4: Deduplication when LLM outputs both "3초 안에 맞춰보세요!" and "정답은 잠시 후 공개됩니다!"
    expect(
      sanitizeTriviaNarrationForTts(
        '과연 몇 명일까요? 3초 안에 맞춰보세요! 정답은 잠시 후 공개됩니다!',
      ),
    ).toBe('과연 몇 명일까요? 정답은 잠시 후 공개됩니다!');

    // Case 5: Preserves legitimate "3초" inside a quiz question body
    expect(
      sanitizeTriviaNarrationForTts(
        '번개가 친 뒤 3초 만에 천둥소리가 들렸다면 거리는 몇 미터일까요? 정답은 잠시 후 공개됩니다!',
      ),
    ).toBe(
      '번개가 친 뒤 3초 만에 천둥소리가 들렸다면 거리는 몇 미터일까요? 정답은 잠시 후 공개됩니다!',
    );
  });

  it('generates Monday Korea Lotto Trivia Shorts job with MON_TRIVIA dayType, KOREA_LOTTO question, and 2-second minimum hactto.com outro', async () => {
    const res = await handler.execute(
      new GenerateShortsJobCommand(ShortsDayType.MON_TRIVIA, 1151, true),
    );

    expect(res.success).toBe(true);
    expect(res.skipped).toBe(false);
    expect(res.job.dayType).toBe(ShortsDayType.MON_TRIVIA);
    expect(res.job.status).toBe(ShortsJobStatus.READY_FOR_REVIEW);
    expect(res.job.triviaId).toBe('kr-001');
    expect(res.job.triviaCycle).toBe(1);

    const manifest = JSON.parse(res.job.manifestJson);
    expect(manifest.dayType).toBe(ShortsDayType.MON_TRIVIA);
    expect(manifest.trivia.category).toBe('KOREA_LOTTO');
    expect(manifest.trivia.triviaCycle).toBe(1);
    expect(manifest.scenes[0].id).toBe('scene-weekly-intro');
    expect(manifest.scenes[1].id).toBe('mon-intro');
    expect(manifest.scenes[manifest.scenes.length - 1].type).toBe('OUTRO');
    expect(
      manifest.scenes[manifest.scenes.length - 1].durationInFrames,
    ).toBeGreaterThanOrEqual(60);
  });

  it('generates Tuesday Number Lore Trivia Shorts job with TUE_TRIVIA dayType and NUMBER_LORE question', async () => {
    const res = await handler.execute(
      new GenerateShortsJobCommand(ShortsDayType.TUE_TRIVIA, 1151, true),
    );

    expect(res.success).toBe(true);
    expect(res.skipped).toBe(false);
    expect(res.job.dayType).toBe(ShortsDayType.TUE_TRIVIA);
    expect(res.job.status).toBe(ShortsJobStatus.READY_FOR_REVIEW);
    expect(res.job.triviaId).toBe('nl-001');
    expect(res.job.triviaCycle).toBe(1);

    const manifest = JSON.parse(res.job.manifestJson);
    expect(manifest.dayType).toBe(ShortsDayType.TUE_TRIVIA);
    expect(manifest.trivia.category).toBe('NUMBER_LORE');
    expect(manifest.trivia.triviaCycle).toBe(1);
    expect(manifest.scenes[0].id).toBe('scene-weekly-intro');
    expect(manifest.scenes[1].id).toBe('tue-intro');
    expect(manifest.scenes[manifest.scenes.length - 1].type).toBe('OUTRO');
    expect(
      manifest.scenes[manifest.scenes.length - 1].durationInFrames,
    ).toBeGreaterThanOrEqual(60);
  });

  it('generates Wednesday World History Trivia Shorts job with WED_TRIVIA dayType and WORLD_HISTORY question', async () => {
    const res = await handler.execute(
      new GenerateShortsJobCommand(ShortsDayType.WED_TRIVIA, 1151, true),
    );

    expect(res.success).toBe(true);
    expect(res.skipped).toBe(false);
    expect(res.job.dayType).toBe(ShortsDayType.WED_TRIVIA);
    expect(res.job.status).toBe(ShortsJobStatus.READY_FOR_REVIEW);
    expect(res.job.triviaId).toBe('wh-001');
    expect(res.job.triviaCycle).toBe(1);

    const manifest = JSON.parse(res.job.manifestJson);
    expect(manifest.dayType).toBe(ShortsDayType.WED_TRIVIA);
    expect(manifest.trivia.category).toBe('WORLD_HISTORY');
    expect(manifest.scenes[0].id).toBe('scene-weekly-intro');
    expect(manifest.scenes[1].id).toBe('wed-intro');
  });

  it('generates Thursday Science/Math Trivia Shorts job with THU_TRIVIA dayType and SCIENCE_MATH question', async () => {
    const res = await handler.execute(
      new GenerateShortsJobCommand(ShortsDayType.THU_TRIVIA, 1151, true),
    );

    expect(res.success).toBe(true);
    expect(res.skipped).toBe(false);
    expect(res.job.dayType).toBe(ShortsDayType.THU_TRIVIA);
    expect(res.job.status).toBe(ShortsJobStatus.READY_FOR_REVIEW);
    expect(res.job.triviaId).toBe('sm-001');
    expect(res.job.triviaCycle).toBe(1);

    const manifest = JSON.parse(res.job.manifestJson);
    expect(manifest.dayType).toBe(ShortsDayType.THU_TRIVIA);
    expect(manifest.trivia.category).toBe('SCIENCE_MATH');
    expect(manifest.scenes[0].id).toBe('scene-weekly-intro');
    expect(manifest.scenes[1].id).toBe('thu-intro');
    expect(manifest.scenes[1].narration).not.toContain('ㅁ');
    expect(manifest.scenes[1].narration).not.toContain('3초 안에 맞춰보세요');
    expect(manifest.scenes[1].narration).toContain(
      '정답은 잠시 후 공개됩니다!',
    );
  });

  it('deduplicates triviaId globally across day types so MON_TRIVIA skips previously used kr-001 / legacy kr-01 and picks kr-002', async () => {
    (prisma.youtubeShortsJob.findMany as jest.Mock).mockResolvedValueOnce([
      { triviaId: 'kr-01', triviaCycle: 1 },
    ]);

    const res = await handler.execute(
      new GenerateShortsJobCommand(ShortsDayType.MON_TRIVIA, 1152, true),
    );

    expect(prisma.youtubeShortsJob.findMany).toHaveBeenCalledWith({
      where: {
        status: { not: ShortsJobStatus.FAILED },
        triviaId: { not: null },
      },
      select: { triviaId: true, triviaCycle: true },
      orderBy: { createdAt: 'asc' },
    });
    expect(res.success).toBe(true);
    expect(res.job.dayType).toBe(ShortsDayType.MON_TRIVIA);
    expect(res.job.triviaId).toBe('kr-002');
    expect(res.job.triviaCycle).toBe(1);
  });

  it('generates Friday Recommendation Shorts job with 5 games (1 PREMIUM + 4 STANDARD) using DB PREMIUM prediction when available', async () => {
    const executeSpy = jest.spyOn(PremiumCommand.prototype, 'execute');

    (prisma.prediction.findMany as jest.Mock)
      // 1st call: PREMIUM lookup
      .mockResolvedValueOnce([
        {
          id: 101,
          episode: 1151,
          algorithmType: 'BAYESIAN_PREMIUM',
          numbers: JSON.stringify([2, 9, 17, 24, 33, 41]),
          algorithm: {
            name: '핵또 베이지안 디리클레 연쇄 추론 알고리즘',
            description: '베이지안 프리미엄 설명',
            tier: 'PREMIUM',
          },
        },
      ])
      // 2nd call: STANDARD lookup (includes a PREMIUM entry that must be filtered out)
      .mockResolvedValueOnce([
        {
          id: 101,
          episode: 1151,
          algorithmType: 'BAYESIAN_PREMIUM',
          numbers: JSON.stringify([2, 9, 17, 24, 33, 41]),
          algorithm: { tier: 'PREMIUM' },
        },
        {
          id: 201,
          episode: 1151,
          algorithmType: 'SUM_BALANCE',
          numbers: JSON.stringify([3, 10, 18, 25, 34, 42]),
          algorithm: {
            name: '총합 밸런스',
            description: '총합 밸런스 설명',
            tier: 'STANDARD',
          },
        },
        {
          id: 202,
          episode: 1151,
          algorithmType: 'PAIR_FREQUENCY',
          numbers: JSON.stringify([4, 12, 20, 27, 36, 44]),
          algorithm: {
            name: '동반 출현 페어',
            description: '페어 설명',
            tier: 'STANDARD',
          },
        },
        {
          id: 203,
          episode: 1151,
          algorithmType: 'TOTAL_MAX_COUNT_WEIGHTS',
          numbers: JSON.stringify([5, 14, 21, 29, 37, 45]),
          algorithm: {
            name: '최다 출현 가중치',
            description: '가중치 설명',
            tier: 'STANDARD',
          },
        },
        {
          id: 204,
          episode: 1151,
          algorithmType: 'SUM_ODD_EVEN_BALANCE',
          numbers: JSON.stringify([6, 15, 22, 30, 38, 43]),
          algorithm: {
            name: '홀짝 밸런스',
            description: '홀짝 설명',
            tier: 'STANDARD',
          },
        },
      ]);

    const res = await handler.execute(
      new GenerateShortsJobCommand(ShortsDayType.FRI_RECOMMEND, 1151, true),
    );

    expect(res.success).toBe(true);
    expect(executeSpy).not.toHaveBeenCalled();

    const games = JSON.parse(res.job.recommendedGames!);
    expect(games).toHaveLength(5);
    expect(games.map((g: any) => g.label)).toEqual([
      '게임 A',
      '게임 B',
      '게임 C',
      '게임 D',
      '게임 E',
    ]);
    expect(games[4].label).toBe('게임 E');
    expect(games[4].tier).toBe('PREMIUM');
    expect(games[4].numbers).toEqual([2, 9, 17, 24, 33, 41]);
    expect(games.slice(0, 4).every((g: any) => g.tier === 'STANDARD')).toBe(
      true,
    );

    const manifest = JSON.parse(res.job.manifestJson);
    expect(manifest.recommendation.bestPickGame.label).toBe('게임 E');
    expect(manifest.recommendation.bestPickGame.tier).toBe('PREMIUM');
    expect(manifest.recommendation.bestPickGame.numbers).toEqual([
      2, 9, 17, 24, 33, 41,
    ]);

    executeSpy.mockRestore();
  });

  it('executes PremiumCommand on-the-fly when no DB PREMIUM prediction exists and tags Game E as PREMIUM', async () => {
    expect(PREMIUM_ALGORITHM_TYPES).toHaveLength(7);
    expect(pickRandomPremiumAlgorithm(PREMIUM_ALGORITHM_TYPES, () => 0)).toBe(
      'MUTUAL_INFORMATION_PREMIUM',
    );
    expect(
      pickRandomPremiumAlgorithm(PREMIUM_ALGORITHM_TYPES, () => 0.999),
    ).toBe('ENSEMBLE_PREMIUM');

    const executeSpy = jest
      .spyOn(PremiumCommand.prototype, 'execute')
      .mockResolvedValue([39, 7, 14, 28, 1, 45]);

    const res = await handler.execute(
      new GenerateShortsJobCommand(ShortsDayType.FRI_RECOMMEND, 1151, true),
    );

    expect(res.success).toBe(true);
    expect(executeSpy).toHaveBeenCalledTimes(1);

    const games = JSON.parse(res.job.recommendedGames!);
    expect(games).toHaveLength(5);
    expect(games[0].label).toBe('게임 A');
    expect(games[4].label).toBe('게임 E');
    expect(games[4].tier).toBe('PREMIUM');
    expect(games[4].numbers).toEqual([1, 7, 14, 28, 39, 45]);
    expect(games.slice(0, 4).every((g: any) => g.tier === 'STANDARD')).toBe(
      true,
    );

    const manifest = JSON.parse(res.job.manifestJson);
    expect(manifest.recommendation.bestPickGame.label).toBe('게임 E');
    expect(manifest.recommendation.bestPickGame.tier).toBe('PREMIUM');

    executeSpy.mockRestore();
  });

  it('gracefully falls back to 5 STANDARD games when on-the-fly PremiumCommand throws', async () => {
    const executeSpy = jest
      .spyOn(PremiumCommand.prototype, 'execute')
      .mockRejectedValue(new Error('Simulated premium execution failure'));

    const res = await handler.execute(
      new GenerateShortsJobCommand(ShortsDayType.FRI_RECOMMEND, 1151, true),
    );

    expect(res.success).toBe(true);
    expect(executeSpy).toHaveBeenCalledTimes(1);

    const games = JSON.parse(res.job.recommendedGames!);
    expect(games).toHaveLength(5);
    expect(games.map((g: any) => g.label)).toEqual([
      '게임 A',
      '게임 B',
      '게임 C',
      '게임 D',
      '게임 E',
    ]);
    expect(games.every((g: any) => g.tier === 'STANDARD')).toBe(true);

    const manifest = JSON.parse(res.job.manifestJson);
    expect(manifest.recommendation.bestPickGame.label).toBe('게임 E');
    expect(manifest.recommendation.bestPickGame.tier).toBe('STANDARD');

    executeSpy.mockRestore();
  });

  it('gracefully falls back to 5 STANDARD games when on-the-fly PremiumCommand times out', async () => {
    jest.useFakeTimers();
    const executeSpy = jest
      .spyOn(PremiumCommand.prototype, 'execute')
      .mockImplementation(() => new Promise<number[]>(() => {}));

    const executePromise = handler.execute(
      new GenerateShortsJobCommand(ShortsDayType.FRI_RECOMMEND, 1151, true),
    );

    await jest.advanceTimersByTimeAsync(5000);
    const res = await executePromise;

    jest.useRealTimers();
    executeSpy.mockRestore();

    expect(res.success).toBe(true);
    const games = JSON.parse(res.job.recommendedGames!);
    expect(games).toHaveLength(5);
    expect(games.map((g: any) => g.label)).toEqual([
      '게임 A',
      '게임 B',
      '게임 C',
      '게임 D',
      '게임 E',
    ]);
    expect(games.every((g: any) => g.tier === 'STANDARD')).toBe(true);
  });

  it('generates Sunday Review Shorts job comparing Friday recommended 5 games against actual winning numbers', async () => {
    // Mock Friday's saved 5 games for episode 1150
    (prisma.youtubeShortsJob.findFirst as jest.Mock).mockResolvedValueOnce({
      id: 'friday-job-id',
      episode: 1150,
      dayType: ShortsDayType.FRI_RECOMMEND,
      recommendedGames: JSON.stringify([
        {
          label: '게임 A',
          numbers: [3, 11, 19, 26, 35, 42],
          matchWithPrevious: 0,
          sourceType: 'ALGORITHM',
          sourceName: '총합 밸런스',
          description: '테스트 추천 조합',
        },
      ]),
    });

    const res = await handler.execute(
      new GenerateShortsJobCommand(ShortsDayType.SUN_REVIEW, 1150, true),
    );

    expect(res.success).toBe(true);
    const review = JSON.parse(res.job.reviewSummary!);
    expect(review.episode).toBe(1150);
    expect(review.winningNumbers).toEqual([3, 11, 19, 25, 34, 42]);
    expect(review.gameComparisons[0].matchedNumbers).toEqual([3, 11, 19, 42]);
    expect(review.gameComparisons[0].matchCount).toBe(4);
    expect(review.gameComparisons[0].nearMissNumbers).toEqual([26, 35]);
    expect(review.gameComparisons[0].rankLabel).toBe('4등 적중!');
  });

  it('generates Saturday Weather Shorts job with similarity match, 8-week cooldown, Friday AI ONE-PICK overlap, and 12:00 KST default upload time', async () => {
    jest.useFakeTimers();
    // 2025-01-18 09:30:00 KST (local/UTC before 12:00 so target 12:00 is in the future)
    jest.setSystemTime(new Date(2025, 0, 18, 9, 30, 0));

    const mockKmaWeatherService = {
      fetchTodaySaturdayWeather: jest.fn().mockResolvedValue({
        dateYmd: '20250118',
        drawDate: '2025-01-18',
        nx: 60,
        ny: 127,
        avgTemp: 1.0,
        minTemp: -3.0,
        maxTemp: 5.0,
        precipitation: 0,
        avgHumidity: 50,
        avgWindSpeed: 2.0,
        skyCode: 'CLEAR',
        condition: 'CLEAR',
        realtimePtyCode: 0,
        realtimeRain1h: 0,
      }),
    } as unknown as KmaWeatherService;

    const satHandler = new GenerateShortsJobHandler(
      geminiService,
      googleTtsService,
      mockKmaWeatherService,
    );

    // Candidate 1 (episode 900) is 100% identical, but was recently shown in cooldown!
    // Candidate 2 (episode 842) is 2nd most similar and NOT in cooldown -> must be picked!
    // Candidate 3 (episode 700) is rainy and much less similar.
    (prisma.episodeWeather.findMany as jest.Mock).mockResolvedValueOnce([
      {
        episode: 900,
        drawDate: '2020-02-29',
        avgTemp: 1.0,
        minTemp: -3.0,
        maxTemp: 5.0,
        precipitation: 0,
        avgHumidity: 50,
        avgWindSpeed: 2.0,
        skyCode: 'CLEAR',
        condition: 'CLEAR',
        winningNumber: {
          episode: 900,
          isDrawn: true,
          lt1WnNo: 1,
          lt2WnNo: 2,
          lt3WnNo: 3,
          lt4WnNo: 4,
          lt5WnNo: 5,
          lt6WnNo: 6,
          ltBnsWnNo: 7,
        },
      },
      {
        episode: 842,
        drawDate: '2019-01-19',
        avgTemp: 1.2,
        minTemp: -2.8,
        maxTemp: 5.2,
        precipitation: 0,
        avgHumidity: 52,
        avgWindSpeed: 2.2,
        skyCode: 'CLEAR',
        condition: 'CLEAR',
        winningNumber: {
          episode: 842,
          isDrawn: true,
          lt1WnNo: 14,
          lt2WnNo: 26,
          lt3WnNo: 32,
          lt4WnNo: 36,
          lt5WnNo: 39,
          lt6WnNo: 42,
          ltBnsWnNo: 38,
        },
      },
      {
        episode: 780,
        drawDate: '2017-11-11',
        avgTemp: 2.5,
        minTemp: -1.5,
        maxTemp: 6.8,
        precipitation: 0,
        avgHumidity: 56,
        avgWindSpeed: 2.6,
        skyCode: 'PARTLY_CLOUDY',
        condition: 'CLOUDY',
        winningNumber: {
          episode: 780,
          isDrawn: true,
          lt1WnNo: 5,
          lt2WnNo: 14,
          lt3WnNo: 20,
          lt4WnNo: 31,
          lt5WnNo: 39,
          lt6WnNo: 44,
          ltBnsWnNo: 11,
        },
      },
      {
        episode: 700,
        drawDate: '2016-04-30',
        avgTemp: 18.0,
        minTemp: 14.0,
        maxTemp: 22.0,
        precipitation: 25.0,
        avgHumidity: 88,
        avgWindSpeed: 6.5,
        skyCode: 'OVERCAST',
        condition: 'RAIN',
        winningNumber: {
          episode: 700,
          isDrawn: true,
          lt1WnNo: 5,
          lt2WnNo: 10,
          lt3WnNo: 15,
          lt4WnNo: 20,
          lt5WnNo: 25,
          lt6WnNo: 30,
          ltBnsWnNo: 35,
        },
      },
    ]);

    // Recent 8 SAT_WEATHER jobs include episode 900 -> triggers cooldown skip
    (prisma.youtubeShortsJob.findMany as jest.Mock).mockResolvedValueOnce([
      {
        manifestJson: JSON.stringify({
          weather: { matchedEpisode: 900 },
        }),
      },
    ]);

    // Friday's FRI_RECOMMEND job for episode 1151 with AI ONE-PICK overlapping [14, 39]
    (prisma.youtubeShortsJob.findFirst as jest.Mock).mockResolvedValueOnce({
      id: 'fri-job-1151',
      episode: 1151,
      dayType: ShortsDayType.FRI_RECOMMEND,
      manifestJson: JSON.stringify({
        recommendation: {
          bestPickGame: {
            label: '게임 E',
            sourceName: '핵또 베이지안 프리미엄',
            numbers: [4, 14, 21, 33, 39, 45],
            tier: 'PREMIUM',
          },
        },
      }),
    });

    const res = await satHandler.execute(
      new GenerateShortsJobCommand(ShortsDayType.SAT_WEATHER, 1151, true),
    );

    jest.useRealTimers();

    expect(res.success).toBe(true);
    expect(res.skipped).toBe(false);
    expect(res.job.dayType).toBe(ShortsDayType.SAT_WEATHER);
    expect(res.job.status).toBe(ShortsJobStatus.READY_FOR_REVIEW);
    expect(res.job.scheduledUploadAt.getHours()).toBe(12);
    expect(res.job.scheduledUploadAt.getMinutes()).toBe(0);

    const manifest = JSON.parse(res.job.manifestJson);
    expect(manifest.dayType).toBe(ShortsDayType.SAT_WEATHER);
    expect(manifest.weather).toMatchObject({
      episode: 1151,
      todayDate: '2025-01-18',
      todayWeather: {
        minTemp: -3.0,
        maxTemp: 5.0,
        avgHumidity: 50,
        conditionLabel: '맑음',
        skyCode: 'CLEAR',
      },
      matchedEpisode: 842,
      matchedDate: '2019-01-19',
      matchedWeather: {
        minTemp: -2.8,
        maxTemp: 5.2,
        avgHumidity: 52,
        conditionLabel: '맑음',
      },
      matchedWinningNumbers: [14, 26, 32, 36, 39, 42],
      matchedBonusNumber: 38,
      fridayOnePick: {
        label: '게임 E',
        sourceName: '핵또 베이지안 프리미엄',
        numbers: [4, 14, 21, 33, 39, 45],
        tier: 'PREMIUM',
      },
      overlappingNumbers: [14, 39],
    });
    expect(manifest.weather.similarityPercent).toBeGreaterThan(95);
    expect(manifest.weather.topMatches).toHaveLength(3);
    expect(manifest.weather.topMatches[0].episode).toBe(842);
    expect(
      manifest.weather.topMatches[0].similarityPercent,
    ).toBeGreaterThanOrEqual(manifest.weather.topMatches[1].similarityPercent);
    expect(
      manifest.weather.topMatches[1].similarityPercent,
    ).toBeGreaterThanOrEqual(manifest.weather.topMatches[2].similarityPercent);
    expect(Array.isArray(manifest.weather.topThreeCommonNumbers)).toBe(true);
    expect(manifest.scenes.map((s: any) => s.id)).toEqual([
      'scene-weekly-intro',
      'sat-hook',
      'sat-rank3',
      'sat-rank2',
      'sat-rank1',
      'sat-versus',
      'scene-outro',
    ]);
    expect(manifest.scenes[6].durationInFrames).toBeGreaterThanOrEqual(60);
  });

  it('throws clear BadRequestException for SAT_WEATHER when episode_weather table is empty', async () => {
    const mockKmaWeatherService = {
      fetchTodaySaturdayWeather: jest.fn().mockResolvedValue({
        dateYmd: '20250118',
        drawDate: '2025-01-18',
        nx: 60,
        ny: 127,
        avgTemp: 1.0,
        minTemp: -3.0,
        maxTemp: 5.0,
        precipitation: 0,
        avgHumidity: 50,
        avgWindSpeed: 2.0,
        skyCode: 'CLEAR',
        condition: 'CLEAR',
        realtimePtyCode: 0,
        realtimeRain1h: 0,
      }),
    } as unknown as KmaWeatherService;

    const satHandler = new GenerateShortsJobHandler(
      geminiService,
      googleTtsService,
      mockKmaWeatherService,
    );

    (prisma.episodeWeather.findMany as jest.Mock).mockResolvedValueOnce([]);

    await expect(
      satHandler.execute(
        new GenerateShortsJobCommand(ShortsDayType.SAT_WEATHER, 1151, true),
      ),
    ).rejects.toThrow('episode_weather');
  });

  it('schedules morning 07:00 KST slots for tomorrow when generated at 14:00 KST, and evening slots for same-day 18:00 KST', () => {
    const afternoonKst = new Date('2026-12-07T05:00:00.000Z');
    const friMorning = computeDefaultUploadTime(
      ShortsDayType.FRI_RECOMMEND,
      afternoonKst,
    );
    expect(friMorning.toISOString()).toBe('2026-12-07T22:00:00.000Z');

    const earlyMorningKst = new Date('2026-12-06T20:30:00.000Z');
    const sameDayMorning = computeDefaultUploadTime(
      ShortsDayType.MON_TRIVIA,
      earlyMorningKst,
    );
    expect(sameDayMorning.toISOString()).toBe('2026-12-06T22:00:00.000Z');

    const morning9Kst = new Date('2026-12-07T00:00:00.000Z');
    const friEvening = computeDefaultUploadTime(
      ShortsDayType.FRI_PREMIUM_ANALYSIS,
      morning9Kst,
    );
    expect(friEvening.toISOString()).toBe('2026-12-07T09:00:00.000Z');

    // Saturday 21:10 KST (12:10 UTC) -> same-day 22:00 KST (13:00 UTC)
    const satNightKst = new Date('2026-12-05T12:10:00.000Z');
    const satWinners = computeDefaultUploadTime(
      ShortsDayType.SAT_USER_WINNERS,
      satNightKst,
    );
    expect(satWinners.toISOString()).toBe('2026-12-05T13:00:00.000Z');

    // Sunday 15:00 KST (06:00 UTC) -> same-day 20:00 KST (11:00 UTC)
    const sunAfternoonKst = new Date('2026-12-06T06:00:00.000Z');
    const sunPremium = computeDefaultUploadTime(
      ShortsDayType.SUN_WINNING_PREMIUM,
      sunAfternoonKst,
    );
    expect(sunPremium.toISOString()).toBe('2026-12-06T11:00:00.000Z');
  });

  it('throws clear error when FRI_PREMIUM_ANALYSIS runs before FRI_RECOMMEND exists', async () => {
    (prisma.youtubeShortsJob.findFirst as jest.Mock).mockResolvedValueOnce(
      null,
    );

    await expect(
      handler.execute(
        new GenerateShortsJobCommand(
          ShortsDayType.FRI_PREMIUM_ANALYSIS,
          1151,
          true,
        ),
      ),
    ).rejects.toThrow('FRI_RECOMMEND');
  });
});
