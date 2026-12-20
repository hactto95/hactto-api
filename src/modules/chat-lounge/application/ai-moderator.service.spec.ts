import { SlackNotifierService } from '../../../common/services/slack-notifier.service';
import { prisma } from '../../../libs/prisma';
import {
  ILlmSummarizerPort,
  SummarizeOutput,
} from '../infrastructure/llm-summarizer.port';
import { LoungeRedisService } from '../infrastructure/lounge-redis.service';
import { LoungeGateway } from '../presentation/lounge.gateway';
import { AiModeratorService } from './ai-moderator.service';
import { NumberMentionAggregatorService } from './number-mention-aggregator.service';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    winningNumber: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
    },
    chatLoungeConfig: {
      findUnique: jest.fn(),
    },
    chatRoom: {
      findMany: jest.fn(),
    },
    chatMessage: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    chatAiSummary: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
    },
  },
}));

describe('AiModeratorService', () => {
  let service: AiModeratorService;
  let summarizer: jest.Mocked<ILlmSummarizerPort>;
  let numberAggregator: NumberMentionAggregatorService;
  let loungeRedis: jest.Mocked<
    Pick<
      LoungeRedisService,
      | 'acquireCronLock'
      | 'acquireAiJobLock'
      | 'refreshAiJobLock'
      | 'releaseAiJobLock'
      | 'setAiJobState'
      | 'getAiJobState'
      | 'getLatestAiJobState'
      | 'acquireRoomSummaryLock'
      | 'releaseRoomSummaryLock'
      | 'isRoomSummarySkipped'
      | 'markRoomSummarySkipped'
    >
  >;
  let loungeGateway: jest.Mocked<
    Pick<LoungeGateway, 'emitAiSummary' | 'emitGlobalBriefing'>
  >;
  let slackNotifier: jest.Mocked<
    Pick<SlackNotifierService, 'notifyChatLoungeSummaryFailed'>
  >;

  const safeSummaryOutput: SummarizeOutput = {
    hasRelevantDiscussion: true,
    relevanceReason: '이월수 및 번호 분석 의견이 확인됨',
    title: '[2026-12-16] 자유 라운지 오늘의 요약',
    content: {
      headline: '오늘 라운지에서는 #7과 #14 번호 논의가 활발했습니다.',
      keyPoints: ['7번과 14번 언급이 가장 많았습니다.', '균형 조합 의견 공유'],
      sentimentNote: '차분하고 긍정적인 분위기였습니다.',
      disclaimer: 'AI 요약은 커뮤니티 토론 정리이며 당첨을 보장하지 않습니다.',
    },
    modelName: 'gemini-4-hydrogen',
    promptTokens: 320,
    completionTokens: 140,
  };

  beforeEach(() => {
    jest.clearAllMocks();

    summarizer = {
      summarize: jest.fn().mockResolvedValue(safeSummaryOutput),
    };
    numberAggregator = new NumberMentionAggregatorService();
    loungeRedis = {
      acquireCronLock: jest.fn().mockResolvedValue(true),
      acquireAiJobLock: jest
        .fn()
        .mockResolvedValue({ acquired: true, existingJobId: null }),
      refreshAiJobLock: jest.fn().mockResolvedValue(undefined),
      releaseAiJobLock: jest.fn().mockResolvedValue(undefined),
      setAiJobState: jest.fn().mockResolvedValue(undefined),
      getAiJobState: jest.fn().mockResolvedValue(null),
      getLatestAiJobState: jest.fn().mockResolvedValue(null),
      acquireRoomSummaryLock: jest.fn().mockResolvedValue(true),
      releaseRoomSummaryLock: jest.fn().mockResolvedValue(undefined),
      isRoomSummarySkipped: jest.fn().mockResolvedValue(false),
      markRoomSummarySkipped: jest.fn().mockResolvedValue(undefined),
    };
    loungeGateway = {
      emitAiSummary: jest.fn(),
      emitGlobalBriefing: jest.fn(),
    };
    slackNotifier = {
      notifyChatLoungeSummaryFailed: jest.fn().mockResolvedValue(true),
    };

    (prisma.winningNumber.findFirst as jest.Mock).mockResolvedValue({
      episode: 1200,
    });
    (prisma.chatLoungeConfig.findUnique as jest.Mock).mockResolvedValue({
      id: 1,
      minSummaryMessages: 3,
      geminiModel: 'gemini-4-hydrogen',
      thinkingLevel: 'low',
      systemPromptOverride: null,
    });

    service = new AiModeratorService(
      summarizer,
      numberAggregator,
      loungeRedis as unknown as LoungeRedisService,
      loungeGateway as unknown as LoungeGateway,
      0,
      slackNotifier as unknown as SlackNotifierService,
    );
  });

  describe('validateSummarySafety', () => {
    it('returns safe=true for clean summary output', () => {
      const result = service.validateSummarySafety(
        safeSummaryOutput.title,
        safeSummaryOutput.content,
      );
      expect(result).toEqual({ safe: true });
    });

    it('detects prohibited gambling and contact/URL patterns', () => {
      expect(
        service.validateSummarySafety(
          '당첨 확정 번호 공개',
          safeSummaryOutput.content,
        ).safe,
      ).toBe(false);
      expect(
        service.validateSummarySafety('일반 제목', {
          ...safeSummaryOutput.content,
          headline: '무조건 나오는 번호입니다',
        }).safe,
      ).toBe(false);
      expect(
        service.validateSummarySafety('일반 제목', {
          ...safeSummaryOutput.content,
          keyPoints: ['문의: open.kakao.com/o/abc'],
        }).safe,
      ).toBe(false);
      expect(
        service.validateSummarySafety('일반 제목', {
          ...safeSummaryOutput.content,
          sentimentNote: 'https://spam.example.com 참고',
        }).safe,
      ).toBe(false);
      expect(
        service.validateSummarySafety('일반 제목', {
          ...safeSummaryOutput.content,
          sentimentNote: '연락처 01012345678',
        }).safe,
      ).toBe(false);
    });
  });

  describe('runDailyRoomSummaries', () => {
    it('skips rooms with fewer than minSummaryMessages and processes active rooms sequentially with deterministic mentionedNumbers', async () => {
      const callOrder: string[] = [];

      (prisma.chatRoom.findMany as jest.Mock).mockResolvedValue([
        { id: 'room-quiet', title: '조용한 방', topicTag: '자유' },
        { id: 'room-active-1', title: '활발한 방 1', topicTag: '통계' },
        { id: 'room-active-2', title: '활발한 방 2', topicTag: '꿈해몽' },
      ]);

      (prisma.chatMessage.findMany as jest.Mock).mockImplementation(
        async (args: { where: { roomId: string } }) => {
          if (args.where.roomId === 'room-quiet') {
            return [
              {
                userId: 'u1',
                content: '#1',
                messageType: 'TEXT',
                metadata: null,
                createdAt: new Date('2026-12-16T05:00:00Z'),
              },
            ];
          }
          if (args.where.roomId === 'room-active-1') {
            return [
              {
                userId: 'u1',
                content: '#7 #7 #7',
                messageType: 'TEXT',
                metadata: null,
                createdAt: new Date('2026-12-16T05:00:00Z'),
              },
              {
                userId: 'u2',
                content: '#7 #14 좋아요',
                messageType: 'TEXT',
                metadata: null,
                createdAt: new Date('2026-12-16T05:05:00Z'),
              },
              {
                userId: 'u3',
                content: '조합 공유',
                messageType: 'LOTTO_SHARE',
                metadata: { numbers: [7, 14, 21, 28, 35, 42] },
                createdAt: new Date('2026-12-16T05:10:00Z'),
              },
            ];
          }
          return [
            {
              userId: 'u4',
              content: '#3',
              messageType: 'TEXT',
              metadata: null,
              createdAt: new Date('2026-12-16T06:00:00Z'),
            },
            {
              userId: 'u5',
              content: '#3',
              messageType: 'TEXT',
              metadata: null,
              createdAt: new Date('2026-12-16T06:01:00Z'),
            },
            {
              userId: 'u6',
              content: '#9',
              messageType: 'TEXT',
              metadata: null,
              createdAt: new Date('2026-12-16T06:02:00Z'),
            },
          ];
        },
      );

      summarizer.summarize.mockImplementation(async (input) => {
        callOrder.push(`start:${input.roomTitle}`);
        await Promise.resolve();
        callOrder.push(`end:${input.roomTitle}`);
        return safeSummaryOutput;
      });

      let summarySeq = 0;
      (prisma.chatAiSummary.create as jest.Mock).mockImplementation(
        async (args: { data: Record<string, unknown> }) => ({
          id: `sum-${++summarySeq}`,
          ...args.data,
          createdAt: new Date(),
        }),
      );
      (prisma.chatMessage.create as jest.Mock).mockResolvedValue({
        id: 'ai-msg-1',
      });

      const result = await service.runDailyRoomSummaries('2026-12-16');

      expect(result.skipped).toBe(false);
      expect(result.processedRooms).toBe(2);
      expect(result.skippedRooms).toBe(1);
      expect(result.summaryIds).toEqual(['sum-1', 'sum-2']);

      // Sequential execution check: room 1 finishes before room 2 starts
      expect(callOrder).toEqual([
        'start:활발한 방 1',
        'end:활발한 방 1',
        'start:활발한 방 2',
        'end:활발한 방 2',
      ]);

      // Deterministic mentionedNumbers passed to DB for room-active-1
      const firstCreateCall = (prisma.chatAiSummary.create as jest.Mock).mock
        .calls[0][0] as { data: { mentionedNumbers: unknown; roomId: string } };
      expect(firstCreateCall.data.roomId).toBe('room-active-1');
      expect(firstCreateCall.data.mentionedNumbers).toEqual([
        { number: 7, uniqueUsers: 3 },
        { number: 14, uniqueUsers: 2 },
        { number: 21, uniqueUsers: 1 },
        { number: 28, uniqueUsers: 1 },
        { number: 35, uniqueUsers: 1 },
      ]);

      expect(loungeGateway.emitAiSummary).toHaveBeenCalledTimes(2);
      expect(prisma.chatMessage.create).toHaveBeenCalledTimes(2);
    });

    it('skips saving and broadcasting when summarizer reports hasRelevantDiscussion=false', async () => {
      (prisma.chatRoom.findMany as jest.Mock).mockResolvedValue([
        {
          id: 'room-offtopic',
          slug: 'carryover',
          title: '이월수·이웃수 토론방',
          topicTag: '이월수',
          description: '직전 당첨번호 이월·이웃수 토론',
        },
      ]);
      (prisma.chatMessage.findMany as jest.Mock).mockResolvedValue([
        {
          userId: 'u1',
          content: '안녕하세요 ㅋㅋ',
          messageType: 'TEXT',
          metadata: null,
          createdAt: new Date('2026-12-16T05:00:00Z'),
        },
        {
          userId: 'u2',
          content: '테스트 중입니다',
          messageType: 'TEXT',
          metadata: null,
          createdAt: new Date('2026-12-16T05:01:00Z'),
        },
        {
          userId: 'u3',
          content: '오늘 날씨 좋네요',
          messageType: 'TEXT',
          metadata: null,
          createdAt: new Date('2026-12-16T05:02:00Z'),
        },
      ]);
      summarizer.summarize.mockResolvedValue({
        ...safeSummaryOutput,
        hasRelevantDiscussion: false,
        relevanceReason: '인사와 테스트 문구뿐이며 이월수 관련 토론이 없음',
        content: {
          ...safeSummaryOutput.content,
          keyPoints: [],
        },
      });

      const result = await service.runDailyRoomSummaries('2026-12-16');

      expect(result.processedRooms).toBe(0);
      expect(result.skippedRooms).toBe(1);
      expect(result.summaryIds).toEqual([]);
      expect(prisma.chatAiSummary.create).not.toHaveBeenCalled();
      expect(prisma.chatMessage.create).not.toHaveBeenCalled();
      expect(loungeGateway.emitAiSummary).not.toHaveBeenCalled();
    });

    it('continues remaining rooms and sends Slack alert when one room fails', async () => {
      (prisma.chatRoom.findMany as jest.Mock).mockResolvedValue([
        {
          id: 'room-fail',
          slug: 'carryover',
          title: '이월수·이웃수 토론방',
          topicTag: '이월수',
          description: '이월수',
        },
        {
          id: 'room-ok',
          slug: 'hot-cold',
          title: '열번호·냉번호 분석방',
          topicTag: '열번호/냉번호',
          description: '열냉번호',
        },
      ]);
      (prisma.chatMessage.findMany as jest.Mock).mockResolvedValue([
        {
          userId: 'u1',
          content: '#7 이월수',
          messageType: 'TEXT',
          metadata: null,
          createdAt: new Date('2026-12-16T05:00:00Z'),
        },
        {
          userId: 'u2',
          content: '#33 이월수',
          messageType: 'TEXT',
          metadata: null,
          createdAt: new Date('2026-12-16T05:01:00Z'),
        },
        {
          userId: 'u3',
          content: '#14 열번호',
          messageType: 'TEXT',
          metadata: null,
          createdAt: new Date('2026-12-16T05:02:00Z'),
        },
      ]);
      summarizer.summarize
        .mockRejectedValueOnce(new Error('HTTP 503 UNAVAILABLE'))
        .mockResolvedValueOnce(safeSummaryOutput);
      (prisma.chatAiSummary.create as jest.Mock).mockResolvedValue({
        id: 'sum-ok',
      });
      (prisma.chatMessage.create as jest.Mock).mockResolvedValue({
        id: 'ai-msg-ok',
      });

      const result = await service.runDailyRoomSummaries('2026-12-16');

      expect(result.processedRooms).toBe(1);
      expect(result.failedRooms).toEqual([
        {
          roomId: 'room-fail',
          roomTitle: '이월수·이웃수 토론방',
          roomSlug: 'carryover',
          error: 'HTTP 503 UNAVAILABLE',
        },
      ]);
      expect(slackNotifier.notifyChatLoungeSummaryFailed).toHaveBeenCalledWith(
        expect.objectContaining({
          scope: 'ROOM_DAILY',
          failedRooms: [
            expect.objectContaining({
              roomId: 'room-fail',
              roomTitle: '이월수·이웃수 토론방',
            }),
          ],
        }),
      );
    });

    it('skips rooms with existing ROOM_DAILY summary when skipExistingRooms=true', async () => {
      (prisma.chatRoom.findMany as jest.Mock).mockResolvedValue([
        {
          id: 'room-done',
          slug: 'carryover',
          title: '이월수·이웃수 토론방',
          topicTag: '이월수',
          description: '이월수',
        },
        {
          id: 'room-missing',
          slug: 'hot-cold',
          title: '열번호·냉번호 분석방',
          topicTag: '열번호',
          description: '열냉번호',
        },
      ]);
      (prisma.chatAiSummary.findFirst as jest.Mock)
        .mockResolvedValueOnce({
          id: 'existing-sum-1',
          title: '[2026-12-18] 기존 요약',
        })
        .mockResolvedValueOnce(null);
      (prisma.chatMessage.findMany as jest.Mock).mockResolvedValue([
        {
          userId: 'u1',
          content: '#7',
          messageType: 'TEXT',
          metadata: null,
          createdAt: new Date('2026-12-18T05:00:00Z'),
        },
        {
          userId: 'u2',
          content: '#14',
          messageType: 'TEXT',
          metadata: null,
          createdAt: new Date('2026-12-18T05:01:00Z'),
        },
        {
          userId: 'u3',
          content: '#21',
          messageType: 'TEXT',
          metadata: null,
          createdAt: new Date('2026-12-18T05:02:00Z'),
        },
      ]);
      (prisma.chatAiSummary.create as jest.Mock).mockResolvedValue({
        id: 'sum-new',
      });
      (prisma.chatMessage.create as jest.Mock).mockResolvedValue({
        id: 'ai-msg-new',
      });

      const result = await service.runDailyRoomSummaries(
        '2026-12-18',
        undefined,
        true,
        { skipExistingRooms: true },
      );

      expect(result.processedRooms).toBe(1);
      expect(result.skippedRooms).toBe(1);
      expect(summarizer.summarize).toHaveBeenCalledTimes(1);
      expect(summarizer.summarize).toHaveBeenCalledWith(
        expect.objectContaining({ roomSlug: 'hot-cold' }),
      );
    });
  });

  describe('triggerManualDailySummaryAsync & getDailySummaryJob', () => {
    it('defaults targetDate to yesterday KST and returns RUNNING state immediately', async () => {
      (prisma.chatRoom.findMany as jest.Mock).mockResolvedValue([]);

      const job = await service.triggerManualDailySummaryAsync();

      expect(job.status).toBe('RUNNING');
      expect(job.alreadyRunning).toBe(false);
      expect(job.summaryDate).toBe(service.getKstYesterdayDateString());
      expect(loungeRedis.setAiJobState).toHaveBeenCalled();
    });

    it('returns existing RUNNING job when lock is already held', async () => {
      const activeJob = {
        jobId: 'existing-job-1',
        summaryDate: '2026-12-18',
        roomId: null,
        round: 1201,
        status: 'RUNNING' as const,
        totalRooms: 5,
        completedRooms: 2,
        processedRooms: 2,
        skippedRooms: 0,
        summaryIds: ['s1', 's2'],
        failedRooms: [],
        startedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      loungeRedis.acquireAiJobLock.mockResolvedValue({
        acquired: false,
        existingJobId: 'existing-job-1',
      });
      loungeRedis.getAiJobState.mockResolvedValue(activeJob);

      const result = await service.triggerManualDailySummaryAsync('2026-12-18');

      expect(result.alreadyRunning).toBe(true);
      expect(result.jobId).toBe('existing-job-1');
    });

    it('marks RUNNING job as FAILED when updatedAt exceeds 35 minutes (stalled)', async () => {
      const staleTime = new Date(Date.now() - 40 * 60 * 1000).toISOString();
      loungeRedis.getAiJobState.mockResolvedValue({
        jobId: 'stale-job',
        summaryDate: '2026-12-18',
        roomId: null,
        round: 1201,
        status: 'RUNNING',
        totalRooms: 5,
        completedRooms: 1,
        processedRooms: 1,
        skippedRooms: 0,
        summaryIds: ['s1'],
        failedRooms: [],
        startedAt: staleTime,
        updatedAt: staleTime,
      });

      const job = await service.getDailySummaryJob('stale-job');

      expect(job?.status).toBe('FAILED');
      expect(job?.error).toContain('35분');
      expect(loungeRedis.setAiJobState).toHaveBeenCalledWith(
        expect.objectContaining({ jobId: 'stale-job', status: 'FAILED' }),
        expect.any(Number),
      );
    });
  });

  describe('runWeeklyGlobalBriefing', () => {
    beforeEach(() => {
      (prisma.chatRoom.findMany as jest.Mock).mockResolvedValue([
        { id: 'room-1', title: '자유 라운지' },
      ]);
      (prisma.chatAiSummary.findMany as jest.Mock).mockResolvedValue([
        {
          roomId: 'room-1',
          summaryDate: '2026-12-15',
          title: '화요일 요약',
          content: safeSummaryOutput.content,
        },
      ]);
      (prisma.chatMessage.findMany as jest.Mock).mockResolvedValue([
        {
          userId: 'u1',
          content: '#7 #19',
          messageType: 'TEXT',
          metadata: null,
          createdAt: new Date(),
        },
        {
          userId: 'u2',
          content: '#7',
          messageType: 'TEXT',
          metadata: null,
          createdAt: new Date(),
        },
      ]);
      (prisma.chatAiSummary.create as jest.Mock).mockImplementation(
        async (args: { data: Record<string, unknown> }) => ({
          id: 'global-1',
          ...args.data,
          createdAt: new Date(),
        }),
      );
    });

    it('auto-publishes and broadcasts when summary passes safety check, passing only dailySummaries and no raw messages', async () => {
      const saved = await service.runWeeklyGlobalBriefing(1201);

      expect(saved?.isPublished).toBe(true);
      expect(loungeGateway.emitGlobalBriefing).toHaveBeenCalledTimes(1);
      expect(summarizer.summarize).toHaveBeenCalledWith(
        expect.objectContaining({
          scope: 'GLOBAL_PRE_DRAW',
          messages: [],
          dailySummaries: expect.arrayContaining([
            expect.objectContaining({ roomTitle: '자유 라운지' }),
          ]),
        }),
      );
    });

    it('skips weekly global briefing and returns null when 0 daily summaries exist for the round', async () => {
      (prisma.chatAiSummary.findMany as jest.Mock).mockResolvedValue([]);

      const saved = await service.runWeeklyGlobalBriefing(1201);

      expect(saved).toBeNull();
      expect(summarizer.summarize).not.toHaveBeenCalled();
      expect(prisma.chatAiSummary.create).not.toHaveBeenCalled();
      expect(loungeGateway.emitGlobalBriefing).not.toHaveBeenCalled();
    });

    it('holds briefing with isPublished=false and skips broadcast when unsafe phrase is detected', async () => {
      summarizer.summarize.mockResolvedValue({
        ...safeSummaryOutput,
        title: '1등 보장 번호 브리핑',
      });

      const saved = await service.runWeeklyGlobalBriefing(1201);

      expect(saved?.isPublished).toBe(false);
      expect(loungeGateway.emitGlobalBriefing).not.toHaveBeenCalled();
    });
  });

  describe('getGlobalBriefingByRound', () => {
    it('attaches retrospectiveComparison against WinningNumber when the round is drawn', async () => {
      (prisma.chatAiSummary.findFirst as jest.Mock).mockResolvedValue({
        id: 'global-1200',
        scope: 'GLOBAL_PRE_DRAW',
        roomId: null,
        round: 1200,
        summaryDate: '2026-12-12',
        title: '[제 1200회] 주간 브리핑',
        content: safeSummaryOutput.content,
        mentionedNumbers: [
          { number: 7, uniqueUsers: 12 },
          { number: 14, uniqueUsers: 9 },
          { number: 23, uniqueUsers: 6 },
          { number: 40, uniqueUsers: 5 },
          { number: 45, uniqueUsers: 4 },
        ],
        sourceMessageCount: 120,
        modelName: 'gemini-4-hydrogen',
        promptTokens: 500,
        completionTokens: 200,
        isPublished: true,
        createdAt: new Date('2026-12-12T09:00:00Z'),
      });

      (prisma.winningNumber.findUnique as jest.Mock).mockResolvedValue({
        episode: 1200,
        lt1WnNo: 3,
        lt2WnNo: 7,
        lt3WnNo: 18,
        lt4WnNo: 23,
        lt5WnNo: 31,
        lt6WnNo: 44,
        ltBnsWnNo: 45,
        isDrawn: true,
      });

      const briefing = await service.getGlobalBriefingByRound(1200);

      expect(briefing?.retrospectiveComparison).toEqual({
        winningNumbers: [3, 7, 18, 23, 31, 44],
        bonusNumber: 45,
        matchedMentionedNumbers: [7, 23],
      });
    });

    it('returns retrospectiveComparison=null when WinningNumber is not yet drawn', async () => {
      (prisma.chatAiSummary.findFirst as jest.Mock).mockResolvedValue({
        id: 'global-1201',
        scope: 'GLOBAL_PRE_DRAW',
        roomId: null,
        round: 1201,
        summaryDate: '2026-12-19',
        title: '[제 1201회] 주간 브리핑',
        content: safeSummaryOutput.content,
        mentionedNumbers: [{ number: 7, uniqueUsers: 5 }],
        sourceMessageCount: 50,
        modelName: 'gemini-4-hydrogen',
        promptTokens: 300,
        completionTokens: 120,
        isPublished: true,
        createdAt: new Date('2026-12-19T09:00:00Z'),
      });
      (prisma.winningNumber.findUnique as jest.Mock).mockResolvedValue(null);

      const briefing = await service.getGlobalBriefingByRound(1201);

      expect(briefing?.retrospectiveComparison).toBeNull();
    });
  });
});
