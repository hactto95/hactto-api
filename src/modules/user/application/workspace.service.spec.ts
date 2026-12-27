import { ConflictException } from '@nestjs/common';
import { prisma } from '../../../libs/prisma';
import { AchievementService } from './achievement.service';
import { WorkspaceService } from './workspace.service';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    winningNumber: {
      findFirst: jest.fn(),
    },
    weeklyPortfolioItem: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
    },
  },
}));

describe('WorkspaceService.addPortfolioItem (candidate auto-promotion)', () => {
  const prismaMock = prisma as unknown as {
    winningNumber: { findFirst: jest.Mock };
    weeklyPortfolioItem: {
      findUnique: jest.Mock;
      updateMany: jest.Mock;
      create: jest.Mock;
      findMany: jest.Mock;
    };
  };

  let achievementService: jest.Mocked<
    Pick<AchievementService, 'incrementProgress' | 'setMaxProgress'>
  >;
  let service: WorkspaceService;

  const sampleNumbers = [3, 11, 19, 27, 34, 42];
  const baseRow = {
    id: 101,
    userId: 'user-1',
    targetEpisode: 1258,
    numbers: sampleNumbers,
    comboKey: '3-11-19-27-34-42',
    source: 'GENERATE',
    algorithmKey: 'hot-balance-v2',
    isPurchased: false,
    sortOrder: 0,
    memo: 'AI 추천 1번',
    matchedRank: null,
    matchedCount: null,
    bonusMatched: null,
    prizeAmount: null,
    scoredAt: null,
    createdAt: new Date('2026-12-27T01:00:00Z'),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prismaMock.winningNumber.findFirst.mockResolvedValue({ episode: 1257 });
    achievementService = {
      incrementProgress: jest.fn().mockResolvedValue(null),
      setMaxProgress: jest.fn().mockResolvedValue(null),
    };
    service = new WorkspaceService(
      achievementService as unknown as AchievementService,
    );
  });

  it('promotes an existing candidate via atomic CAS while preserving source, algorithmKey, and existing memo without double-counting PORTFOLIO_COLLECTOR', async () => {
    prismaMock.weeklyPortfolioItem.findUnique
      .mockResolvedValueOnce(baseRow)
      .mockResolvedValueOnce({ ...baseRow, isPurchased: true });
    prismaMock.weeklyPortfolioItem.updateMany.mockResolvedValueOnce({
      count: 1,
    });

    const result = await service.addPortfolioItem('user-1', {
      numbers: sampleNumbers,
      targetEpisode: 1258,
      source: 'SCAN',
      isPurchased: true,
      promoteCandidateIfExists: true,
      memo: 'QR 용지 등록',
    });

    expect(result.promoted).toBe(true);
    expect(result.item.isPurchased).toBe(true);
    expect(result.item.source).toBe('GENERATE');
    expect(result.item.algorithmKey).toBe('hot-balance-v2');
    expect(result.item.memo).toBe('AI 추천 1번');

    expect(prismaMock.weeklyPortfolioItem.updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        targetEpisode: 1258,
        comboKey: '3-11-19-27-34-42',
        isPurchased: false,
      },
      data: {
        isPurchased: true,
      },
    });
    expect(achievementService.incrementProgress).toHaveBeenCalledWith(
      'user-1',
      'PURCHASE_PLANNER',
      1,
    );
    expect(achievementService.incrementProgress).not.toHaveBeenCalledWith(
      'user-1',
      'PORTFOLIO_COLLECTOR',
      expect.anything(),
    );
  });

  it('fills scan memo when promoted candidate had an empty memo', async () => {
    const emptyMemoRow = { ...baseRow, memo: null };
    prismaMock.weeklyPortfolioItem.findUnique
      .mockResolvedValueOnce(emptyMemoRow)
      .mockResolvedValueOnce({
        ...emptyMemoRow,
        isPurchased: true,
        memo: '온라인 구매용지 등록',
      });
    prismaMock.weeklyPortfolioItem.updateMany.mockResolvedValueOnce({
      count: 1,
    });

    const result = await service.addPortfolioItem('user-1', {
      numbers: sampleNumbers,
      targetEpisode: 1258,
      source: 'SCAN',
      isPurchased: true,
      promoteCandidateIfExists: true,
      memo: '온라인 구매용지 등록',
    });

    expect(result.promoted).toBe(true);
    expect(prismaMock.weeklyPortfolioItem.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          isPurchased: true,
          memo: '온라인 구매용지 등록',
        },
      }),
    );
  });

  it('throws ConflictException when combination is already purchased', async () => {
    prismaMock.weeklyPortfolioItem.findUnique.mockResolvedValueOnce({
      ...baseRow,
      isPurchased: true,
    });

    await expect(
      service.addPortfolioItem('user-1', {
        numbers: sampleNumbers,
        targetEpisode: 1258,
        source: 'SCAN',
        isPurchased: true,
        promoteCandidateIfExists: true,
      }),
    ).rejects.toThrow(ConflictException);
    expect(prismaMock.weeklyPortfolioItem.updateMany).not.toHaveBeenCalled();
  });

  it('keeps legacy ConflictException when promoteCandidateIfExists is not enabled', async () => {
    prismaMock.weeklyPortfolioItem.findUnique.mockResolvedValueOnce(baseRow);

    await expect(
      service.addPortfolioItem('user-1', {
        numbers: sampleNumbers,
        targetEpisode: 1258,
        source: 'MANUAL',
        isPurchased: true,
      }),
    ).rejects.toThrow(ConflictException);
    expect(prismaMock.weeklyPortfolioItem.updateMany).not.toHaveBeenCalled();
  });

  it('recovers from concurrent P2002 race by promoting candidate via CAS', async () => {
    prismaMock.weeklyPortfolioItem.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(baseRow)
      .mockResolvedValueOnce({ ...baseRow, isPurchased: true });
    prismaMock.weeklyPortfolioItem.create.mockRejectedValueOnce({
      code: 'P2002',
    });
    prismaMock.weeklyPortfolioItem.updateMany.mockResolvedValueOnce({
      count: 1,
    });

    const result = await service.addPortfolioItem('user-1', {
      numbers: sampleNumbers,
      targetEpisode: 1258,
      source: 'SCAN',
      isPurchased: true,
      promoteCandidateIfExists: true,
    });

    expect(result.promoted).toBe(true);
    expect(result.item.isPurchased).toBe(true);
  });
});
