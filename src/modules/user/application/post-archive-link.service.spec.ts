import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PostArchiveLinkService } from './post-archive-link.service';
import { prisma } from '../../../libs/prisma';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    prediction: {
      findMany: jest.fn(),
    },
    personalPrediction: {
      findMany: jest.fn(),
    },
    winningNumber: {
      findMany: jest.fn(),
    },
  },
}));

describe('PostArchiveLinkService', () => {
  let service: PostArchiveLinkService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PostArchiveLinkService();
  });

  describe('resolveNewArchiveSnapshots', () => {
    it('resolves owned ALGORITHM and PERSONAL items into snapshots and deduplicates inputs', async () => {
      (prisma.prediction.findMany as jest.Mock).mockResolvedValue([
        {
          id: 101,
          episode: 1250,
          numbers: '[1, 7, 14, 22, 35, 41]',
          alias: '베이지안 주력',
          algorithmType: 'BAYESIAN_PREMIUM',
          algorithm: {
            type: 'BAYESIAN_PREMIUM',
            name: '베이지안 추론',
            tier: 'PREMIUM',
          },
        },
      ]);
      (prisma.personalPrediction.findMany as jest.Mock).mockResolvedValue([
        {
          id: 202,
          episode: 1250,
          alias: '내 수동 조합',
          pp1WnNo: 3,
          pp2WnNo: 11,
          pp3WnNo: 19,
          pp4WnNo: 27,
          pp5WnNo: 34,
          pp6WnNo: 42,
          personalAnalysis: { isPremium: true },
        },
      ]);

      const snapshots = await service.resolveNewArchiveSnapshots('user-1', [
        { itemType: 'ALGORITHM', itemId: 101 },
        { itemType: 'PERSONAL', itemId: 202 },
        { itemType: 'ALGORITHM', itemId: 101 }, // duplicate
      ]);

      expect(snapshots).toEqual([
        {
          itemType: 'ALGORITHM',
          itemId: 101,
          episode: 1250,
          numbers: '[1,7,14,22,35,41]',
          alias: '베이지안 주력',
          algorithmName: '베이지안 추론',
          algorithmTier: 'PREMIUM',
          isPremium: true,
        },
        {
          itemType: 'PERSONAL',
          itemId: 202,
          episode: 1250,
          numbers: '[3,11,19,27,34,42]',
          alias: '내 수동 조합',
          algorithmName: null,
          algorithmTier: null,
          isPremium: true,
        },
      ]);
    });

    it('throws ForbiddenException when requesting an item owned by another user or missing (IDOR protection)', async () => {
      (prisma.prediction.findMany as jest.Mock).mockResolvedValue([]);

      await expect(
        service.resolveNewArchiveSnapshots('user-1', [
          { itemType: 'ALGORITHM', itemId: 999 },
        ]),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws BadRequestException when more than 5 unique items are requested', async () => {
      await expect(
        service.resolveNewArchiveSnapshots('user-1', [
          { itemType: 'ALGORITHM', itemId: 1 },
          { itemType: 'ALGORITHM', itemId: 2 },
          { itemType: 'ALGORITHM', itemId: 3 },
          { itemType: 'ALGORITHM', itemId: 4 },
          { itemType: 'ALGORITHM', itemId: 5 },
          { itemType: 'ALGORITHM', itemId: 6 },
        ]),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.prediction.findMany).not.toHaveBeenCalled();
    });
  });

  describe('buildUpdateDiff', () => {
    it('keeps existing links without re-checking original Prediction/PersonalPrediction even if original item was deleted', async () => {
      const existingLinks = [
        { id: 10, itemType: 'ALGORITHM', itemId: 500 }, // deleted from Prediction table
        { id: 11, itemType: 'PERSONAL', itemId: 600 },
      ];

      (prisma.personalPrediction.findMany as jest.Mock).mockResolvedValue([
        {
          id: 700,
          episode: 1251,
          alias: '새 조합',
          pp1WnNo: 2,
          pp2WnNo: 8,
          pp3WnNo: 15,
          pp4WnNo: 23,
          pp5WnNo: 31,
          pp6WnNo: 44,
          personalAnalysis: { isPremium: false },
        },
      ]);

      const diff = await service.buildUpdateDiff(
        'user-1',
        existingLinks,
        [10], // keep link #10 (original deleted), drop link #11
        [{ itemType: 'PERSONAL', itemId: 700 }], // add new owned item #700
      );

      expect(prisma.prediction.findMany).not.toHaveBeenCalled();
      expect(diff.deleteIds).toEqual([11]);
      expect(diff.createSnapshots).toHaveLength(1);
      expect(diff.createSnapshots[0].itemId).toBe(700);
    });

    it('throws BadRequestException when kept + added links exceed 5', async () => {
      const existingLinks = [
        { id: 1, itemType: 'ALGORITHM', itemId: 1 },
        { id: 2, itemType: 'ALGORITHM', itemId: 2 },
        { id: 3, itemType: 'ALGORITHM', itemId: 3 },
        { id: 4, itemType: 'ALGORITHM', itemId: 4 },
      ];

      await expect(
        service.buildUpdateDiff(
          'user-1',
          existingLinks,
          [1, 2, 3, 4],
          [
            { itemType: 'PERSONAL', itemId: 10 },
            { itemType: 'PERSONAL', itemId: 11 },
          ],
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('enrichWithMatchResults', () => {
    it('returns empty array without DB query when links is empty', async () => {
      const res = await service.enrichWithMatchResults([]);
      expect(res).toEqual([]);
      expect(prisma.winningNumber.findMany).not.toHaveBeenCalled();
    });

    it('batch-queries WinningNumber once for unique episodes and computes main match, bonus match, and null for undrawn', async () => {
      (prisma.winningNumber.findMany as jest.Mock).mockResolvedValue([
        {
          episode: 1250,
          isDrawn: true,
          lt1WnNo: 1,
          lt2WnNo: 2,
          lt3WnNo: 3,
          lt4WnNo: 4,
          lt5WnNo: 5,
          lt6WnNo: 6,
          ltBnsWnNo: 7,
        },
        {
          episode: 1251,
          isDrawn: false,
          lt1WnNo: 0,
          lt2WnNo: 0,
          lt3WnNo: 0,
          lt4WnNo: 0,
          lt5WnNo: 0,
          lt6WnNo: 0,
          ltBnsWnNo: 0,
        },
      ]);

      const now = new Date('2026-12-06T00:00:00Z');
      const res = await service.enrichWithMatchResults([
        {
          id: 1,
          postId: 10,
          itemType: 'ALGORITHM',
          itemId: 101,
          episode: 1250,
          numbers: '[1,2,3,4,5,7]',
          alias: '2등 조합',
          algorithmName: '베이지안',
          algorithmTier: 'PREMIUM',
          isPremium: true,
          createdAt: now,
        },
        {
          id: 2,
          postId: 10,
          itemType: 'PERSONAL',
          itemId: 202,
          episode: 1250,
          numbers: '[1,2,3,4,5,6]',
          alias: '1등 조합',
          algorithmName: null,
          algorithmTier: null,
          isPremium: false,
          createdAt: now,
        },
        {
          id: 3,
          postId: 10,
          itemType: 'ALGORITHM',
          itemId: 103,
          episode: 1251,
          numbers: '[10,20,30,35,40,45]',
          alias: '미추첨',
          algorithmName: '마르코프',
          algorithmTier: 'STANDARD',
          isPremium: false,
          createdAt: now,
        },
      ]);

      expect(prisma.winningNumber.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.winningNumber.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { episode: { in: [1250, 1251] } },
        }),
      );

      expect(res[0].numbers).toEqual([1, 2, 3, 4, 5, 7]);
      expect(res[0].matchResult).toEqual({
        winningNumbers: [1, 2, 3, 4, 5, 6, 7],
        matchedNumbers: [1, 2, 3, 4, 5],
        matchCount: 5,
        bonusMatch: true,
        rank: 2,
      });

      expect(res[1].matchResult?.rank).toBe(1);
      expect(res[1].matchResult?.matchCount).toBe(6);

      expect(res[2].matchResult).toBeNull();
    });
  });
});
