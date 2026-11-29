import { GenerateShortsJobHandler } from './generate-shorts-job.handler';
import { GenerateShortsJobCommand } from '../commands/generate-shorts-job.command';
import { GeminiService } from '../../../../common/services/gemini.service';
import { GoogleTtsService } from '../../infrastructure/services/google-tts.service';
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

  it('normalizes legacy 2-digit trivia IDs and alternates themes on Tuesday and Thursday', () => {
    expect(normalizeLegacyTriviaId('kr-01')).toBe('kr-001');
    expect(normalizeLegacyTriviaId('hi-05')).toBe('wh-005');
    expect(normalizeLegacyTriviaId('sc-02')).toBe('sm-002');
    expect(normalizeLegacyTriviaId('ma-01')).toBe('sm-017');

    // If last Tuesday job used legacy 'kr-01' (KOREA_LOTTO), next Tuesday job alternates to WORLD_HISTORY ('wh-001')
    const tuePick = pickNextShortsTriviaByDay({
      dayType: 'TUE_TRIVIA',
      history: [{ triviaId: 'kr-01', triviaCycle: 1 }],
      episode: 1151,
    });
    expect(tuePick.selectedCategory).toBe('WORLD_HISTORY');
    expect(tuePick.trivia.id).toBe('wh-001');
    expect(tuePick.triviaCycle).toBe(1);

    // If last Thursday job used 'sm-001' (SCIENCE_MATH), next Thursday job alternates to NUMBER_LORE ('nl-001')
    const thuPick = pickNextShortsTriviaByDay({
      dayType: 'THU_TRIVIA',
      history: [{ triviaId: 'sm-001', triviaCycle: 1 }],
      episode: 1151,
    });
    expect(thuPick.selectedCategory).toBe('NUMBER_LORE');
    expect(thuPick.trivia.id).toBe('nl-001');
    expect(thuPick.triviaCycle).toBe(1);
  });

  it('automatically promotes triviaCycle from 1 to 2 when all 410 day-type questions are exhausted', () => {
    const allTuesdayIds = [
      ...THEME_QUESTION_POOLS.KOREA_LOTTO.map((q) => q.id),
      ...THEME_QUESTION_POOLS.WORLD_HISTORY.map((q) => q.id),
    ];
    expect(allTuesdayIds).toHaveLength(410);

    const exhaustedCycle1History = allTuesdayIds.map((id) => ({
      triviaId: id,
      triviaCycle: 1,
    }));

    const cycle2Pick = pickNextShortsTriviaByDay({
      dayType: 'TUE_TRIVIA',
      history: exhaustedCycle1History,
      episode: 1561,
    });

    expect(cycle2Pick.triviaCycle).toBe(2);
    // Last item in exhaustedCycle1History was wh-205 (WORLD_HISTORY), so Cycle 2 starts by alternating back to KOREA_LOTTO (kr-001)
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

  it('generates Tuesday Trivia Shorts job with an unseen trivia item, triviaCycle=1, and 5-second hactto.com outro', async () => {
    const res = await handler.execute(
      new GenerateShortsJobCommand(ShortsDayType.TUE_TRIVIA, 1151, true),
    );

    expect(res.success).toBe(true);
    expect(res.skipped).toBe(false);
    expect(res.job.dayType).toBe(ShortsDayType.TUE_TRIVIA);
    expect(res.job.status).toBe(ShortsJobStatus.READY_FOR_REVIEW);
    expect(res.job.triviaId).toBe('kr-001');
    expect(res.job.triviaCycle).toBe(1);

    const manifest = JSON.parse(res.job.manifestJson);
    expect(manifest.trivia.triviaCycle).toBe(1);
    expect(manifest.scenes[manifest.scenes.length - 1].type).toBe('OUTRO');
    expect(
      manifest.scenes[manifest.scenes.length - 1].durationInFrames,
    ).toBeGreaterThanOrEqual(150);
  });

  it('generates Thursday Science/Math Trivia Shorts job with THU_TRIVIA dayType and science/math question', async () => {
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
    expect(manifest.scenes[0].id).toBe('thu-intro');
    expect(manifest.scenes[0].narration).not.toContain('ㅁ');
    expect(manifest.scenes[0].narration).not.toContain('3초 안에 맞춰보세요');
    expect(manifest.scenes[0].narration).toContain(
      '정답은 잠시 후 공개됩니다!',
    );
  });

  it('generates Friday Recommendation Shorts job with 5 games (Games A-E) persisted in recommendedGames', async () => {
    const res = await handler.execute(
      new GenerateShortsJobCommand(ShortsDayType.FRI_RECOMMEND, 1151, true),
    );

    expect(res.success).toBe(true);
    const games = JSON.parse(res.job.recommendedGames!);
    expect(games).toHaveLength(5);
    expect(games[0].label).toBe('게임 A');
    expect(games[4].label).toBe('게임 E');
    expect(games[0].numbers).toHaveLength(6);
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
});
