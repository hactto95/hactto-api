import { Test, TestingModule } from '@nestjs/testing';
import { ManagerController } from '../../src/modules/manager/presentation/manager.controller';
import { USER_REPOSITORY_TOKEN } from '../../src/modules/user/domain/ports/user.port';
import { HonService } from '../../src/modules/user/application/hon.service';
import { PaymentService } from '../../src/modules/user/application/payment.service';
import { RefundService } from '../../src/modules/user/application/refund.service';
import { RedisService } from '../../src/helpers/redis/application/redis.service';
import { BadWordsService } from '../../src/modules/user/application/bad-words.service';
import { AppGateway } from '../../src/app.gateway';
import { NotFoundException } from '@nestjs/common';
import { RequestParser } from '../../src/common/utils/request-parser';
import { AdminOverviewService } from '../../src/modules/manager/application/admin-overview.service';
import { AdminUsersService } from '../../src/modules/manager/application/admin-users.service';
import { AdminTrafficService } from '../../src/modules/manager/application/admin-traffic.service';
import { AdminSystemHealthService } from '../../src/modules/manager/application/admin-system-health.service';
import { AdminSiteControlService } from '../../src/modules/manager/application/admin-site-control.service';

// Mock prisma
jest.mock('../../src/libs/prisma', () => ({
  prisma: {
    notice: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    inquiry: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
    block: {
      upsert: jest.fn().mockResolvedValue(undefined),
      deleteMany: jest.fn().mockResolvedValue(undefined),
    },
    paymentProjection: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  },
}));

import { prisma } from '../../src/libs/prisma';

describe('ManagerController', () => {
  let controller: ManagerController;
  let mockUserRepository: any;
  let mockHonService: any;
  let mockRedisService: any;

  beforeEach(async () => {
    mockUserRepository = {
      findById: jest.fn(),
    };

    mockHonService = {
      provisionHonByAdmin: jest.fn(),
      provisionUnlimitedSubscriptionByAdmin: jest.fn(),
    };

    mockRedisService = {
      set: jest.fn(),
      del: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ManagerController],
      providers: [
        { provide: USER_REPOSITORY_TOKEN, useValue: mockUserRepository },
        { provide: HonService, useValue: mockHonService },
        {
          provide: PaymentService,
          useValue: {
            getPaymentModeConfig: jest.fn(),
            setPaymentMode: jest.fn(),
            revokeEventPayments: jest.fn(),
          },
        },
        {
          provide: RefundService,
          useValue: {
            proposeRefund: jest.fn(),
            confirmRefund: jest.fn(),
            getAdminRefundPreview: jest.fn().mockResolvedValue({
              refundable: false,
              currentFreeHon: 0,
              currentPaidHon: 0,
              currentBalance: 0,
              calculatedRefundAmount: 0,
              restoredPaidHon: 0,
            }),
          },
        },
        { provide: RedisService, useValue: mockRedisService },
        {
          provide: BadWordsService,
          useValue: {
            getBadWords: jest.fn().mockReturnValue([]),
            addBadWord: jest.fn(),
            removeBadWord: jest.fn(),
          },
        },
        {
          provide: AppGateway,
          useValue: {
            server: { emit: jest.fn() },
            broadcastNotification: jest.fn(),
            sendNotificationToUser: jest.fn(),
            getConnectionStats: jest
              .fn()
              .mockReturnValue({ authenticatedCount: 0, totalCount: 0 }),
          },
        },
        {
          provide: AdminOverviewService,
          useValue: { getOverview: jest.fn().mockResolvedValue({}) },
        },
        {
          provide: AdminUsersService,
          useValue: {
            listUsers: jest.fn().mockResolvedValue({ data: [], meta: {} }),
            getUserSummary: jest.fn().mockResolvedValue({}),
          },
        },
        {
          provide: AdminTrafficService,
          useValue: { getMetrics: jest.fn().mockResolvedValue({}) },
        },
        {
          provide: AdminSystemHealthService,
          useValue: {
            getHealth: jest.fn().mockResolvedValue({}),
            getSchedulers: jest.fn().mockResolvedValue({ total: 0, jobs: [] }),
          },
        },
        {
          provide: AdminSiteControlService,
          useValue: {
            getMaintenance: jest.fn().mockResolvedValue({ enabled: false }),
            updateMaintenance: jest.fn().mockResolvedValue({ enabled: false }),
            getRateLimit: jest.fn().mockResolvedValue({ enabled: false }),
            updateRateLimit: jest.fn().mockResolvedValue({ enabled: false }),
            listBlockedIps: jest.fn().mockResolvedValue([]),
            blockIp: jest.fn().mockResolvedValue({}),
            unblockIp: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: RequestParser,
          useValue: {
            getIpOrThrow: jest.fn(),
            getHeaders: jest.fn(),
            getCookies: jest.fn(),
            getVisitorId: jest.fn(),
            getMasterKey: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<ManagerController>(ManagerController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getAllNotices', () => {
    it('should return all notices list', async () => {
      const mockNotices = [{ id: 1, title: 'Notice 1' }];
      (prisma.notice.findMany as jest.Mock).mockResolvedValue(mockNotices);

      const result = await controller.getAllNotices();

      expect(result).toEqual({ success: true, data: mockNotices });
      expect(prisma.notice.findMany).toHaveBeenCalled();
    });
  });

  describe('createNotice', () => {
    it('should create notice and return success', async () => {
      const mockNotice = { id: 1, title: 'New Notice', content: 'content' };
      (prisma.notice.create as jest.Mock).mockResolvedValue(mockNotice);

      const result = await controller.createNotice({
        title: 'New Notice',
        content: 'content',
        endsAt: '2026-12-31T23:59:59.000Z',
      });

      expect(result).toEqual({ success: true, data: mockNotice });
      expect(prisma.notice.create).toHaveBeenCalled();
    });
  });

  describe('blockUser', () => {
    it('should throw NotFoundException if user is not found', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        controller.blockUser('user-1', { description: 'spam', period: 24 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should block user, upsert DB block record and save to redis status', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: 'user-1',
      });

      const result = await controller.blockUser('user-1', {
        description: 'spam',
        period: 24,
      });

      expect(result).toEqual({ success: true });
      expect(prisma.block.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1' },
        }),
      );
      expect(mockRedisService.set).toHaveBeenCalledWith(
        'user-blocked:user-1',
        'true',
        expect.any(Number),
      );
    });
  });
});
