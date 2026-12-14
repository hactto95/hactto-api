import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma } from '../../../libs/prisma';
import { RedisService } from '../../../helpers/redis/application/redis.service';
import {
  USER_BALL_STATUS_READER_TOKEN,
  UserBallStatusReader,
} from '../domain/ports/ball-status-reader.port';
import {
  ARCHIVE_FOLDER_COLORS,
  ArchiveFolderColor,
  ArchiveItemRefDto,
  ArchiveItemType,
} from '../presentation/dtos/requests/archive-requests.dto';

export interface ArchiveMatchResult {
  winningNumbers: number[];
  matchedNumbers: number[];
  matchCount: number;
  bonusMatch: boolean;
  rank: number;
}

export interface ArchiveFolderDto {
  id: number;
  parentId: number | null;
  name: string;
  color: string;
  sortOrder: number;
  createdAt: string;
}

export interface ArchiveItemSummaryDto {
  itemKey: string;
  itemType: ArchiveItemType;
  id: number;
  episode: number;
  year: number;
  numbers: number[];
  alias: string | null;
  algorithm: {
    type: string;
    name: string;
    tier: string;
  } | null;
  isPremium: boolean;
  isUltraPremium?: boolean;
  isScanned?: boolean;
  matchResult: ArchiveMatchResult | null;
  folderIds: number[];
  createdAt: string;
}

export interface ArchiveResponseDto {
  currentEpisode: number;
  folders: ArchiveFolderDto[];
  items: ArchiveItemSummaryDto[];
}

const LOTTO_EPISODE_1_UTC_MS = Date.UTC(2002, 11, 7, 11, 0, 0); // 2002-12-07 20:00 KST
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function getEpisodeYear(episode: number): number {
  const safeEp = Math.max(1, episode);
  const drawDate = new Date(
    LOTTO_EPISODE_1_UTC_MS + (safeEp - 1) * SEVEN_DAYS_MS,
  );
  return drawDate.getUTCFullYear();
}

export function computeMatchResult(
  predictedNumbers: number[],
  winningNumber?: {
    isDrawn: boolean;
    lt1WnNo: number;
    lt2WnNo: number;
    lt3WnNo: number;
    lt4WnNo: number;
    lt5WnNo: number;
    lt6WnNo: number;
    ltBnsWnNo: number;
  } | null,
): ArchiveMatchResult | null {
  if (!winningNumber || !winningNumber.isDrawn) {
    return null;
  }
  const winningNumbersArr = [
    winningNumber.lt1WnNo,
    winningNumber.lt2WnNo,
    winningNumber.lt3WnNo,
    winningNumber.lt4WnNo,
    winningNumber.lt5WnNo,
    winningNumber.lt6WnNo,
    winningNumber.ltBnsWnNo,
  ];
  const predictedMain = predictedNumbers.slice(0, 6);
  const winningMain = winningNumbersArr.slice(0, 6);
  const winningBonus = winningNumbersArr[6];

  const matchedNumbers = predictedMain.filter((n) => winningMain.includes(n));
  const matchCount = matchedNumbers.length;
  const bonusMatch = predictedMain.includes(winningBonus);

  let rank = 0;
  if (matchCount === 6) rank = 1;
  else if (matchCount === 5 && bonusMatch) rank = 2;
  else if (matchCount === 5) rank = 3;
  else if (matchCount === 4) rank = 4;
  else if (matchCount === 3) rank = 5;

  return {
    winningNumbers: winningNumbersArr,
    matchedNumbers,
    matchCount,
    bonusMatch,
    rank,
  };
}

function parsePredictionNumbers(raw: string): number[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map(Number).filter((n) => Number.isFinite(n));
    }
    if (parsed && typeof parsed === 'object') {
      const orderedKeys = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
      const vals = orderedKeys
        .map((k) => Number((parsed as Record<string, unknown>)[k]))
        .filter((n) => Number.isFinite(n));
      if (vals.length === 6) return vals;
      return Object.values(parsed)
        .map(Number)
        .filter((n) => Number.isFinite(n));
    }
  } catch {
    // fallback for comma-separated format
  }
  return raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n));
}

function safeJsonParse<T = any>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

@Injectable()
export class ArchiveService {
  constructor(
    @Inject(USER_BALL_STATUS_READER_TOKEN)
    private readonly ballStatusReader: UserBallStatusReader,
    private readonly redisService: RedisService,
  ) {}

  private archiveCacheKey(userId: string): string {
    return `user:${userId}:archive`;
  }

  async invalidateCache(userId: string): Promise<void> {
    await this.redisService.del(this.archiveCacheKey(userId));
  }

  async getArchive(userId: string): Promise<ArchiveResponseDto> {
    if (!userId) {
      return { currentEpisode: 1, folders: [], items: [] };
    }

    const cacheKey = this.archiveCacheKey(userId);
    const cached = await this.redisService.get(cacheKey);
    if (cached) {
      return JSON.parse(cached) as ArchiveResponseDto;
    }

    const [latestDrawn, folders, predictions, personalPredictions] =
      await Promise.all([
        prisma.winningNumber.findFirst({
          where: { isDrawn: true },
          orderBy: { episode: 'desc' },
          select: { episode: true },
        }),
        prisma.archiveFolder.findMany({
          where: { userId },
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        }),
        prisma.prediction.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            episode: true,
            numbers: true,
            alias: true,
            createdAt: true,
            algorithm: {
              select: { type: true, name: true, tier: true },
            },
            winningNumber: {
              select: {
                isDrawn: true,
                lt1WnNo: true,
                lt2WnNo: true,
                lt3WnNo: true,
                lt4WnNo: true,
                lt5WnNo: true,
                lt6WnNo: true,
                ltBnsWnNo: true,
              },
            },
            folderItems: {
              where: { userId },
              select: { folderId: true },
            },
          },
        }),
        prisma.personalPrediction.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            episode: true,
            alias: true,
            pp1WnNo: true,
            pp2WnNo: true,
            pp3WnNo: true,
            pp4WnNo: true,
            pp5WnNo: true,
            pp6WnNo: true,
            createdAt: true,
            personalAnalysis: {
              select: { isPremium: true, isUltraPremium: true },
            },
            winningNumber: {
              select: {
                isDrawn: true,
                lt1WnNo: true,
                lt2WnNo: true,
                lt3WnNo: true,
                lt4WnNo: true,
                lt5WnNo: true,
                lt6WnNo: true,
                ltBnsWnNo: true,
              },
            },
            folderItems: {
              where: { userId },
              select: { folderId: true },
            },
          },
        }),
      ]);

    const currentEpisode = (latestDrawn?.episode ?? 0) + 1;

    const algorithmItems: ArchiveItemSummaryDto[] = predictions.map((p) => {
      const numbers = parsePredictionNumbers(p.numbers);
      const isUltraPremium = p.algorithm?.tier === 'ULTRA_PREMIUM';
      const isPremium =
        p.algorithm?.tier === 'PREMIUM' ||
        isUltraPremium ||
        Boolean(p.algorithm?.type?.endsWith('_PREMIUM'));

      return {
        itemKey: `ALGORITHM:${p.id}`,
        itemType: 'ALGORITHM',
        id: p.id,
        episode: p.episode,
        year: getEpisodeYear(p.episode),
        numbers,
        alias: p.alias ?? null,
        algorithm: p.algorithm
          ? {
              type: p.algorithm.type,
              name: p.algorithm.name ?? p.algorithm.type,
              tier: p.algorithm.tier,
            }
          : null,
        isPremium,
        isUltraPremium,
        matchResult: computeMatchResult(numbers, p.winningNumber),
        folderIds: p.folderItems.map((fi) => fi.folderId),
        createdAt: p.createdAt.toISOString(),
      };
    });

    const personalItems: ArchiveItemSummaryDto[] = personalPredictions.map(
      (pp) => {
        const numbers = [
          pp.pp1WnNo,
          pp.pp2WnNo,
          pp.pp3WnNo,
          pp.pp4WnNo,
          pp.pp5WnNo,
          pp.pp6WnNo,
        ];
        return {
          itemKey: `PERSONAL:${pp.id}`,
          itemType: 'PERSONAL',
          id: pp.id,
          episode: pp.episode,
          year: getEpisodeYear(pp.episode),
          numbers,
          alias: pp.alias ?? null,
          algorithm: null,
          isPremium: Boolean(pp.personalAnalysis?.isPremium),
          isUltraPremium: Boolean(pp.personalAnalysis?.isUltraPremium),
          isScanned: pp.personalAnalysis === null,
          matchResult: computeMatchResult(numbers, pp.winningNumber),
          folderIds: pp.folderItems.map((fi) => fi.folderId),
          createdAt: pp.createdAt.toISOString(),
        };
      },
    );

    const items = [...algorithmItems, ...personalItems].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    const response: ArchiveResponseDto = {
      currentEpisode,
      folders: folders.map((f) => ({
        id: f.id,
        parentId: f.parentId ?? null,
        name: f.name,
        color: f.color,
        sortOrder: f.sortOrder,
        createdAt: f.createdAt.toISOString(),
      })),
      items,
    };

    await this.redisService.set(cacheKey, JSON.stringify(response), 60);
    return response;
  }

  async getItemDetail(
    userId: string,
    itemType: ArchiveItemType,
    itemId: number,
  ): Promise<any> {
    if (itemType === 'ALGORITHM') {
      const pred = await prisma.prediction.findFirst({
        where: { id: itemId, userId },
        include: {
          algorithm: true,
          winningNumber: true,
          predictionAnalysis: {
            include: { analysis: true },
          },
        },
      });
      if (!pred) {
        throw new NotFoundException('예측 항목을 찾을 수 없습니다.');
      }

      const numbers = parsePredictionNumbers(pred.numbers);
      const temperatures =
        await this.ballStatusReader.getBallTemperatures(numbers);
      const rawAnalysis = pred.predictionAnalysis?.analysis;

      return {
        itemType: 'ALGORITHM',
        id: pred.id,
        episode: pred.episode,
        numbers,
        alias: pred.alias ?? null,
        algorithm: pred.algorithm?.type ?? pred.algorithmType,
        algorithmName: pred.algorithm?.name ?? pred.algorithmType,
        insight: pred.insight ?? null,
        matchResult: computeMatchResult(numbers, pred.winningNumber),
        analysis: rawAnalysis
          ? {
              id: rawAnalysis.id,
              reliability: Number(rawAnalysis.reliability),
              sum: rawAnalysis.sum,
              cnt0s: rawAnalysis.cnt0s,
              cnt10s: rawAnalysis.cnt10s,
              cnt20s: rawAnalysis.cnt20s,
              cnt30s: rawAnalysis.cnt30s,
              cnt40s: rawAnalysis.cnt40s,
              sumLastDigits: rawAnalysis.sumLastDigits,
              lastDigit0: safeJsonParse(rawAnalysis.lastDigit0) ?? [],
              lastDigit1: safeJsonParse(rawAnalysis.lastDigit1) ?? [],
              lastDigit2: safeJsonParse(rawAnalysis.lastDigit2) ?? [],
              lastDigit3: safeJsonParse(rawAnalysis.lastDigit3) ?? [],
              lastDigit4: safeJsonParse(rawAnalysis.lastDigit4) ?? [],
              lastDigit5: safeJsonParse(rawAnalysis.lastDigit5) ?? [],
              lastDigit6: safeJsonParse(rawAnalysis.lastDigit6) ?? [],
              lastDigit7: safeJsonParse(rawAnalysis.lastDigit7) ?? [],
              lastDigit8: safeJsonParse(rawAnalysis.lastDigit8) ?? [],
              lastDigit9: safeJsonParse(rawAnalysis.lastDigit9) ?? [],
              even: rawAnalysis.even,
              odd: rawAnalysis.odd,
              hot: rawAnalysis.hot,
              warm: rawAnalysis.warm,
              cold: rawAnalysis.cold,
              low: rawAnalysis.low,
              high: rawAnalysis.high,
              ac: rawAnalysis.ac,
              consecutive: safeJsonParse(rawAnalysis.consecutive) ?? [],
              temperatures,
            }
          : null,
      };
    }

    const pp = await prisma.personalPrediction.findFirst({
      where: { id: itemId, userId },
      include: {
        winningNumber: true,
        personalAnalysis: true,
      },
    });
    if (!pp) {
      throw new NotFoundException('개인 분석 항목을 찾을 수 없습니다.');
    }

    const numbers = [
      pp.pp1WnNo,
      pp.pp2WnNo,
      pp.pp3WnNo,
      pp.pp4WnNo,
      pp.pp5WnNo,
      pp.pp6WnNo,
    ];
    const temperatures =
      await this.ballStatusReader.getBallTemperatures(numbers);
    const pa = pp.personalAnalysis;

    return {
      itemType: 'PERSONAL',
      id: pp.id,
      episode: pp.episode,
      numbers,
      alias: pp.alias ?? null,
      isPremium: Boolean(pa?.isPremium),
      isUltraPremium: Boolean(pa?.isUltraPremium),
      geometry: safeJsonParse(pa?.premiumGeometry),
      insight: safeJsonParse(pa?.premiumInsight),
      ultraAnalysis: safeJsonParse(pa?.ultraAnalysis),
      matchResult: computeMatchResult(numbers, pp.winningNumber),
      analysis: pa
        ? {
            id: pa.id,
            sum: pa.sum,
            cnt0s: pa.cnt0s,
            cnt10s: pa.cnt10s,
            cnt20s: pa.cnt20s,
            cnt30s: pa.cnt30s,
            cnt40s: pa.cnt40s,
            sumLastDigits: pa.sumLastDigits,
            lastDigit0: safeJsonParse(pa.lastDigit0) ?? [],
            lastDigit1: safeJsonParse(pa.lastDigit1) ?? [],
            lastDigit2: safeJsonParse(pa.lastDigit2) ?? [],
            lastDigit3: safeJsonParse(pa.lastDigit3) ?? [],
            lastDigit4: safeJsonParse(pa.lastDigit4) ?? [],
            lastDigit5: safeJsonParse(pa.lastDigit5) ?? [],
            lastDigit6: safeJsonParse(pa.lastDigit6) ?? [],
            lastDigit7: safeJsonParse(pa.lastDigit7) ?? [],
            lastDigit8: safeJsonParse(pa.lastDigit8) ?? [],
            lastDigit9: safeJsonParse(pa.lastDigit9) ?? [],
            even: pa.even,
            odd: pa.odd,
            hot: pa.hot,
            warm: pa.warm,
            cold: pa.cold,
            low: pa.low,
            high: pa.high,
            ac: pa.ac,
            consecutive: safeJsonParse(pa.consecutive) ?? [],
            pair: safeJsonParse(pa.pair) ?? [],
            prime: pa.prime,
            composite: pa.composite,
            mul3: pa.mul3,
            win1: pa.win1,
            win2: pa.win2,
            win3: pa.win3,
            win4: pa.win4,
            win5: pa.win5,
            temperatures,
          }
        : null,
    };
  }

  async createFolder(
    userId: string,
    name: string,
    color: ArchiveFolderColor = 'cyan',
    parentId: number | null = null,
  ): Promise<ArchiveFolderDto> {
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 30) {
      throw new BadRequestException('폴더 이름은 1~30자 사이로 입력해 주세요.');
    }
    const safeColor = ARCHIVE_FOLDER_COLORS.includes(color) ? color : 'cyan';

    if (parentId !== null) {
      const parent = await prisma.archiveFolder.findFirst({
        where: { id: parentId, userId },
        select: { id: true },
      });
      if (!parent) {
        throw new NotFoundException('상위 폴더를 찾을 수 없습니다.');
      }
    }

    const existing = await prisma.archiveFolder.findFirst({
      where: { userId, parentId, name: trimmed },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        '같은 위치에 동일한 이름의 폴더가 이미 존재합니다.',
      );
    }

    const maxOrder = await prisma.archiveFolder.aggregate({
      where: { userId, parentId },
      _max: { sortOrder: true },
    });

    const folder = await prisma.archiveFolder.create({
      data: {
        userId,
        parentId,
        name: trimmed,
        color: safeColor,
        sortOrder: (maxOrder._max.sortOrder ?? -1) + 1,
      },
    });

    await this.invalidateCache(userId);
    return {
      id: folder.id,
      parentId: folder.parentId ?? null,
      name: folder.name,
      color: folder.color,
      sortOrder: folder.sortOrder,
      createdAt: folder.createdAt.toISOString(),
    };
  }

  async updateFolder(
    userId: string,
    folderId: number,
    patch: {
      name?: string;
      color?: ArchiveFolderColor;
      sortOrder?: number;
      parentId?: number | null;
    },
  ): Promise<ArchiveFolderDto> {
    const existing = await prisma.archiveFolder.findFirst({
      where: { id: folderId, userId },
    });
    if (!existing) {
      throw new NotFoundException('폴더를 찾을 수 없습니다.');
    }

    const data: Record<string, any> = {};
    const nextParentId =
      patch.parentId !== undefined ? patch.parentId : existing.parentId;

    if (patch.parentId !== undefined && patch.parentId !== existing.parentId) {
      if (patch.parentId === folderId) {
        throw new BadRequestException(
          '자기 자신을 상위 폴더로 지정할 수 없습니다.',
        );
      }
      if (patch.parentId !== null) {
        const allUserFolders = await prisma.archiveFolder.findMany({
          where: { userId },
          select: { id: true, parentId: true },
        });
        const parentMap = new Map<number, number | null>(
          allUserFolders.map((f) => [f.id, f.parentId]),
        );
        if (!parentMap.has(patch.parentId)) {
          throw new NotFoundException('대상 상위 폴더를 찾을 수 없습니다.');
        }
        let cursor: number | null | undefined = patch.parentId;
        const visited = new Set<number>();
        while (cursor !== null && cursor !== undefined) {
          if (cursor === folderId) {
            throw new BadRequestException(
              '하위 폴더 안으로 이동할 수 없습니다.',
            );
          }
          if (visited.has(cursor)) break;
          visited.add(cursor);
          cursor = parentMap.get(cursor) ?? null;
        }
      }
      data.parentId = patch.parentId;
    }

    const targetName =
      patch.name !== undefined ? patch.name.trim() : existing.name;
    if (patch.name !== undefined) {
      if (!targetName || targetName.length > 30) {
        throw new BadRequestException(
          '폴더 이름은 1~30자 사이로 입력해 주세요.',
        );
      }
      data.name = targetName;
    }

    if (targetName !== existing.name || nextParentId !== existing.parentId) {
      const dup = await prisma.archiveFolder.findFirst({
        where: {
          userId,
          parentId: nextParentId ?? null,
          name: targetName,
          NOT: { id: folderId },
        },
        select: { id: true },
      });
      if (dup) {
        throw new ConflictException(
          '같은 위치에 동일한 이름의 폴더가 이미 존재합니다.',
        );
      }
    }

    if (patch.color !== undefined) {
      if (!ARCHIVE_FOLDER_COLORS.includes(patch.color)) {
        throw new BadRequestException('지원하지 않는 폴더 색상입니다.');
      }
      data.color = patch.color;
    }
    if (patch.sortOrder !== undefined) {
      data.sortOrder = patch.sortOrder;
    }

    const updated = await prisma.archiveFolder.update({
      where: { id: folderId },
      data,
    });

    await this.invalidateCache(userId);
    return {
      id: updated.id,
      parentId: updated.parentId ?? null,
      name: updated.name,
      color: updated.color,
      sortOrder: updated.sortOrder,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  async deleteFolder(userId: string, folderId: number): Promise<void> {
    const existing = await prisma.archiveFolder.findFirst({
      where: { id: folderId, userId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('폴더를 찾을 수 없습니다.');
    }

    await prisma.archiveFolder.delete({ where: { id: folderId } });
    await this.invalidateCache(userId);
  }

  private async assertItemOwnership(
    userId: string,
    itemType: ArchiveItemType,
    itemId: number,
  ): Promise<void> {
    if (itemType === 'ALGORITHM') {
      const found = await prisma.prediction.findFirst({
        where: { id: itemId, userId },
        select: { id: true },
      });
      if (!found) {
        throw new NotFoundException('예측 항목을 찾을 수 없습니다.');
      }
    } else {
      const found = await prisma.personalPrediction.findFirst({
        where: { id: itemId, userId },
        select: { id: true },
      });
      if (!found) {
        throw new NotFoundException('개인 분석 항목을 찾을 수 없습니다.');
      }
    }
  }

  async syncItemFolders(
    userId: string,
    itemType: ArchiveItemType,
    itemId: number,
    folderIds: number[],
  ): Promise<{ folderIds: number[] }> {
    await this.assertItemOwnership(userId, itemType, itemId);

    const uniqueFolderIds = Array.from(new Set(folderIds));
    if (uniqueFolderIds.length > 0) {
      const ownedFolders = await prisma.archiveFolder.findMany({
        where: { userId, id: { in: uniqueFolderIds } },
        select: { id: true },
      });
      if (ownedFolders.length !== uniqueFolderIds.length) {
        throw new BadRequestException(
          '유효하지 않은 폴더가 포함되어 있습니다.',
        );
      }
    }

    const itemWhere =
      itemType === 'ALGORITHM'
        ? { userId, predictionId: itemId }
        : { userId, personalPredictionId: itemId };

    await prisma.$transaction(async (tx) => {
      await tx.archiveFolderItem.deleteMany({ where: itemWhere });
      if (uniqueFolderIds.length > 0) {
        await tx.archiveFolderItem.createMany({
          data: uniqueFolderIds.map((folderId) => ({
            folderId,
            userId,
            itemType,
            predictionId: itemType === 'ALGORITHM' ? itemId : null,
            personalPredictionId: itemType === 'PERSONAL' ? itemId : null,
          })),
          skipDuplicates: true,
        });
      }
    });

    await this.invalidateCache(userId);
    return { folderIds: uniqueFolderIds };
  }

  async addItemsToFolder(
    userId: string,
    folderId: number,
    items: ArchiveItemRefDto[],
  ): Promise<{ addedCount: number }> {
    const folder = await prisma.archiveFolder.findFirst({
      where: { id: folderId, userId },
      select: { id: true },
    });
    if (!folder) {
      throw new NotFoundException('폴더를 찾을 수 없습니다.');
    }
    if (!items.length) {
      return { addedCount: 0 };
    }

    const algoIds = Array.from(
      new Set(
        items.filter((i) => i.itemType === 'ALGORITHM').map((i) => i.itemId),
      ),
    );
    const personalIds = Array.from(
      new Set(
        items.filter((i) => i.itemType === 'PERSONAL').map((i) => i.itemId),
      ),
    );

    const [ownedAlgos, ownedPersonals] = await Promise.all([
      algoIds.length > 0
        ? prisma.prediction.findMany({
            where: { userId, id: { in: algoIds } },
            select: { id: true },
          })
        : Promise.resolve([]),
      personalIds.length > 0
        ? prisma.personalPrediction.findMany({
            where: { userId, id: { in: personalIds } },
            select: { id: true },
          })
        : Promise.resolve([]),
    ]);

    const rows = [
      ...ownedAlgos.map((a) => ({
        folderId,
        userId,
        itemType: 'ALGORITHM',
        predictionId: a.id,
        personalPredictionId: null,
      })),
      ...ownedPersonals.map((p) => ({
        folderId,
        userId,
        itemType: 'PERSONAL',
        predictionId: null,
        personalPredictionId: p.id,
      })),
    ];

    if (rows.length === 0) {
      return { addedCount: 0 };
    }

    const result = await prisma.archiveFolderItem.createMany({
      data: rows,
      skipDuplicates: true,
    });

    await this.invalidateCache(userId);
    return { addedCount: result.count };
  }

  async updateItemAlias(
    userId: string,
    itemType: ArchiveItemType,
    itemId: number,
    alias?: string | null,
  ): Promise<{ alias: string | null }> {
    await this.assertItemOwnership(userId, itemType, itemId);
    const normalized = alias?.trim() ? alias.trim().slice(0, 40) : null;

    if (itemType === 'ALGORITHM') {
      await prisma.prediction.update({
        where: { id: itemId },
        data: { alias: normalized },
      });
    } else {
      await prisma.personalPrediction.update({
        where: { id: itemId },
        data: { alias: normalized },
      });
    }

    await this.invalidateCache(userId);
    return { alias: normalized };
  }

  async deletePersonalItem(userId: string, itemId: number): Promise<void> {
    const existing = await prisma.personalPrediction.findFirst({
      where: { id: itemId, userId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('개인 분석 항목을 찾을 수 없습니다.');
    }

    await prisma.$transaction(async (tx) => {
      await tx.archiveFolderItem.deleteMany({
        where: { userId, personalPredictionId: itemId },
      });
      await tx.personalAnalysis.deleteMany({ where: { id: itemId } });
      await tx.personalPrediction.delete({ where: { id: itemId } });
    });

    await Promise.all([
      this.invalidateCache(userId),
      this.redisService.del(`user:${userId}:personal-predictions:history`),
    ]);
  }

  /**
   * QR 용지 스캔 번호를 분석(HON 소모) 없이 보관함에 무료로 직접 저장
   */
  async importScannedGames(
    userId: string,
    episode: number | null,
    games: number[][],
    folderId?: number | null,
  ): Promise<{
    savedCount: number;
    skippedDuplicates: number;
    episode: number;
  }> {
    if (!Array.isArray(games) || games.length === 0) {
      throw new BadRequestException('저장할 로또 번호 게임이 없습니다.');
    }

    const normalizedGames = games.slice(0, 5).map((g) => {
      const unique = Array.from(
        new Set(
          (Array.isArray(g) ? g : []).filter(
            (n) => Number.isInteger(n) && n >= 1 && n <= 45,
          ),
        ),
      ).sort((a, b) => a - b);
      if (unique.length !== 6) {
        throw new BadRequestException(
          '각 게임은 1~45 사이의 서로 다른 6개 번호여야 합니다.',
        );
      }
      return unique;
    });

    // FK(WinningNumber.episode) 안전 해석: 스캔 회차가 DB에 있으면 그대로 사용, 없으면 최신 회차 사용
    let targetEpisode: number | null = null;
    if (episode && Number.isInteger(episode) && episode > 0) {
      const found = await prisma.winningNumber.findUnique({
        where: { episode },
        select: { episode: true },
      });
      if (found) {
        targetEpisode = found.episode;
      }
    }

    if (!targetEpisode) {
      const latest = await prisma.winningNumber.findFirst({
        orderBy: { episode: 'desc' },
        select: { episode: true },
      });
      if (!latest) {
        throw new BadRequestException('기준 회차 정보를 찾을 수 없습니다.');
      }
      targetEpisode = latest.episode;
    }

    // 선택 폴더가 있다면 본인 소유 폴더인지 검증
    let validFolderId: number | null = null;
    if (folderId && Number.isInteger(folderId)) {
      const folder = await prisma.archiveFolder.findFirst({
        where: { id: folderId, userId },
        select: { id: true },
      });
      if (folder) validFolderId = folder.id;
    }

    // 동일 회차·동일 6개 번호 중복 스캔 방지
    const existingPredictions = await prisma.personalPrediction.findMany({
      where: { userId, episode: targetEpisode },
      select: {
        pp1WnNo: true,
        pp2WnNo: true,
        pp3WnNo: true,
        pp4WnNo: true,
        pp5WnNo: true,
        pp6WnNo: true,
      },
    });

    const existingKeys = new Set(
      existingPredictions.map((p) =>
        [p.pp1WnNo, p.pp2WnNo, p.pp3WnNo, p.pp4WnNo, p.pp5WnNo, p.pp6WnNo]
          .sort((a, b) => a - b)
          .join(','),
      ),
    );

    let savedCount = 0;
    let skippedDuplicates = 0;

    await prisma.$transaction(async (tx) => {
      for (let i = 0; i < normalizedGames.length; i++) {
        const nums = normalizedGames[i];
        const key = nums.join(',');
        if (existingKeys.has(key)) {
          skippedDuplicates += 1;
          continue;
        }
        existingKeys.add(key);

        const created = await tx.personalPrediction.create({
          data: {
            userId,
            episode: targetEpisode,
            alias: `제 ${targetEpisode}회 QR 스캔 (${String.fromCharCode(65 + i)})`,
            pp1WnNo: nums[0],
            pp2WnNo: nums[1],
            pp3WnNo: nums[2],
            pp4WnNo: nums[3],
            pp5WnNo: nums[4],
            pp6WnNo: nums[5],
          },
          select: { id: true },
        });

        if (validFolderId) {
          await tx.archiveFolderItem.create({
            data: {
              folderId: validFolderId,
              userId,
              itemType: 'PERSONAL',
              personalPredictionId: created.id,
            },
          });
        }

        savedCount += 1;
      }
    });

    await Promise.all([
      this.invalidateCache(userId),
      this.redisService.del(`user:${userId}:personal-predictions:history`),
    ]);

    return {
      savedCount,
      skippedDuplicates,
      episode: targetEpisode,
    };
  }

  /**
   * 보관함 긍정 프레이밍 성과 요약 (자동 채점 결과 · 누적 당첨 횟수/추정 당첨금 · 최고 등수 · 최신 추첨 회차 결과)
   */
  async getArchiveSummary(userId: string) {
    const archive = await this.getArchive(userId);
    const items = archive.items;

    const PRIZE_ESTIMATE_BY_RANK: Record<number, number> = {
      1: 2_000_000_000,
      2: 50_000_000,
      3: 1_500_000,
      4: 50_000,
      5: 5_000,
    };

    let generatedCount = 0;
    let analyzedCount = 0;
    let scannedCount = 0;
    let drawnGamesCount = 0;
    let pendingGamesCount = 0;
    let totalWins = 0;
    let bestRank: number | null = null;
    let estimatedPrizeTotal = 0;
    const rankCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    let latestDrawnEpisode = 0;

    for (const item of items) {
      if (item.itemType === 'ALGORITHM') generatedCount += 1;
      else if (item.isScanned) scannedCount += 1;
      else analyzedCount += 1;

      if (!item.matchResult) {
        pendingGamesCount += 1;
        continue;
      }

      drawnGamesCount += 1;
      if (item.episode > latestDrawnEpisode) {
        latestDrawnEpisode = item.episode;
      }

      const rank = item.matchResult.rank;
      if (rank >= 1 && rank <= 5) {
        totalWins += 1;
        rankCounts[rank] = (rankCounts[rank] || 0) + 1;
        estimatedPrizeTotal += PRIZE_ESTIMATE_BY_RANK[rank] ?? 0;
        if (bestRank === null || rank < bestRank) {
          bestRank = rank;
        }
      }
    }

    let latestDrawnSummary: {
      episode: number;
      gameCount: number;
      winCount: number;
      bestRank: number | null;
      estimatedPrize: number;
    } | null = null;

    if (latestDrawnEpisode > 0) {
      const latestItems = items.filter(
        (i) => i.episode === latestDrawnEpisode && i.matchResult !== null,
      );
      let latestWins = 0;
      let latestBestRank: number | null = null;
      let latestPrize = 0;
      for (const it of latestItems) {
        const r = it.matchResult?.rank ?? 0;
        if (r >= 1 && r <= 5) {
          latestWins += 1;
          latestPrize += PRIZE_ESTIMATE_BY_RANK[r] ?? 0;
          if (latestBestRank === null || r < latestBestRank) {
            latestBestRank = r;
          }
        }
      }
      latestDrawnSummary = {
        episode: latestDrawnEpisode,
        gameCount: latestItems.length,
        winCount: latestWins,
        bestRank: latestBestRank,
        estimatedPrize: latestPrize,
      };
    }

    return {
      totalGames: items.length,
      generatedCount,
      analyzedCount,
      scannedCount,
      drawnGamesCount,
      pendingGamesCount,
      totalWins,
      bestRank,
      rankCounts,
      estimatedPrizeTotal,
      latestDrawnSummary,
    };
  }
}
