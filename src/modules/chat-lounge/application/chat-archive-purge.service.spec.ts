import { NotFoundException } from '@nestjs/common';
import { prisma } from '../../../libs/prisma';
import { ChatArchivePurgeService } from './chat-archive-purge.service';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    chatLoungeConfig: {
      findUnique: jest.fn(),
    },
    chatRoom: {
      findUnique: jest.fn(),
    },
    chatMessage: {
      deleteMany: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    chatAiSummary: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    chatRoomArchive: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
  },
}));

describe('ChatArchivePurgeService', () => {
  let service: ChatArchivePurgeService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ChatArchivePurgeService();
  });

  describe('purgeOldMessages', () => {
    it('deletes only ChatMessage rows older than configured 14-day retention cutoff', async () => {
      const nowMs = Date.UTC(2026, 11, 16, 19, 0, 0);
      const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(nowMs);

      (prisma.chatLoungeConfig.findUnique as jest.Mock).mockResolvedValue({
        messageRetentionDays: 14,
      });
      (prisma.chatMessage.deleteMany as jest.Mock).mockResolvedValue({
        count: 42,
      });

      const result = await service.purgeOldMessages();

      const expectedCutoff = new Date(nowMs - 14 * 24 * 60 * 60 * 1000);
      expect(result.deletedCount).toBe(42);
      expect(result.cutoffDate.getTime()).toBe(expectedCutoff.getTime());
      expect(prisma.chatMessage.deleteMany).toHaveBeenCalledWith({
        where: {
          createdAt: {
            lt: expectedCutoff,
          },
        },
      });

      nowSpy.mockRestore();
    });
  });

  describe('createAdminArchive & readAdminArchive', () => {
    it('compresses messages with gzip and round-trips back to identical data', async () => {
      const createdAt = new Date('2026-12-16T10:00:00.000Z');
      (prisma.chatRoom.findUnique as jest.Mock).mockResolvedValue({
        id: 'room-1',
        title: '통계 토론방',
        topicTag: '통계',
      });
      (prisma.chatMessage.findMany as jest.Mock).mockResolvedValue([
        {
          id: 'msg-1',
          roomId: 'room-1',
          userId: 'user0001',
          senderType: 'USER',
          messageType: 'TEXT',
          content: '이번주 #7 #14 기대됩니다!',
          metadata: null,
          round: 1201,
          isBlinded: false,
          createdAt,
        },
        {
          id: 'msg-2',
          roomId: 'room-1',
          userId: 'user0002',
          senderType: 'USER',
          messageType: 'LOTTO_SHARE',
          content: '조합 공유',
          metadata: { numbers: [1, 7, 14, 21, 33, 45] },
          round: 1201,
          isBlinded: false,
          createdAt,
        },
      ]);
      (prisma.chatAiSummary.findMany as jest.Mock).mockResolvedValue([
        {
          id: 'sum-1',
          scope: 'ROOM_DAILY',
          round: 1201,
          summaryDate: '2026-12-16',
          title: '일일 요약',
          content: { headline: '요약 헤드라인' },
          mentionedNumbers: [{ number: 7, uniqueUsers: 2 }],
          sourceMessageCount: 2,
          createdAt,
        },
      ]);

      let savedRecord: Record<string, unknown> | null = null;
      (prisma.chatRoomArchive.create as jest.Mock).mockImplementation(
        async (args: { data: Record<string, unknown> }) => {
          savedRecord = {
            id: 'archive-1',
            ...args.data,
            createdAt,
          };
          return savedRecord;
        },
      );

      const created = await service.createAdminArchive('room-1', 1201, 'admin');

      expect(created.messageCount).toBe(2);
      expect(created.byteSize).toBeGreaterThan(0);

      (prisma.chatRoomArchive.findUnique as jest.Mock).mockResolvedValue(
        savedRecord,
      );

      const restored = await service.readAdminArchive('archive-1');

      expect(restored.id).toBe('archive-1');
      expect(restored.roomTitle).toBe('통계 토론방');
      expect(restored.messages).toEqual([
        {
          id: 'msg-1',
          userId: 'user0001',
          senderType: 'USER',
          messageType: 'TEXT',
          content: '이번주 #7 #14 기대됩니다!',
          metadata: null,
          round: 1201,
          isBlinded: false,
          createdAt: createdAt.toISOString(),
        },
        {
          id: 'msg-2',
          userId: 'user0002',
          senderType: 'USER',
          messageType: 'LOTTO_SHARE',
          content: '조합 공유',
          metadata: { numbers: [1, 7, 14, 21, 33, 45] },
          round: 1201,
          isBlinded: false,
          createdAt: createdAt.toISOString(),
        },
      ]);
      expect(restored.summaries).toHaveLength(1);
    });

    it('throws NotFoundException when archiving a non-existent room', async () => {
      (prisma.chatRoom.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        service.createAdminArchive('missing-room', null, 'admin'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getStorageStats', () => {
    it('returns message, archive, and summary storage statistics', async () => {
      (prisma.chatMessage.count as jest.Mock).mockResolvedValue(1000);
      (prisma.chatRoomArchive.count as jest.Mock).mockResolvedValue(3);
      (prisma.chatRoomArchive.aggregate as jest.Mock).mockResolvedValue({
        _sum: { byteSize: 12345 },
      });
      (prisma.chatAiSummary.count as jest.Mock).mockResolvedValue(15);

      const stats = await service.getStorageStats();

      expect(stats).toEqual({
        totalMessages: 1000,
        estimatedMessageBytes: 256000,
        totalArchives: 3,
        totalArchiveBytes: 12345,
        totalSummaries: 15,
      });
    });
  });
});
