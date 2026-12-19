import { CommandBus } from '@nestjs/cqrs';
import { TaskService } from './task.service';
import { SystemStatusService } from '../utils/system-status/system-status.service';
import { IHonRepository } from '../../modules/user/domain/ports/hon.port';
import { IPaymentRepository } from '../../modules/user/domain/ports/payment.port';
import { prisma } from '../../libs/prisma';

jest.mock('../../libs/prisma', () => ({
  prisma: {
    adminHonEventSetting: {
      findMany: jest.fn(),
    },
    hon: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
    honEvent: {
      createMany: jest.fn(),
    },
    winningNumber: {
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

describe('TaskService', () => {
  let taskService: TaskService;
  let honRepository: jest.Mocked<IHonRepository>;

  beforeEach(() => {
    jest.clearAllMocks();

    honRepository = {
      getHon: jest.fn(),
      saveHon: jest.fn(),
      getSubscription: jest.fn(),
      saveSubscription: jest.fn(),
      findExpiredSubscriptions: jest.fn(),
      getActiveSubscriptionsToRenew: jest.fn(),
      saveHonEvent: jest.fn(),
      getHonEvents: jest.fn(),
    } as unknown as jest.Mocked<IHonRepository>;

    taskService = new TaskService(
      {} as CommandBus,
      {} as SystemStatusService,
      honRepository,
      {} as IPaymentRepository,
    );
  });

  describe('processAdminHonEvents', () => {
    it('executes RESET event only once when triggered concurrently', async () => {
      let resolveFindEvents!: (value: unknown[]) => void;
      (prisma.adminHonEventSetting.findMany as jest.Mock).mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveFindEvents = resolve;
          }),
      );
      (prisma.hon.findMany as jest.Mock).mockResolvedValue([
        { userId: 'user-1', freeBalance: 48, paidBalance: 0 },
      ]);
      (prisma.honEvent.createMany as jest.Mock).mockReturnValue('createManyOp');
      (prisma.hon.updateMany as jest.Mock).mockReturnValue('updateManyOp');
      (prisma.$transaction as jest.Mock).mockResolvedValue([]);

      const run1 = taskService.processAdminHonEvents();
      const run2 = taskService.processAdminHonEvents();

      resolveFindEvents([
        {
          id: 'event-1',
          type: 'RESET',
          amount: 50,
          isActive: true,
          startsAt: new Date(Date.now() - 10000),
          endsAt: null,
        },
      ]);

      await Promise.all([run1, run2]);

      expect(prisma.adminHonEventSetting.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.honEvent.createMany).toHaveBeenCalledTimes(1);
      expect(prisma.honEvent.createMany).toHaveBeenCalledWith({
        data: [
          {
            userId: 'user-1',
            type: 'ADMIN_PROVISION',
            amount: 2,
            freeAmount: 2,
            paidAmount: 0,
            balance: 50,
            description: '자동 이벤트 초기화',
          },
        ],
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });
  });

  describe('renewSubscriptions', () => {
    it('executes subscription renewal only once when triggered concurrently', async () => {
      let resolveExpired!: (value: unknown[]) => void;
      (honRepository.findExpiredSubscriptions as jest.Mock).mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveExpired = resolve;
          }),
      );

      const run1 = taskService.renewSubscriptions();
      const run2 = taskService.renewSubscriptions();

      resolveExpired([]);
      await Promise.all([run1, run2]);

      expect(honRepository.findExpiredSubscriptions).toHaveBeenCalledTimes(1);
    });
  });

  describe('publishWeeklyAiBriefing', () => {
    it('dispatches PublishAiWeeklyBriefingCommand when enabled', async () => {
      delete process.env.AI_AUTO_POST_ENABLED;
      const commandBusMock = { execute: jest.fn() } as unknown as CommandBus;
      const service = new TaskService(
        commandBusMock,
        {} as SystemStatusService,
        honRepository,
        {} as IPaymentRepository,
      );

      await service.publishWeeklyAiBriefing();

      expect(commandBusMock.execute).toHaveBeenCalledTimes(1);
    });

    it('skips execution when AI_AUTO_POST_ENABLED is false', async () => {
      process.env.AI_AUTO_POST_ENABLED = 'false';
      const commandBusMock = { execute: jest.fn() } as unknown as CommandBus;
      const service = new TaskService(
        commandBusMock,
        {} as SystemStatusService,
        honRepository,
        {} as IPaymentRepository,
      );

      await service.publishWeeklyAiBriefing();

      expect(commandBusMock.execute).not.toHaveBeenCalled();
      delete process.env.AI_AUTO_POST_ENABLED;
    });
  });

  describe('weekend evening shorts & draw delay Slack alerts', () => {
    it('chains SAT_USER_WINNERS generation right after draw + analysis + shops succeed', async () => {
      delete process.env.SHORTS_AUTO_GENERATE_ENABLED;
      delete process.env.SHORTS_WEEKEND_EVENING_ENABLED;
      delete process.env.SHORTS_WEEKEND_SAT_ENABLED;

      const commandBusMock = {
        execute: jest
          .fn()
          .mockResolvedValueOnce({ status: 'success', episode: 1206 })
          .mockResolvedValue(undefined),
      } as unknown as CommandBus;
      const systemStatusMock = {
        updateProgress: jest.fn().mockResolvedValue(undefined),
        setAnalysisStatus: jest.fn().mockResolvedValue(undefined),
      } as unknown as SystemStatusService;
      const slackMock = {
        notifyWinningNumberDrawDelayed: jest.fn().mockResolvedValue(true),
        notifyShortsGenerationFailed: jest.fn().mockResolvedValue(true),
      };

      const service = new TaskService(
        commandBusMock,
        systemStatusMock,
        honRepository,
        {} as IPaymentRepository,
        undefined,
        slackMock as any,
      );

      await service.fetchRecentWinningNumbers();

      // 1: FetchRecentWinningNumber, 2: Analyze, 3: FetchWinningShops, 4: GenerateShortsJob(SAT_USER_WINNERS)
      expect(commandBusMock.execute).toHaveBeenCalledTimes(4);
      const fourthCmd = (commandBusMock.execute as jest.Mock).mock.calls[3][0];
      expect(fourthCmd.dayType).toBe('SAT_USER_WINNERS');
      expect(fourthCmd.episode).toBe(1206);
      expect(slackMock.notifyWinningNumberDrawDelayed).not.toHaveBeenCalled();
    });

    it('sends Slack delay alert when all draw retries are exhausted without new episode', async () => {
      const commandBusMock = {
        execute: jest
          .fn()
          .mockResolvedValue({ status: 'waiting_new_episode', episode: 1205 }),
      } as unknown as CommandBus;
      const systemStatusMock = {
        updateProgress: jest.fn().mockResolvedValue(undefined),
        setAnalysisStatus: jest.fn().mockResolvedValue(undefined),
      } as unknown as SystemStatusService;
      const slackMock = {
        notifyWinningNumberDrawDelayed: jest.fn().mockResolvedValue(true),
      };

      const service = new TaskService(
        commandBusMock,
        systemStatusMock,
        honRepository,
        {} as IPaymentRepository,
        undefined,
        slackMock as any,
      );

      await (service as any).runWinningNumberFetchCycle({
        maxRetries: 2,
        retryIntervalMs: 0,
        phase: 'PRIMARY',
        updateProgress: false,
      });

      expect(systemStatusMock.setAnalysisStatus).toHaveBeenCalledWith(false);
      expect(slackMock.notifyWinningNumberDrawDelayed).toHaveBeenCalledWith({
        expectedEpisode: 1206,
        lastDrawnEpisode: 1205,
        attempts: 2,
        phase: 'PRIMARY',
      });
    });

    it('skips Saturday 22:00 LATE_RETRY when today Saturday episode is already drawn in DB', async () => {
      jest.useFakeTimers({ doNotFake: ['setTimeout'] });
      // 2026-12-12 22:00:00 KST (Saturday, episode 1254)
      jest.setSystemTime(new Date('2026-12-12T13:00:00.000Z'));

      try {
        (prisma.winningNumber.findFirst as jest.Mock).mockResolvedValue({
          episode: 1254,
        });

        const commandBusMock = {
          execute: jest.fn().mockResolvedValue({
            status: 'waiting_new_episode',
            episode: 1254,
          }),
        } as unknown as CommandBus;
        const systemStatusMock = {
          updateProgress: jest.fn().mockResolvedValue(undefined),
          setAnalysisStatus: jest.fn().mockResolvedValue(undefined),
        } as unknown as SystemStatusService;
        const slackMock = {
          notifyWinningNumberDrawDelayed: jest.fn().mockResolvedValue(true),
        };

        const service = new TaskService(
          commandBusMock,
          systemStatusMock,
          honRepository,
          {} as IPaymentRepository,
          undefined,
          slackMock as any,
        );

        await (service as any).runWinningNumberFetchCycle({
          maxRetries: 2,
          retryIntervalMs: 0,
          phase: 'LATE_RETRY',
          updateProgress: false,
        });

        expect(commandBusMock.execute).not.toHaveBeenCalled();
        expect(slackMock.notifyWinningNumberDrawDelayed).not.toHaveBeenCalled();
        expect(systemStatusMock.setAnalysisStatus).toHaveBeenCalledWith(false);
      } finally {
        jest.useRealTimers();
      }
    });

    it('runs Saturday 22:00 LATE_RETRY normally when today Saturday episode is not yet drawn in DB', async () => {
      jest.useFakeTimers({ doNotFake: ['setTimeout'] });
      // 2026-12-12 22:00:00 KST (Saturday, expected episode 1254)
      jest.setSystemTime(new Date('2026-12-12T13:00:00.000Z'));

      try {
        (prisma.winningNumber.findFirst as jest.Mock).mockResolvedValue({
          episode: 1253,
        });

        const commandBusMock = {
          execute: jest
            .fn()
            .mockResolvedValueOnce({ status: 'success', episode: 1254 })
            .mockResolvedValue(undefined),
        } as unknown as CommandBus;
        const systemStatusMock = {
          updateProgress: jest.fn().mockResolvedValue(undefined),
          setAnalysisStatus: jest.fn().mockResolvedValue(undefined),
        } as unknown as SystemStatusService;
        const slackMock = {
          notifyWinningNumberDrawDelayed: jest.fn().mockResolvedValue(true),
        };

        const service = new TaskService(
          commandBusMock,
          systemStatusMock,
          honRepository,
          {} as IPaymentRepository,
          undefined,
          slackMock as any,
        );

        await (service as any).runWinningNumberFetchCycle({
          maxRetries: 2,
          retryIntervalMs: 0,
          phase: 'LATE_RETRY',
          updateProgress: false,
        });

        // 1: FetchRecentWinningNumber, 2: Analyze, 3: FetchWinningShops, 4: GenerateShortsJob
        expect(commandBusMock.execute).toHaveBeenCalledTimes(4);
        expect(slackMock.notifyWinningNumberDrawDelayed).not.toHaveBeenCalled();
      } finally {
        jest.useRealTimers();
      }
    });

    it('dispatches SUN_WINNING_PREMIUM on Sunday 15:00 when enabled', async () => {
      delete process.env.SHORTS_AUTO_GENERATE_ENABLED;
      delete process.env.SHORTS_WEEKEND_EVENING_ENABLED;
      delete process.env.SHORTS_WEEKEND_SUN_ENABLED;

      const commandBusMock = {
        execute: jest.fn().mockResolvedValue(undefined),
      } as unknown as CommandBus;

      const service = new TaskService(
        commandBusMock,
        {} as SystemStatusService,
        honRepository,
        {} as IPaymentRepository,
      );

      await service.generateSundayWinningPremiumShorts();

      expect(commandBusMock.execute).toHaveBeenCalledTimes(1);
      const cmd = (commandBusMock.execute as jest.Mock).mock.calls[0][0];
      expect(cmd.dayType).toBe('SUN_WINNING_PREMIUM');
    });
  });
});
