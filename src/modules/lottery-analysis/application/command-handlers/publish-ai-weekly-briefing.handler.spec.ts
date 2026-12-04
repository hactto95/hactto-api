import { PublishAiWeeklyBriefingHandler } from './publish-ai-weekly-briefing.handler';
import { PublishAiWeeklyBriefingCommand } from '../commands/publish-ai-weekly-briefing.command';
import { GeminiRetryExhaustedError } from '../../../../common/services/gemini.service';
import { prisma } from '../../../../libs/prisma';
import { AI_POST_TYPES } from '../../domain/types/ai-post-metadata.types';

jest.mock('../../../user/infrastructure/seeds/ai-analyst.seed', () => ({
  AI_ANALYST_USER_ID: 'AI_AGENT',
  ensureAiAnalystUser: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../../../libs/prisma', () => ({
  prisma: {
    post: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    winningNumber: {
      findMany: jest.fn(),
    },
    youtubeShortsJob: {
      findFirst: jest.fn(),
    },
    prediction: {
      findFirst: jest.fn(),
    },
  },
}));

describe('PublishAiWeeklyBriefingHandler', () => {
  let handler: PublishAiWeeklyBriefingHandler;
  let queryBus: any;
  let geminiService: any;
  let slackNotifierService: any;

  beforeEach(() => {
    jest.clearAllMocks();
    queryBus = {
      execute: jest.fn().mockResolvedValue({
        episode: 1199,
        getNumberArray: () => [2, 11, 19, 25, 33, 41, 7],
      }),
    };
    geminiService = {
      generateBriefing: jest.fn().mockResolvedValue({
        title: '[1200회 노하우] 금요일 AI ONE-PICK & 토요일 날씨 유사도 분석',
        content: '테스트 본문입니다.',
      }),
    };
    slackNotifierService = {
      notifyAiPostPublished: jest.fn().mockResolvedValue(true),
      notifyAiPostFailed: jest.fn().mockResolvedValue(true),
    };

    (prisma.post.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.winningNumber.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.post.create as jest.Mock).mockImplementation(({ data }) =>
      Promise.resolve({ id: 501, ...data }),
    );

    handler = new PublishAiWeeklyBriefingHandler(
      queryBus,
      geminiService,
      slackNotifierService,
    );
  });

  it('publishes WEEKLY_KNOWHOW using Friday AI ONE-PICK and Saturday weather similarity + Shorts URL', async () => {
    (prisma.youtubeShortsJob.findFirst as jest.Mock)
      .mockResolvedValueOnce({
        id: 'job-fri-10',
        manifestJson: JSON.stringify({
          recommendation: {
            bestPickGame: {
              label: 'AI ONE-PICK',
              numbers: [5, 12, 21, 29, 34, 43],
              sourceName: '프리미엄 밸런스 알고리즘',
              reason: '황금 총합 및 홀짝 균형',
            },
          },
        }),
      })
      .mockResolvedValueOnce({
        id: 'job-sat-11',
        youtubeVideoId: 'abc123XYZ',
        manifestJson: JSON.stringify({
          weather: {
            todayDate: '2026-12-05',
            todayWeather: '맑음 5도',
            matchedEpisode: 950,
            matchedDate: '2021-02-13',
            matchedWeather: '맑음 4.8도',
            similarityPercent: 94.2,
            matchedWinningNumbers: [5, 14, 21, 30, 38, 44],
            matchedBonusNumber: 10,
          },
        }),
      });

    const result = await handler.execute(new PublishAiWeeklyBriefingCommand());

    expect(result.success).toBe(true);
    expect(result.round).toBe(1200);
    expect(geminiService.generateBriefing).toHaveBeenCalledTimes(1);

    const ctx = geminiService.generateBriefing.mock.calls[0][0];
    expect(ctx.targetRound).toBe(1200);
    expect(ctx.bestPickGame.numbers).toEqual([5, 12, 21, 29, 34, 43]);
    expect(ctx.weatherSimilarity?.matchedEpisode).toBe(950);
    expect(ctx.weatherSimilarity?.overlappingNumbers).toEqual([5, 21]);
    expect(ctx.weatherSimilarity?.youtubeShortsUrl).toBe(
      'https://www.youtube.com/shorts/abc123XYZ',
    );

    const createData = (prisma.post.create as jest.Mock).mock.calls[0][0].data;
    expect(createData.aiPostType).toBe(AI_POST_TYPES.WEEKLY_KNOWHOW);
    const meta = JSON.parse(createData.aiMetadata);
    expect(meta.weatherSimilarity.satShortsJobId).toBe('job-sat-11');
    expect(meta.onePick.numbers).toEqual([5, 12, 21, 29, 34, 43]);
  });

  it('sends Slack failure alert with retry metadata when Gemini 3.8 fails 3 times', async () => {
    (prisma.youtubeShortsJob.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.prediction.findFirst as jest.Mock).mockResolvedValue(null);
    geminiService.generateBriefing.mockRejectedValue(
      new GeminiRetryExhaustedError('gemini-3.8-flash', 3, 'Timeout'),
    );

    await expect(
      handler.execute(new PublishAiWeeklyBriefingCommand()),
    ).rejects.toThrow(GeminiRetryExhaustedError);

    expect(slackNotifierService.notifyAiPostFailed).toHaveBeenCalledWith(
      1200,
      expect.stringContaining('3 attempts'),
      expect.objectContaining({
        postType: AI_POST_TYPES.WEEKLY_KNOWHOW,
        model: 'gemini-3.8-flash',
        attempts: 3,
      }),
    );
  });
});
