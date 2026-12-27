import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma } from '../../../libs/prisma';
import {
  buildComboKey,
  computeNearMissNumbers,
  evaluatePortfolioBalance,
  GAME_UNIT_COST,
  getRankFromMatch,
  isSaturdayDrawPendingWindow,
  normalizeLottoNumbers,
  PortfolioBalanceReport,
  resolvePrizeAmount,
} from '../domain/workspace-calculator';
import {
  AchievementService,
  UnlockedAchievementEventDto,
  UserAchievementViewDto,
} from './achievement.service';
import {
  CreatePortfolioItemDto,
  UpdatePortfolioItemDto,
} from '../presentation/dtos/requests/workspace-requests.dto';

export interface PortfolioItemDto {
  id: number;
  targetEpisode: number;
  numbers: number[];
  source: string;
  algorithmKey: string | null;
  isPurchased: boolean;
  sortOrder: number;
  memo: string | null;
  matchedRank: number | null;
  matchedCount: number | null;
  bonusMatched: boolean | null;
  prizeAmount: number | null;
  scoredAt: string | null;
  createdAt: string;
}

export interface PortfolioResponseDto {
  targetEpisode: number;
  latestDrawnEpisode: number;
  isDrawPendingWindow: boolean;
  purchasedCount: number;
  balance: PortfolioBalanceReport;
  items: PortfolioItemDto[];
}

export interface DashboardSummaryDto {
  targetEpisode: number;
  latestDrawnEpisode: number;
  isDrawPendingWindow: boolean;
  equippedBadgeKey: string | null;
  weeklyBudget: number | null;
  portfolio: {
    totalGames: number;
    purchasedCount: number;
    uniqueCoverageCount: number;
    coveragePercent: number;
    balanceScore: number;
    balanceGrade: PortfolioBalanceReport['balanceGrade'];
    overheatedCount: number;
  };
  latestRecap: {
    episode: number;
    status: 'PENDING' | 'SCORED' | 'EMPTY';
    totalGames: number;
    winCount: number;
    bestRank: number | null;
    totalPrize: number;
  };
  imminentAchievement: UserAchievementViewDto | null;
}

export interface MyReportEpisodeDto {
  episode: number;
  drawDate: string | null;
  status: 'PENDING' | 'SCORED';
  winningNumbers: number[];
  bonus: number | null;
  totalGames: number;
  purchasedGames: number;
  winCount: number;
  totalCost: number;
  purchasedCost: number;
  totalPrize: number;
  items: Array<
    PortfolioItemDto & {
      nearMissNumbers: number[];
    }
  >;
}

export interface MyReportResponseDto {
  range: 'all' | '10w' | '3m';
  latestDrawnEpisode: number;
  isDrawPendingWindow: boolean;
  weeklyBudget: number | null;
  optInLedger: {
    allGamesCount: number;
    allTotalCost: number;
    allTotalPrize: number;
    allRoiPercent: number;
    purchasedGamesCount: number;
    purchasedTotalCost: number;
    purchasedTotalPrize: number;
    purchasedRoiPercent: number;
    bestRank: number | null;
    totalWins: number;
  };
  strategyHistory: Array<{
    key: string;
    label: string;
    totalGames: number;
    scoredGames: number;
    avgMatchCount: number;
    winCount: number;
  }>;
  episodes: MyReportEpisodeDto[];
  newlyUnlockedAchievements: UnlockedAchievementEventDto[];
}

const SOURCE_LABELS: Record<string, string> = {
  GENERATE: 'AI 번호 생성',
  ANALYZE: '번호 패턴 분석',
  BACKTEST: '타임머신 백테스트',
  SCAN: 'QR 영수증 스캔',
  MANUAL: '직접 입력',
};

@Injectable()
export class WorkspaceService {
  constructor(private readonly achievementService: AchievementService) {}

  private toItemDto(row: {
    id: number;
    targetEpisode: number;
    numbers: unknown;
    source: string;
    algorithmKey: string | null;
    isPurchased: boolean;
    sortOrder?: number;
    memo: string | null;
    matchedRank: number | null;
    matchedCount: number | null;
    bonusMatched: boolean | null;
    prizeAmount: number | null;
    scoredAt: Date | null;
    createdAt: Date;
  }): PortfolioItemDto {
    const nums = Array.isArray(row.numbers)
      ? row.numbers.map((n) => Number(n)).sort((a, b) => a - b)
      : [];
    return {
      id: row.id,
      targetEpisode: row.targetEpisode,
      numbers: nums,
      source: row.source,
      algorithmKey: row.algorithmKey,
      isPurchased: row.isPurchased,
      sortOrder: row.sortOrder ?? 0,
      memo: row.memo,
      matchedRank: row.matchedRank,
      matchedCount: row.matchedCount,
      bonusMatched: row.bonusMatched,
      prizeAmount: row.prizeAmount,
      scoredAt: row.scoredAt ? row.scoredAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private async getLatestDrawnEpisode(): Promise<number> {
    const latest = await prisma.winningNumber.findFirst({
      where: { isDrawn: true },
      orderBy: { episode: 'desc' },
      select: { episode: true },
    });
    return latest?.episode ?? 0;
  }

  private async lazyScorePastItems(
    userId: string,
    latestDrawnEpisode: number,
  ): Promise<UnlockedAchievementEventDto[]> {
    if (latestDrawnEpisode <= 0) return [];

    const unscored = await prisma.weeklyPortfolioItem.findMany({
      where: {
        userId,
        targetEpisode: { lte: latestDrawnEpisode },
        scoredAt: null,
      },
    });

    if (unscored.length === 0) return [];

    const episodes = Array.from(new Set(unscored.map((u) => u.targetEpisode)));
    const winningRows = await prisma.winningNumber.findMany({
      where: {
        episode: { in: episodes },
        isDrawn: true,
      },
    });

    const winMap = new Map(winningRows.map((w) => [w.episode, w]));
    const now = new Date();
    let winHits = 0;
    let nearMissHits = 0;

    for (const item of unscored) {
      const win = winMap.get(item.targetEpisode);
      if (!win) continue;

      const picked = Array.isArray(item.numbers)
        ? item.numbers.map((n) => Number(n))
        : [];
      const winMain = [
        win.lt1WnNo,
        win.lt2WnNo,
        win.lt3WnNo,
        win.lt4WnNo,
        win.lt5WnNo,
        win.lt6WnNo,
      ];
      const winSet = new Set(winMain);
      const matchCount = picked.filter((n) => winSet.has(n)).length;
      const bonusMatched = picked.includes(win.ltBnsWnNo);
      const rank = getRankFromMatch(matchCount, bonusMatched);
      const prizeAmount = resolvePrizeAmount(rank, {
        rank1WinAmount:
          win.rank1WinAmount !== null ? Number(win.rank1WinAmount) : null,
        rank2WinAmount:
          win.rank2WinAmount !== null ? Number(win.rank2WinAmount) : null,
        rank3WinAmount:
          win.rank3WinAmount !== null ? Number(win.rank3WinAmount) : null,
        rank4WinAmount:
          win.rank4WinAmount !== null ? Number(win.rank4WinAmount) : null,
        rank5WinAmount:
          win.rank5WinAmount !== null ? Number(win.rank5WinAmount) : null,
      });

      await prisma.weeklyPortfolioItem.update({
        where: { id: item.id },
        data: {
          matchedRank: rank,
          matchedCount: matchCount,
          bonusMatched,
          prizeAmount,
          scoredAt: now,
        },
      });

      if (rank !== null) winHits += 1;
      const nearMiss = computeNearMissNumbers(picked, winMain);
      if (nearMiss.length >= 2) nearMissHits += 1;
    }

    const newlyUnlocked: UnlockedAchievementEventDto[] = [];
    if (winHits > 0) {
      const u = await this.achievementService.incrementProgress(
        userId,
        'REAL_WIN_RECAP',
        winHits,
      );
      if (u) newlyUnlocked.push(u);
    }
    if (nearMissHits > 0) {
      const u = await this.achievementService.incrementProgress(
        userId,
        'NEAR_MISS_COLLECTOR',
        nearMissHits,
      );
      if (u) newlyUnlocked.push(u);
    }
    return newlyUnlocked;
  }

  async getDashboardSummary(userId: string): Promise<DashboardSummaryDto> {
    const latestDrawnEpisode = await this.getLatestDrawnEpisode();
    const targetEpisode = latestDrawnEpisode + 1;
    const isDrawPendingWindow = isSaturdayDrawPendingWindow();

    await this.lazyScorePastItems(userId, latestDrawnEpisode);

    const [user, currentItems, imminentAchievement] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { equippedBadgeKey: true, weeklyBudget: true },
      }),
      prisma.weeklyPortfolioItem.findMany({
        where: { userId, targetEpisode },
        orderBy: { createdAt: 'desc' },
      }),
      this.achievementService.getImminentAchievement(userId),
    ]);

    const lastEpisodeItems =
      latestDrawnEpisode > 0
        ? await prisma.weeklyPortfolioItem.findMany({
            where: { userId, targetEpisode: latestDrawnEpisode },
          })
        : [];

    const currentDtos = currentItems.map((r) => this.toItemDto(r));
    const balance = evaluatePortfolioBalance(currentDtos.map((i) => i.numbers));
    const purchasedCount = currentDtos.filter((i) => i.isPurchased).length;

    let recapStatus: 'PENDING' | 'SCORED' | 'EMPTY' = 'EMPTY';
    let winCount = 0;
    let bestRank: number | null = null;
    let totalPrize = 0;

    if (lastEpisodeItems.length > 0) {
      const anyUnscored = lastEpisodeItems.some((i) => !i.scoredAt);
      recapStatus = isDrawPendingWindow || anyUnscored ? 'PENDING' : 'SCORED';
      for (const item of lastEpisodeItems) {
        if (item.matchedRank !== null) {
          winCount += 1;
          if (bestRank === null || item.matchedRank < bestRank) {
            bestRank = item.matchedRank;
          }
          totalPrize += item.prizeAmount ?? 0;
        }
      }
    } else if (isDrawPendingWindow) {
      recapStatus = 'PENDING';
    }

    return {
      targetEpisode,
      latestDrawnEpisode,
      isDrawPendingWindow,
      equippedBadgeKey: user?.equippedBadgeKey ?? null,
      weeklyBudget: user?.weeklyBudget ?? null,
      portfolio: {
        totalGames: balance.totalGames,
        purchasedCount,
        uniqueCoverageCount: balance.uniqueCoverageCount,
        coveragePercent: balance.coveragePercent,
        balanceScore: balance.balanceScore,
        balanceGrade: balance.balanceGrade,
        overheatedCount: balance.overheatedNumbers.length,
      },
      latestRecap: {
        episode: latestDrawnEpisode,
        status: recapStatus,
        totalGames: lastEpisodeItems.length,
        winCount,
        bestRank,
        totalPrize,
      },
      imminentAchievement,
    };
  }

  async getPortfolio(
    userId: string,
    episode?: number,
  ): Promise<PortfolioResponseDto> {
    const latestDrawnEpisode = await this.getLatestDrawnEpisode();
    const targetEpisode = episode ?? latestDrawnEpisode + 1;
    const isDrawPendingWindow = isSaturdayDrawPendingWindow();

    if (targetEpisode <= latestDrawnEpisode) {
      await this.lazyScorePastItems(userId, latestDrawnEpisode);
    }

    const rows = await prisma.weeklyPortfolioItem.findMany({
      where: { userId, targetEpisode },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });

    const items = rows.map((r) => this.toItemDto(r));
    const balance = evaluatePortfolioBalance(items.map((i) => i.numbers));
    const purchasedCount = items.filter((i) => i.isPurchased).length;

    return {
      targetEpisode,
      latestDrawnEpisode,
      isDrawPendingWindow,
      purchasedCount,
      balance,
      items,
    };
  }

  private async promoteExistingCandidate(
    userId: string,
    targetEpisode: number,
    comboKey: string,
    existingMemo: string | null,
    incomingMemo?: string,
  ): Promise<{
    item: PortfolioItemDto;
    promoted: true;
    newlyUnlockedAchievements: UnlockedAchievementEventDto[];
  } | null> {
    const trimmedMemo = incomingMemo?.trim() || null;
    const casResult = await prisma.weeklyPortfolioItem.updateMany({
      where: {
        userId,
        targetEpisode,
        comboKey,
        isPurchased: false,
      },
      data: {
        isPurchased: true,
        ...(!existingMemo && trimmedMemo ? { memo: trimmedMemo } : {}),
      },
    });

    if (casResult.count === 0) {
      return null;
    }

    const updated = await prisma.weeklyPortfolioItem.findUnique({
      where: {
        userId_targetEpisode_comboKey: {
          userId,
          targetEpisode,
          comboKey,
        },
      },
    });

    if (!updated) {
      return null;
    }

    const newlyUnlockedAchievements: UnlockedAchievementEventDto[] = [];
    const buyUnlock = await this.achievementService.incrementProgress(
      userId,
      'PURCHASE_PLANNER',
      1,
    );
    if (buyUnlock) newlyUnlockedAchievements.push(buyUnlock);

    return {
      item: this.toItemDto(updated),
      promoted: true,
      newlyUnlockedAchievements,
    };
  }

  async addPortfolioItem(
    userId: string,
    dto: CreatePortfolioItemDto,
  ): Promise<{
    item: PortfolioItemDto;
    promoted?: boolean;
    newlyUnlockedAchievements: UnlockedAchievementEventDto[];
  }> {
    let normalized: number[];
    try {
      normalized = normalizeLottoNumbers(dto.numbers);
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }

    const latestDrawnEpisode = await this.getLatestDrawnEpisode();
    const targetEpisode = dto.targetEpisode ?? latestDrawnEpisode + 1;
    const comboKey = buildComboKey(normalized);
    const shouldPromoteCandidate =
      dto.isPurchased === true && dto.promoteCandidateIfExists === true;

    const existing = await prisma.weeklyPortfolioItem.findUnique({
      where: {
        userId_targetEpisode_comboKey: {
          userId,
          targetEpisode,
          comboKey,
        },
      },
    });

    if (existing) {
      if (shouldPromoteCandidate && !existing.isPurchased) {
        const promotedResult = await this.promoteExistingCandidate(
          userId,
          targetEpisode,
          comboKey,
          existing.memo,
          dto.memo,
        );
        if (promotedResult) {
          return promotedResult;
        }
      }

      throw new ConflictException(
        `제 ${targetEpisode}회 내 조합에 이미 동일한 번호가 담겨 있습니다.`,
      );
    }

    let created;
    try {
      created = await prisma.weeklyPortfolioItem.create({
        data: {
          userId,
          targetEpisode,
          numbers: normalized,
          comboKey,
          source: dto.source ?? 'MANUAL',
          algorithmKey: dto.algorithmKey ?? null,
          memo: dto.memo?.trim() || null,
          isPurchased: dto.isPurchased ?? false,
        },
      });
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? (err as { code?: string }).code
          : undefined;
      if (code === 'P2002') {
        if (shouldPromoteCandidate) {
          const raced = await prisma.weeklyPortfolioItem.findUnique({
            where: {
              userId_targetEpisode_comboKey: {
                userId,
                targetEpisode,
                comboKey,
              },
            },
          });
          if (raced && !raced.isPurchased) {
            const promotedResult = await this.promoteExistingCandidate(
              userId,
              targetEpisode,
              comboKey,
              raced.memo,
              dto.memo,
            );
            if (promotedResult) {
              return promotedResult;
            }
          }
        }
        throw new ConflictException(
          `제 ${targetEpisode}회 내 조합에 이미 동일한 번호가 담겨 있습니다.`,
        );
      }
      throw err;
    }

    const newlyUnlockedAchievements: UnlockedAchievementEventDto[] = [];

    const [collectorUnlock, distinctEpisodes, currentEpItems] =
      await Promise.all([
        this.achievementService.incrementProgress(
          userId,
          'PORTFOLIO_COLLECTOR',
          1,
        ),
        prisma.weeklyPortfolioItem.findMany({
          where: { userId },
          distinct: ['targetEpisode'],
          select: { targetEpisode: true },
        }),
        prisma.weeklyPortfolioItem.findMany({
          where: { userId, targetEpisode },
          select: { numbers: true },
        }),
      ]);

    if (collectorUnlock) newlyUnlockedAchievements.push(collectorUnlock);

    const streakUnlock = await this.achievementService.setMaxProgress(
      userId,
      'WEEKLY_ROUTINE',
      distinctEpisodes.length,
    );
    if (streakUnlock) newlyUnlockedAchievements.push(streakUnlock);

    const balance = evaluatePortfolioBalance(
      currentEpItems.map((r) =>
        Array.isArray(r.numbers) ? r.numbers.map((n) => Number(n)) : [],
      ),
    );
    if (balance.balanceScore >= 80 && currentEpItems.length >= 2) {
      const balUnlock = await this.achievementService.incrementProgress(
        userId,
        'BALANCED_DESIGNER',
        1,
      );
      if (balUnlock) newlyUnlockedAchievements.push(balUnlock);
    }

    if (dto.isPurchased) {
      const buyUnlock = await this.achievementService.incrementProgress(
        userId,
        'PURCHASE_PLANNER',
        1,
      );
      if (buyUnlock) newlyUnlockedAchievements.push(buyUnlock);
    }

    return {
      item: this.toItemDto(created),
      newlyUnlockedAchievements,
    };
  }

  async updatePortfolioItem(
    userId: string,
    id: number,
    dto: UpdatePortfolioItemDto,
  ): Promise<{
    item: PortfolioItemDto;
    newlyUnlockedAchievements: UnlockedAchievementEventDto[];
  }> {
    const existing = await prisma.weeklyPortfolioItem.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new NotFoundException('조합 항목을 찾을 수 없습니다.');
    }

    const updated = await prisma.weeklyPortfolioItem.update({
      where: { id },
      data: {
        ...(dto.isPurchased !== undefined
          ? { isPurchased: dto.isPurchased }
          : {}),
        ...(dto.memo !== undefined ? { memo: dto.memo.trim() || null } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });

    const newlyUnlockedAchievements: UnlockedAchievementEventDto[] = [];
    if (dto.isPurchased === true && !existing.isPurchased) {
      const buyUnlock = await this.achievementService.incrementProgress(
        userId,
        'PURCHASE_PLANNER',
        1,
      );
      if (buyUnlock) newlyUnlockedAchievements.push(buyUnlock);
    }

    return {
      item: this.toItemDto(updated),
      newlyUnlockedAchievements,
    };
  }

  async reorderPortfolioItems(
    userId: string,
    entries: Array<{ id: number; isPurchased: boolean; sortOrder: number }>,
  ): Promise<{
    updatedCount: number;
    newlyUnlockedAchievements: UnlockedAchievementEventDto[];
  }> {
    const ids = entries.map((e) => e.id);
    const existingRows = await prisma.weeklyPortfolioItem.findMany({
      where: { userId, id: { in: ids } },
      select: { id: true, isPurchased: true },
    });

    const existingMap = new Map(existingRows.map((r) => [r.id, r]));
    const validEntries = entries.filter((e) => existingMap.has(e.id));

    if (validEntries.length === 0) {
      return { updatedCount: 0, newlyUnlockedAchievements: [] };
    }

    let newlyPurchasedDelta = 0;
    for (const entry of validEntries) {
      const prev = existingMap.get(entry.id);
      if (prev && !prev.isPurchased && entry.isPurchased) {
        newlyPurchasedDelta += 1;
      }
    }

    await prisma.$transaction(
      validEntries.map((entry) =>
        prisma.weeklyPortfolioItem.update({
          where: { id: entry.id },
          data: {
            isPurchased: entry.isPurchased,
            sortOrder: entry.sortOrder,
          },
        }),
      ),
    );

    const newlyUnlockedAchievements: UnlockedAchievementEventDto[] = [];
    if (newlyPurchasedDelta > 0) {
      const buyUnlock = await this.achievementService.incrementProgress(
        userId,
        'PURCHASE_PLANNER',
        newlyPurchasedDelta,
      );
      if (buyUnlock) newlyUnlockedAchievements.push(buyUnlock);
    }

    return {
      updatedCount: validEntries.length,
      newlyUnlockedAchievements,
    };
  }

  async deletePortfolioItem(
    userId: string,
    id: number,
  ): Promise<{ deletedId: number }> {
    const existing = await prisma.weeklyPortfolioItem.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new NotFoundException('조합 항목을 찾을 수 없습니다.');
    }

    await prisma.weeklyPortfolioItem.delete({ where: { id } });
    return { deletedId: id };
  }

  async updateWeeklyBudget(
    userId: string,
    weeklyBudget: number | null,
  ): Promise<{ weeklyBudget: number | null }> {
    await prisma.user.update({
      where: { id: userId },
      data: { weeklyBudget },
    });
    return { weeklyBudget };
  }

  async getMyReport(
    userId: string,
    range: 'all' | '10w' | '3m' = 'all',
  ): Promise<MyReportResponseDto> {
    const latestDrawnEpisode = await this.getLatestDrawnEpisode();
    const isDrawPendingWindow = isSaturdayDrawPendingWindow();
    const newlyUnlockedAchievements = await this.lazyScorePastItems(
      userId,
      latestDrawnEpisode,
    );

    const minEpisode =
      range === '10w'
        ? Math.max(1, latestDrawnEpisode - 9)
        : range === '3m'
          ? Math.max(1, latestDrawnEpisode - 12)
          : 1;

    const [user, items] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { weeklyBudget: true },
      }),
      prisma.weeklyPortfolioItem.findMany({
        where: {
          userId,
          targetEpisode: { gte: minEpisode, lte: latestDrawnEpisode },
        },
        orderBy: [{ targetEpisode: 'desc' }, { createdAt: 'desc' }],
      }),
    ]);

    const episodeIds = Array.from(new Set(items.map((i) => i.targetEpisode)));
    const winningRows =
      episodeIds.length > 0
        ? await prisma.winningNumber.findMany({
            where: { episode: { in: episodeIds }, isDrawn: true },
          })
        : [];
    const winMap = new Map(winningRows.map((w) => [w.episode, w]));

    const grouped = new Map<number, typeof items>();
    for (const item of items) {
      const arr = grouped.get(item.targetEpisode) ?? [];
      arr.push(item);
      grouped.set(item.targetEpisode, arr);
    }

    let allTotalCost = 0;
    let allTotalPrize = 0;
    let purchasedGamesCount = 0;
    let purchasedTotalCost = 0;
    let purchasedTotalPrize = 0;
    let bestRank: number | null = null;
    let totalWins = 0;

    const strategyAcc = new Map<
      string,
      {
        label: string;
        totalGames: number;
        scoredGames: number;
        matchSum: number;
        winCount: number;
      }
    >();

    const episodes: MyReportEpisodeDto[] = [];

    for (const [ep, epItems] of grouped.entries()) {
      const win = winMap.get(ep);
      const winMain = win
        ? [
            win.lt1WnNo,
            win.lt2WnNo,
            win.lt3WnNo,
            win.lt4WnNo,
            win.lt5WnNo,
            win.lt6WnNo,
          ].sort((a, b) => a - b)
        : [];

      let epWinCount = 0;
      let epTotalPrize = 0;
      let epPurchased = 0;

      const enrichedItems = epItems.map((row) => {
        const dto = this.toItemDto(row);
        const nearMissNumbers =
          winMain.length === 6
            ? computeNearMissNumbers(dto.numbers, winMain)
            : [];

        allTotalCost += GAME_UNIT_COST;
        if (dto.isPurchased) {
          epPurchased += 1;
          purchasedGamesCount += 1;
          purchasedTotalCost += GAME_UNIT_COST;
        }

        if (dto.matchedRank !== null) {
          epWinCount += 1;
          totalWins += 1;
          const prize = dto.prizeAmount ?? 0;
          epTotalPrize += prize;
          allTotalPrize += prize;
          if (dto.isPurchased) {
            purchasedTotalPrize += prize;
          }
          if (bestRank === null || dto.matchedRank < bestRank) {
            bestRank = dto.matchedRank;
          }
        }

        const stratKey = dto.algorithmKey || dto.source || 'MANUAL';
        const stratLabel =
          dto.algorithmKey || SOURCE_LABELS[dto.source] || dto.source;
        const curr = strategyAcc.get(stratKey) ?? {
          label: stratLabel,
          totalGames: 0,
          scoredGames: 0,
          matchSum: 0,
          winCount: 0,
        };
        curr.totalGames += 1;
        if (dto.scoredAt) {
          curr.scoredGames += 1;
          curr.matchSum += dto.matchedCount ?? 0;
          if (dto.matchedRank !== null) curr.winCount += 1;
        }
        strategyAcc.set(stratKey, curr);

        return {
          ...dto,
          nearMissNumbers,
        };
      });

      const anyUnscored = enrichedItems.some((i) => !i.scoredAt);
      episodes.push({
        episode: ep,
        drawDate: win?.drawDate ?? null,
        status: anyUnscored || !win ? 'PENDING' : 'SCORED',
        winningNumbers: winMain,
        bonus: win?.ltBnsWnNo ?? null,
        totalGames: epItems.length,
        purchasedGames: epPurchased,
        winCount: epWinCount,
        totalCost: epItems.length * GAME_UNIT_COST,
        purchasedCost: epPurchased * GAME_UNIT_COST,
        totalPrize: epTotalPrize,
        items: enrichedItems,
      });
    }

    const allRoiPercent =
      allTotalCost > 0
        ? Number(
            (((allTotalPrize - allTotalCost) / allTotalCost) * 100).toFixed(1),
          )
        : 0;
    const purchasedRoiPercent =
      purchasedTotalCost > 0
        ? Number(
            (
              ((purchasedTotalPrize - purchasedTotalCost) /
                purchasedTotalCost) *
              100
            ).toFixed(1),
          )
        : 0;

    const strategyHistory = Array.from(strategyAcc.entries())
      .map(([key, v]) => ({
        key,
        label: v.label,
        totalGames: v.totalGames,
        scoredGames: v.scoredGames,
        avgMatchCount:
          v.scoredGames > 0
            ? Number((v.matchSum / v.scoredGames).toFixed(2))
            : 0,
        winCount: v.winCount,
      }))
      .sort((a, b) => b.totalGames - a.totalGames);

    return {
      range,
      latestDrawnEpisode,
      isDrawPendingWindow,
      weeklyBudget: user?.weeklyBudget ?? null,
      optInLedger: {
        allGamesCount: items.length,
        allTotalCost,
        allTotalPrize,
        allRoiPercent,
        purchasedGamesCount,
        purchasedTotalCost,
        purchasedTotalPrize,
        purchasedRoiPercent,
        bestRank,
        totalWins,
      },
      strategyHistory,
      episodes,
      newlyUnlockedAchievements,
    };
  }
}
