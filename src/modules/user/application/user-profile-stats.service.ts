import { Injectable, Logger } from '@nestjs/common';
import { prisma } from '../../../libs/prisma';
import { computeMatchResult } from './archive.service';

export interface ProfileVisibilitySettings {
  showPredictionStats: boolean;
  showFavoriteNumbers: boolean;
  showCommunityStats: boolean;
  showJoinedAt: boolean;
}

export const DEFAULT_PROFILE_VISIBILITY: ProfileVisibilitySettings = {
  showPredictionStats: true,
  showFavoriteNumbers: true,
  showCommunityStats: true,
  showJoinedAt: true,
};

export function normalizeProfileVisibility(
  raw: unknown,
): ProfileVisibilitySettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_PROFILE_VISIBILITY };
  }
  const obj = raw as Record<string, unknown>;
  return {
    showPredictionStats:
      typeof obj.showPredictionStats === 'boolean'
        ? obj.showPredictionStats
        : true,
    showFavoriteNumbers:
      typeof obj.showFavoriteNumbers === 'boolean'
        ? obj.showFavoriteNumbers
        : true,
    showCommunityStats:
      typeof obj.showCommunityStats === 'boolean'
        ? obj.showCommunityStats
        : true,
    showJoinedAt:
      typeof obj.showJoinedAt === 'boolean' ? obj.showJoinedAt : true,
  };
}

export interface RankCounts {
  rank1: number;
  rank2: number;
  rank3: number;
  rank4: number;
  rank5: number;
}

export interface FavoriteNumberItem {
  number: number;
  count: number;
}

export interface ProfileStatsBucket {
  totalCount: number;
  drawnCount: number;
  pendingCount: number;
  totalWins: number;
  winRate: number | null;
  bestRank: number | null;
  ranks: RankCounts;
  favoriteNumbers: FavoriteNumberItem[];
}

export interface UserProfileStatsData {
  buckets: {
    all: ProfileStatsBucket;
    prediction: ProfileStatsBucket;
    personalAnalysis: ProfileStatsBucket;
  };
  community: {
    postCount: number;
    receivedLikes: number;
    archiveFolderCount: number;
  };
}

interface WinningNumberRow {
  isDrawn: boolean;
  lt1WnNo: number;
  lt2WnNo: number;
  lt3WnNo: number;
  lt4WnNo: number;
  lt5WnNo: number;
  lt6WnNo: number;
  ltBnsWnNo: number;
}

interface BucketAccumulator {
  totalCount: number;
  drawnCount: number;
  pendingCount: number;
  ranks: RankCounts;
  freq: Int32Array;
}

function createAccumulator(): BucketAccumulator {
  return {
    totalCount: 0,
    drawnCount: 0,
    pendingCount: 0,
    ranks: { rank1: 0, rank2: 0, rank3: 0, rank4: 0, rank5: 0 },
    freq: new Int32Array(46),
  };
}

export function parsePredictionNumbers(raw: string): number[] {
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

function recordEntry(
  acc: BucketAccumulator,
  numbers: number[],
  winningNumber: WinningNumberRow | null | undefined,
): void {
  acc.totalCount += 1;

  for (const num of numbers.slice(0, 6)) {
    if (Number.isInteger(num) && num >= 1 && num <= 45) {
      acc.freq[num] += 1;
    }
  }

  const match = computeMatchResult(numbers, winningNumber);
  if (!match) {
    acc.pendingCount += 1;
    return;
  }

  acc.drawnCount += 1;
  if (match.rank === 1) acc.ranks.rank1 += 1;
  else if (match.rank === 2) acc.ranks.rank2 += 1;
  else if (match.rank === 3) acc.ranks.rank3 += 1;
  else if (match.rank === 4) acc.ranks.rank4 += 1;
  else if (match.rank === 5) acc.ranks.rank5 += 1;
}

function finalizeBucket(acc: BucketAccumulator): ProfileStatsBucket {
  const { rank1, rank2, rank3, rank4, rank5 } = acc.ranks;
  const totalWins = rank1 + rank2 + rank3 + rank4 + rank5;

  let bestRank: number | null = null;
  if (rank1 > 0) bestRank = 1;
  else if (rank2 > 0) bestRank = 2;
  else if (rank3 > 0) bestRank = 3;
  else if (rank4 > 0) bestRank = 4;
  else if (rank5 > 0) bestRank = 5;

  const winRate =
    acc.drawnCount > 0
      ? Math.round((totalWins / acc.drawnCount) * 1000) / 10
      : null;

  const favoriteNumbers: FavoriteNumberItem[] = [];
  for (let n = 1; n <= 45; n += 1) {
    if (acc.freq[n] > 0) {
      favoriteNumbers.push({ number: n, count: acc.freq[n] });
    }
  }
  favoriteNumbers.sort((a, b) => b.count - a.count || a.number - b.number);

  return {
    totalCount: acc.totalCount,
    drawnCount: acc.drawnCount,
    pendingCount: acc.pendingCount,
    totalWins,
    winRate,
    bestRank,
    ranks: { ...acc.ranks },
    favoriteNumbers: favoriteNumbers.slice(0, 6),
  };
}

function mergeAccumulators(
  a: BucketAccumulator,
  b: BucketAccumulator,
): BucketAccumulator {
  const merged = createAccumulator();
  merged.totalCount = a.totalCount + b.totalCount;
  merged.drawnCount = a.drawnCount + b.drawnCount;
  merged.pendingCount = a.pendingCount + b.pendingCount;
  merged.ranks = {
    rank1: a.ranks.rank1 + b.ranks.rank1,
    rank2: a.ranks.rank2 + b.ranks.rank2,
    rank3: a.ranks.rank3 + b.ranks.rank3,
    rank4: a.ranks.rank4 + b.ranks.rank4,
    rank5: a.ranks.rank5 + b.ranks.rank5,
  };
  for (let n = 1; n <= 45; n += 1) {
    merged.freq[n] = a.freq[n] + b.freq[n];
  }
  return merged;
}

const WINNING_NUMBER_SELECT = {
  isDrawn: true,
  lt1WnNo: true,
  lt2WnNo: true,
  lt3WnNo: true,
  lt4WnNo: true,
  lt5WnNo: true,
  lt6WnNo: true,
  ltBnsWnNo: true,
} as const;

@Injectable()
export class UserProfileStatsService {
  private readonly logger = new Logger(UserProfileStatsService.name);
  private static readonly SLOW_QUERY_THRESHOLD_MS = 500;

  async getProfileStats(userId: string): Promise<UserProfileStatsData> {
    const startedAt = Date.now();

    const [
      predictionsRes,
      personalPredictionsRes,
      postCountRes,
      receivedLikesRes,
      archiveFolderCountRes,
    ] = await Promise.allSettled([
      prisma.prediction.findMany({
        where: { userId },
        select: {
          numbers: true,
          winningNumber: { select: WINNING_NUMBER_SELECT },
        },
      }),
      prisma.personalPrediction.findMany({
        where: { userId },
        select: {
          pp1WnNo: true,
          pp2WnNo: true,
          pp3WnNo: true,
          pp4WnNo: true,
          pp5WnNo: true,
          pp6WnNo: true,
          winningNumber: { select: WINNING_NUMBER_SELECT },
        },
      }),
      prisma.post.count({
        where: { userId, isDeleted: false },
      }),
      prisma.postLike.count({
        where: { post: { userId, isDeleted: false } },
      }),
      prisma.archiveFolder.count({
        where: { userId },
      }),
    ]);

    const predictionAcc = createAccumulator();
    if (predictionsRes.status === 'fulfilled') {
      for (const row of predictionsRes.value) {
        const numbers = parsePredictionNumbers(row.numbers);
        recordEntry(predictionAcc, numbers, row.winningNumber);
      }
    } else {
      this.logger.warn(
        `Failed to load prediction stats for user ${userId}: ${predictionsRes.reason}`,
      );
    }

    const personalAcc = createAccumulator();
    if (personalPredictionsRes.status === 'fulfilled') {
      for (const row of personalPredictionsRes.value) {
        const numbers = [
          row.pp1WnNo,
          row.pp2WnNo,
          row.pp3WnNo,
          row.pp4WnNo,
          row.pp5WnNo,
          row.pp6WnNo,
        ];
        recordEntry(personalAcc, numbers, row.winningNumber);
      }
    } else {
      this.logger.warn(
        `Failed to load personal prediction stats for user ${userId}: ${personalPredictionsRes.reason}`,
      );
    }

    const allAcc = mergeAccumulators(predictionAcc, personalAcc);

    const postCount =
      postCountRes.status === 'fulfilled' ? postCountRes.value : 0;
    const receivedLikes =
      receivedLikesRes.status === 'fulfilled' ? receivedLikesRes.value : 0;
    const archiveFolderCount =
      archiveFolderCountRes.status === 'fulfilled'
        ? archiveFolderCountRes.value
        : 0;

    if (postCountRes.status === 'rejected') {
      this.logger.warn(
        `Failed to load post count for user ${userId}: ${postCountRes.reason}`,
      );
    }
    if (receivedLikesRes.status === 'rejected') {
      this.logger.warn(
        `Failed to load received likes for user ${userId}: ${receivedLikesRes.reason}`,
      );
    }
    if (archiveFolderCountRes.status === 'rejected') {
      this.logger.warn(
        `Failed to load archive folder count for user ${userId}: ${archiveFolderCountRes.reason}`,
      );
    }

    const elapsedMs = Date.now() - startedAt;
    if (elapsedMs > UserProfileStatsService.SLOW_QUERY_THRESHOLD_MS) {
      this.logger.warn(
        `Slow profile-stats query for user ${userId}: ${elapsedMs}ms (predictions=${predictionAcc.totalCount}, personal=${personalAcc.totalCount})`,
      );
    }

    return {
      buckets: {
        all: finalizeBucket(allAcc),
        prediction: finalizeBucket(predictionAcc),
        personalAnalysis: finalizeBucket(personalAcc),
      },
      community: {
        postCount,
        receivedLikes,
        archiveFolderCount,
      },
    };
  }
}
