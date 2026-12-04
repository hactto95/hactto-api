import { PublishAiQuantAnalysisHandler } from './publish-ai-quant-analysis.handler';
import { PublishAiQuantAnalysisCommand } from '../commands/publish-ai-quant-analysis.command';
import { GeminiRetryExhaustedError } from '../../../../common/services/gemini.service';
import { prisma } from '../../../../libs/prisma';
import { AI_POST_TYPES } from '../../domain/types/ai-post-metadata.types';

jest.mock('../../../user/infrastructure/seeds/ai-analyst.seed', () => ({
  AI_ANALYST_USER_ID: 'AI_AGENT',
  ensureAiAnalystUser: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../../../libs/prisma', () => ({
  prisma: {
    winningNumber: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    post: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  },
}));

describe('PublishAiQuantAnalysisHandler', () => {
  let handler: PublishAiQuantAnalysisHandler;
  let geminiService: any;
  let slackNotifierService: any;

  const mockWinnings = [
    {
      episode: 1199,
      lt1WnNo: 2,
      lt2WnNo: 10,
      lt3WnNo: 18,
      lt4WnNo: 26,
      lt5WnNo: 34,
      lt6WnNo: 42,
      ltBnsWnNo: 5,
      winningNumberAnalysis: null,
    },
    {
      episode: 1200,
      lt1WnNo: 3,
      lt2WnNo: 13,
      lt3WnNo: 23,
      lt4WnNo: 33,
      lt5WnNo: 39,
      lt6WnNo: 45,
      ltBnsWnNo: 9,
      winningNumberAnalysis: null,
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    geminiService = {
      generateQuantAnalysis: jest.fn().mockResolvedValue({
        title: '[1200회 정량 분석] AC·홀짝 흐름 및 1201회 수학적 예측',
        content: 'AC가 상승 ▲(+2) 하였습니다.',
      }),
    };
    slackNotifierService = {
      notifyAiPostPublished: jest.fn().mockResolvedValue(true),
      notifyAiPostFailed: jest.fn().mockResolvedValue(true),
    };

    (prisma.winningNumber.findFirst as jest.Mock).mockResolvedValue(
      mockWinnings[1],
    );
    (prisma.winningNumber.findMany as jest.Mock).mockResolvedValue(
      mockWinnings,
    );
    (prisma.post.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.post.create as jest.Mock).mockImplementation(({ data }) =>
      Promise.resolve({ id: 700, ...data }),
    );

    handler = new PublishAiQuantAnalysisHandler(
      geminiService,
      slackNotifierService,
    );
  });

  it('publishes QUANT_ANALYSIS with deterministic metadata and notifies Slack', async () => {
    const res = await handler.execute(new PublishAiQuantAnalysisCommand());

    expect(res.success).toBe(true);
    expect(res.postId).toBe(700);
    expect(res.round).toBe(1200);

    const createData = (prisma.post.create as jest.Mock).mock.calls[0][0].data;
    expect(createData.aiPostType).toBe(AI_POST_TYPES.QUANT_ANALYSIS);
    const meta = JSON.parse(createData.aiMetadata);
    expect(meta.round).toBe(1200);
    expect(meta.nextRound).toBe(1201);
    expect(meta.metrics.oddCount.current).toBe(6);

    expect(slackNotifierService.notifyAiPostPublished).toHaveBeenCalledWith(
      expect.objectContaining({
        round: 1200,
        postId: 700,
        postType: AI_POST_TYPES.QUANT_ANALYSIS,
      }),
    );
  });

  it('sends Slack failure notification when Gemini retries are exhausted', async () => {
    geminiService.generateQuantAnalysis.mockRejectedValue(
      new GeminiRetryExhaustedError('gemini-3.8-flash', 3, '503 Unavailable'),
    );

    await expect(
      handler.execute(new PublishAiQuantAnalysisCommand()),
    ).rejects.toThrow(GeminiRetryExhaustedError);

    expect(slackNotifierService.notifyAiPostFailed).toHaveBeenCalledWith(
      1200,
      expect.stringContaining('3 attempts'),
      expect.objectContaining({
        postType: AI_POST_TYPES.QUANT_ANALYSIS,
        model: 'gemini-3.8-flash',
        attempts: 3,
      }),
    );
  });
});
