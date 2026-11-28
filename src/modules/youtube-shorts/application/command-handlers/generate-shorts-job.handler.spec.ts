import { GenerateShortsJobHandler } from './generate-shorts-job.handler';
import { GenerateShortsJobCommand } from '../commands/generate-shorts-job.command';
import { GeminiService } from '../../../../common/services/gemini.service';
import { GoogleTtsService } from '../../infrastructure/services/google-tts.service';
import { prisma } from '../../../../libs/prisma';
import {
  ShortsDayType,
  ShortsJobStatus,
} from '../../../../generated/prisma/client';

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

describe('GenerateShortsJobHandler', () => {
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

  it('generates Tuesday Trivia Shorts job with an unseen trivia item and 5-second hactto.com outro', async () => {
    const res = await handler.execute(
      new GenerateShortsJobCommand(ShortsDayType.TUE_TRIVIA, 1151, true),
    );

    expect(res.success).toBe(true);
    expect(res.skipped).toBe(false);
    expect(res.job.dayType).toBe(ShortsDayType.TUE_TRIVIA);
    expect(res.job.status).toBe(ShortsJobStatus.READY_FOR_REVIEW);
    expect(res.job.triviaId).toBe('kr-01');

    const manifest = JSON.parse(res.job.manifestJson);
    expect(manifest.scenes[manifest.scenes.length - 1].type).toBe('OUTRO');
    expect(
      manifest.scenes[manifest.scenes.length - 1].durationInFrames,
    ).toBeGreaterThanOrEqual(150);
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
