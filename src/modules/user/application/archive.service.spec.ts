import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  ArchiveService,
  computeMatchResult,
  getEpisodeYear,
} from './archive.service';
import { prisma } from '../../../libs/prisma';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    winningNumber: { findFirst: jest.fn() },
    archiveFolder: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      aggregate: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    archiveFolderItem: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    prediction: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    personalPrediction: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    personalAnalysis: {
      deleteMany: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

describe('ArchiveService', () => {
  let service: ArchiveService;
  let ballStatusReader: { getBallTemperatures: jest.Mock };
  let redisService: { get: jest.Mock; set: jest.Mock; del: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();
    ballStatusReader = {
      getBallTemperatures: jest.fn().mockResolvedValue({}),
    };
    redisService = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };
    service = new ArchiveService(ballStatusReader as any, redisService as any);

    (prisma.$transaction as jest.Mock).mockImplementation(async (fn) =>
      fn({
        archiveFolderItem: prisma.archiveFolderItem,
        personalAnalysis: prisma.personalAnalysis,
        personalPrediction: prisma.personalPrediction,
      }),
    );
  });

  it('computes episode year and match rank accurately', () => {
    expect(getEpisodeYear(1)).toBe(2002);
    expect(getEpisodeYear(1200)).toBeGreaterThanOrEqual(2025);

    const match = computeMatchResult([1, 2, 3, 4, 5, 6], {
      isDrawn: true,
      lt1WnNo: 1,
      lt2WnNo: 2,
      lt3WnNo: 3,
      lt4WnNo: 4,
      lt5WnNo: 5,
      lt6WnNo: 10,
      ltBnsWnNo: 6,
    });
    expect(match?.rank).toBe(2);
    expect(match?.bonusMatch).toBe(true);
  });

  it('merges algorithm and personal items into lightweight archive sorted by createdAt DESC', async () => {
    (prisma.winningNumber.findFirst as jest.Mock).mockResolvedValue({
      episode: 1217,
    });
    (prisma.archiveFolder.findMany as jest.Mock).mockResolvedValue([
      {
        id: 1,
        name: '주력 조합',
        color: 'cyan',
        sortOrder: 0,
        createdAt: new Date('2026-12-01T00:00:00Z'),
      },
    ]);
    (prisma.prediction.findMany as jest.Mock).mockResolvedValue([
      {
        id: 10,
        episode: 1218,
        numbers: '[3,11,19,27,34,42]',
        alias: '베이지안 픽',
        createdAt: new Date('2026-12-04T10:00:00Z'),
        algorithm: {
          type: 'BAYESIAN_PREMIUM',
          name: '베이지안 추론',
          tier: 'PREMIUM',
        },
        winningNumber: { isDrawn: false },
        folderItems: [{ folderId: 1 }],
      },
    ]);
    (prisma.personalPrediction.findMany as jest.Mock).mockResolvedValue([
      {
        id: 20,
        episode: 1218,
        alias: null,
        pp1WnNo: 1,
        pp2WnNo: 5,
        pp3WnNo: 12,
        pp4WnNo: 23,
        pp5WnNo: 31,
        pp6WnNo: 44,
        createdAt: new Date('2026-12-05T10:00:00Z'),
        personalAnalysis: { isPremium: true },
        winningNumber: { isDrawn: false },
        folderItems: [{ folderId: 1 }],
      },
    ]);

    const res = await service.getArchive('user-1');

    expect(res.currentEpisode).toBe(1218);
    expect(res.folders).toHaveLength(1);
    expect(res.items).toHaveLength(2);
    expect(res.items[0].itemKey).toBe('PERSONAL:20');
    expect(res.items[0].isPremium).toBe(true);
    expect(res.items[1].itemKey).toBe('ALGORITHM:10');
    expect(res.items[1].alias).toBe('베이지안 픽');
    expect(res.items[1].folderIds).toEqual([1]);
    expect(redisService.set).toHaveBeenCalledWith(
      'user:user-1:archive',
      expect.any(String),
      60,
    );
  });

  it('prevents duplicate custom folder names per user', async () => {
    (prisma.archiveFolder.findFirst as jest.Mock).mockResolvedValue({ id: 1 });

    await expect(service.createFolder('user-1', '주력 조합')).rejects.toThrow(
      ConflictException,
    );
  });

  it('syncs M:N folders for an item and enforces XOR FK invariant', async () => {
    (prisma.personalPrediction.findFirst as jest.Mock).mockResolvedValue({
      id: 20,
    });
    (prisma.archiveFolder.findMany as jest.Mock).mockResolvedValue([
      { id: 1 },
      { id: 2 },
    ]);

    const res = await service.syncItemFolders('user-1', 'PERSONAL', 20, [1, 2]);

    expect(res.folderIds).toEqual([1, 2]);
    expect(prisma.archiveFolderItem.createMany).toHaveBeenCalledWith({
      data: [
        {
          folderId: 1,
          userId: 'user-1',
          itemType: 'PERSONAL',
          predictionId: null,
          personalPredictionId: 20,
        },
        {
          folderId: 2,
          userId: 'user-1',
          itemType: 'PERSONAL',
          predictionId: null,
          personalPredictionId: 20,
        },
      ],
      skipDuplicates: true,
    });
  });

  it('throws NotFoundException when updating alias of non-owned item', async () => {
    (prisma.prediction.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(
      service.updateItemAlias('user-1', 'ALGORITHM', 999, '테스트'),
    ).rejects.toThrow(NotFoundException);
  });
});
