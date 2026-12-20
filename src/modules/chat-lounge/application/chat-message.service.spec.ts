import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ChatMessageService } from './chat-message.service';
import { ChatModerationFilterService } from './chat-moderation-filter.service';
import { LoungeRedisService } from '../infrastructure/lounge-redis.service';
import { prisma } from '../../../libs/prisma';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    winningNumber: {
      findFirst: jest.fn(),
    },
    chatRoom: {
      findUnique: jest.fn(),
    },
    chatUserSanction: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    chatMessage: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    chatReport: {
      create: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
  },
}));

describe('ChatMessageService', () => {
  let service: ChatMessageService;
  let loungeRedis: jest.Mocked<Pick<LoungeRedisService, 'checkRateLimit'>>;
  let moderationFilter: jest.Mocked<
    Pick<ChatModerationFilterService, 'validateContent'>
  >;

  beforeEach(() => {
    jest.clearAllMocks();

    loungeRedis = {
      checkRateLimit: jest
        .fn()
        .mockResolvedValue({ allowed: true, retryAfterSec: 0 }),
    };

    moderationFilter = {
      validateContent: jest.fn().mockResolvedValue({ ok: true }),
    };

    (prisma.winningNumber.findFirst as jest.Mock).mockResolvedValue({
      episode: 1200,
    });
    (prisma.chatRoom.findUnique as jest.Mock).mockResolvedValue({
      id: 'room-1',
      isActive: true,
    });
    (prisma.chatUserSanction.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.chatUserSanction.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: 'user0001',
      nickname: '로또고수',
      avatarUrl: 'https://example.com/avatar.png',
      subscription: { plan: 'MONTHLY', status: 'ACTIVE' },
    });

    service = new ChatMessageService(
      loungeRedis as unknown as LoungeRedisService,
      moderationFilter as unknown as ChatModerationFilterService,
    );
  });

  describe('validateLottoShareMetadata', () => {
    it('accepts 6 unique integers in 1..45 and returns them sorted with optional label', () => {
      const result = service.validateLottoShareMetadata({
        numbers: [45, 7, 1, 23, 14, 32],
        label: '  이번주 강력 추천  ',
      });

      expect(result).toEqual({
        numbers: [1, 7, 14, 23, 32, 45],
        label: '이번주 강력 추천',
      });
    });

    it('rejects duplicate numbers', () => {
      expect(() =>
        service.validateLottoShareMetadata({ numbers: [1, 2, 3, 4, 5, 5] }),
      ).toThrow(BadRequestException);
    });

    it('rejects out-of-range numbers', () => {
      expect(() =>
        service.validateLottoShareMetadata({ numbers: [0, 2, 3, 4, 5, 6] }),
      ).toThrow(BadRequestException);
      expect(() =>
        service.validateLottoShareMetadata({ numbers: [1, 2, 3, 4, 5, 46] }),
      ).toThrow(BadRequestException);
    });

    it('rejects wrong array length or non-integers', () => {
      expect(() =>
        service.validateLottoShareMetadata({ numbers: [1, 2, 3, 4, 5] }),
      ).toThrow(BadRequestException);
      expect(() =>
        service.validateLottoShareMetadata({ numbers: [1, 2, 3, 4, 5, 6.5] }),
      ).toThrow(BadRequestException);
    });
  });

  describe('sendMessage', () => {
    it('blocks sending to an inactive or nonexistent room', async () => {
      (prisma.chatRoom.findUnique as jest.Mock).mockResolvedValue({
        id: 'room-1',
        isActive: false,
      });

      await expect(
        service.sendMessage({
          roomId: 'room-1',
          userId: 'user0001',
          content: '안녕하세요',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('blocks muted or banned users with expiry info', async () => {
      const expiresAt = new Date('2027-01-01T00:00:00.000Z');
      (prisma.chatUserSanction.findFirst as jest.Mock).mockResolvedValue({
        id: 'sanc-1',
        userId: 'user0001',
        type: 'MUTE',
        reason: '도배',
        expiresAt,
      });

      await expect(
        service.sendMessage({
          roomId: 'room-1',
          userId: 'user0001',
          content: '안녕하세요',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks users who exceed the rate limit', async () => {
      loungeRedis.checkRateLimit.mockResolvedValue({
        allowed: false,
        retryAfterSec: 10,
      });

      await expect(
        service.sendMessage({
          roomId: 'room-1',
          userId: 'user0001',
          content: '도배 테스트',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('saves a valid LOTTO_SHARE message with sorted numbers and enriched author', async () => {
      const createdAt = new Date('2026-12-16T21:00:00.000Z');
      (prisma.chatMessage.create as jest.Mock).mockResolvedValue({
        id: 'msg-1',
        roomId: 'room-1',
        userId: 'user0001',
        senderType: 'USER',
        messageType: 'LOTTO_SHARE',
        content: '이번주 조합 공유합니다',
        metadata: { numbers: [3, 11, 19, 25, 34, 42] },
        round: 1201,
        isBlinded: false,
        createdAt,
      });

      const dto = await service.sendMessage({
        roomId: 'room-1',
        userId: 'user0001',
        content: '이번주 조합 공유합니다',
        messageType: 'LOTTO_SHARE',
        metadata: { numbers: [42, 3, 25, 11, 34, 19] },
      });

      expect(prisma.chatMessage.create).toHaveBeenCalledWith({
        data: {
          roomId: 'room-1',
          userId: 'user0001',
          senderType: 'USER',
          messageType: 'LOTTO_SHARE',
          content: '이번주 조합 공유합니다',
          metadata: { numbers: [3, 11, 19, 25, 34, 42] },
          round: 1201,
        },
      });
      expect(dto.author).toEqual({
        nickname: '로또고수',
        avatarUrl: 'https://example.com/avatar.png',
        subscriptionPlan: 'MONTHLY',
        equippedBadgeKey: null,
      });
    });
  });

  describe('getMessages', () => {
    it('returns chronological messages, masks blinded content, and computes nextCursor', async () => {
      const t1 = new Date('2026-12-16T20:00:00.000Z');
      const t2 = new Date('2026-12-16T20:01:00.000Z');
      const t3 = new Date('2026-12-16T20:02:00.000Z');

      // Query returns desc order, limit=2 so take=3 returns 3 rows indicating hasMore
      (prisma.chatMessage.findMany as jest.Mock).mockResolvedValue([
        {
          id: 'msg-3',
          roomId: 'room-1',
          userId: 'user0001',
          senderType: 'USER',
          messageType: 'TEXT',
          content: '가려져야 할 내용',
          metadata: null,
          round: 1201,
          isBlinded: true,
          createdAt: t3,
        },
        {
          id: 'msg-2',
          roomId: 'room-1',
          userId: 'user0001',
          senderType: 'USER',
          messageType: 'TEXT',
          content: '정상 메시지',
          metadata: null,
          round: 1201,
          isBlinded: false,
          createdAt: t2,
        },
        {
          id: 'msg-1',
          roomId: 'room-1',
          userId: 'user0001',
          senderType: 'USER',
          messageType: 'TEXT',
          content: '이전 페이지 메시지',
          metadata: null,
          round: 1201,
          isBlinded: false,
          createdAt: t1,
        },
      ]);
      (prisma.user.findMany as jest.Mock).mockResolvedValue([
        {
          id: 'user0001',
          nickname: '로또고수',
          avatarUrl: null,
          subscription: null,
        },
      ]);

      const result = await service.getMessages('room-1', undefined, 2);

      expect(result.nextCursor).toBe('msg-2');
      expect(result.messages).toHaveLength(2);
      expect(result.messages[0].id).toBe('msg-2');
      expect(result.messages[0].content).toBe('정상 메시지');
      expect(result.messages[1].id).toBe('msg-3');
      expect(result.messages[1].content).toBe(
        '관리자에 의해 가려진 메시지입니다.',
      );
    });
  });

  describe('reportMessage', () => {
    it('captures ±5 surrounding messages in contextSnapshot chronologically', async () => {
      const makeMsg = (index: number) => ({
        id: `msg-${index}`,
        roomId: 'room-1',
        userId: `user000${index % 9}`,
        senderType: 'USER',
        messageType: 'TEXT',
        content: `메시지 ${index}`,
        metadata: null,
        createdAt: new Date(Date.UTC(2026, 11, 16, 20, index, 0)),
      });

      const target = makeMsg(6);
      const beforeDesc = [
        makeMsg(5),
        makeMsg(4),
        makeMsg(3),
        makeMsg(2),
        makeMsg(1),
      ];
      const afterAsc = [
        makeMsg(7),
        makeMsg(8),
        makeMsg(9),
        makeMsg(10),
        makeMsg(11),
      ];

      (prisma.chatMessage.findUnique as jest.Mock).mockResolvedValue(target);
      (prisma.chatMessage.findMany as jest.Mock)
        .mockResolvedValueOnce(beforeDesc)
        .mockResolvedValueOnce(afterAsc);
      (prisma.chatReport.create as jest.Mock).mockImplementation(
        ({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({ id: 'rep-1', ...data }),
      );

      await service.reportMessage({
        messageId: 'msg-6',
        reporterId: 'rep00001',
        reason: 'ILLEGAL_TIPSTER',
        detail: '유료픽 홍보',
      });

      expect(prisma.chatReport.create).toHaveBeenCalledTimes(1);
      const createCall = (prisma.chatReport.create as jest.Mock).mock
        .calls[0][0] as {
        data: {
          messageId: string;
          roomId: string;
          reporterId: string;
          reportedUserId: string;
          reason: string;
          contextSnapshot: Array<{ id: string; isTarget: boolean }>;
        };
      };

      expect(createCall.data.messageId).toBe('msg-6');
      expect(createCall.data.roomId).toBe('room-1');
      expect(createCall.data.reportedUserId).toBe(target.userId);
      expect(createCall.data.contextSnapshot).toHaveLength(11);
      expect(createCall.data.contextSnapshot.map((m) => m.id)).toEqual([
        'msg-1',
        'msg-2',
        'msg-3',
        'msg-4',
        'msg-5',
        'msg-6',
        'msg-7',
        'msg-8',
        'msg-9',
        'msg-10',
        'msg-11',
      ]);
      expect(createCall.data.contextSnapshot[5].isTarget).toBe(true);
      expect(createCall.data.contextSnapshot[0].isTarget).toBe(false);
    });

    it('rejects reporting a message from a user who already has an active sanction', async () => {
      (prisma.chatMessage.findUnique as jest.Mock).mockResolvedValue({
        id: 'msg-6',
        roomId: 'room-1',
        userId: 'sanctioned-user',
        senderType: 'USER',
        messageType: 'TEXT',
        content: '욕설',
        metadata: null,
        createdAt: new Date('2026-12-17T10:00:00Z'),
      });
      (prisma.chatUserSanction.findFirst as jest.Mock).mockResolvedValue({
        id: 'sanction-1',
      });

      await expect(
        service.reportMessage({
          messageId: 'msg-6',
          reporterId: 'rep00001',
          reason: 'ABUSE',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.chatReport.create).not.toHaveBeenCalled();
    });
  });
});
