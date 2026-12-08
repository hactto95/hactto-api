import {
  UserProfileStatsService,
  normalizeProfileVisibility,
  DEFAULT_PROFILE_VISIBILITY,
} from './user-profile-stats.service';
import { prisma } from '../../../libs/prisma';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    prediction: { findMany: jest.fn() },
    personalPrediction: { findMany: jest.fn() },
    post: { count: jest.fn() },
    postLike: { count: jest.fn() },
    archiveFolder: { count: jest.fn() },
  },
}));

const mockPrisma = prisma as unknown as {
  prediction: { findMany: jest.Mock };
  personalPrediction: { findMany: jest.Mock };
  post: { count: jest.Mock };
  postLike: { count: jest.Mock };
  archiveFolder: { count: jest.Mock };
};

describe('UserProfileStatsService', () => {
  let service: UserProfileStatsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new UserProfileStatsService();
  });

  it('returns empty buckets with null winRate and bestRank for a new user', async () => {
    mockPrisma.prediction.findMany.mockResolvedValue([]);
    mockPrisma.personalPrediction.findMany.mockResolvedValue([]);
    mockPrisma.post.count.mockResolvedValue(0);
    mockPrisma.postLike.count.mockResolvedValue(0);
    mockPrisma.archiveFolder.count.mockResolvedValue(0);

    const result = await service.getProfileStats('user1234');

    expect(result.buckets.all).toEqual({
      totalCount: 0,
      drawnCount: 0,
      pendingCount: 0,
      totalWins: 0,
      winRate: null,
      bestRank: null,
      ranks: { rank1: 0, rank2: 0, rank3: 0, rank4: 0, rank5: 0 },
      favoriteNumbers: [],
    });
    expect(result.community).toEqual({
      postCount: 0,
      receivedLikes: 0,
      archiveFolderCount: 0,
    });
  });

  it('aggregates ranks, winRate, bestRank, and favoriteNumbers across prediction and personalAnalysis buckets', async () => {
    const drawnWin = {
      isDrawn: true,
      lt1WnNo: 1,
      lt2WnNo: 2,
      lt3WnNo: 3,
      lt4WnNo: 4,
      lt5WnNo: 5,
      lt6WnNo: 6,
      ltBnsWnNo: 7,
    };
    const pendingWin = {
      isDrawn: false,
      lt1WnNo: 0,
      lt2WnNo: 0,
      lt3WnNo: 0,
      lt4WnNo: 0,
      lt5WnNo: 0,
      lt6WnNo: 0,
      ltBnsWnNo: 0,
    };

    mockPrisma.prediction.findMany.mockResolvedValue([
      // 3rd rank (5 matches without bonus)
      { numbers: '[1,2,3,4,5,10]', winningNumber: drawnWin },
      // miss (1 match)
      { numbers: '[1,11,12,13,14,15]', winningNumber: drawnWin },
      // pending
      { numbers: '[1,2,20,21,22,23]', winningNumber: pendingWin },
    ]);

    mockPrisma.personalPrediction.findMany.mockResolvedValue([
      // 5th rank (3 matches)
      {
        pp1WnNo: 1,
        pp2WnNo: 2,
        pp3WnNo: 3,
        pp4WnNo: 30,
        pp5WnNo: 31,
        pp6WnNo: 32,
        winningNumber: drawnWin,
      },
    ]);

    mockPrisma.post.count.mockResolvedValue(4);
    mockPrisma.postLike.count.mockResolvedValue(19);
    mockPrisma.archiveFolder.count.mockResolvedValue(3);

    const result = await service.getProfileStats('user1234');

    // prediction bucket: 3 total, 2 drawn, 1 pending, 1 win (rank3), winRate 50.0%
    expect(result.buckets.prediction.totalCount).toBe(3);
    expect(result.buckets.prediction.drawnCount).toBe(2);
    expect(result.buckets.prediction.pendingCount).toBe(1);
    expect(result.buckets.prediction.totalWins).toBe(1);
    expect(result.buckets.prediction.winRate).toBe(50);
    expect(result.buckets.prediction.bestRank).toBe(3);
    expect(result.buckets.prediction.ranks).toEqual({
      rank1: 0,
      rank2: 0,
      rank3: 1,
      rank4: 0,
      rank5: 0,
    });

    // personalAnalysis bucket: 1 total, 1 drawn, 1 win (rank5), winRate 100%
    expect(result.buckets.personalAnalysis.totalCount).toBe(1);
    expect(result.buckets.personalAnalysis.bestRank).toBe(5);
    expect(result.buckets.personalAnalysis.winRate).toBe(100);

    // all bucket merged in memory: 4 total, 3 drawn, 1 pending, 2 wins -> 66.7%
    expect(result.buckets.all.totalCount).toBe(4);
    expect(result.buckets.all.drawnCount).toBe(3);
    expect(result.buckets.all.pendingCount).toBe(1);
    expect(result.buckets.all.totalWins).toBe(2);
    expect(result.buckets.all.winRate).toBe(66.7);
    expect(result.buckets.all.bestRank).toBe(3);
    // Favorite number #1 appears 4 times, #2 appears 3 times, #3 appears 2 times
    expect(result.buckets.all.favoriteNumbers.slice(0, 3)).toEqual([
      { number: 1, count: 4 },
      { number: 2, count: 3 },
      { number: 3, count: 2 },
    ]);
    expect(result.buckets.all.favoriteNumbers).toHaveLength(6);

    expect(result.community).toEqual({
      postCount: 4,
      receivedLikes: 19,
      archiveFolderCount: 3,
    });
  });

  it('gracefully degrades community stats when community queries fail', async () => {
    mockPrisma.prediction.findMany.mockResolvedValue([
      {
        numbers: '[1,2,3,4,5,6]',
        winningNumber: {
          isDrawn: true,
          lt1WnNo: 1,
          lt2WnNo: 2,
          lt3WnNo: 3,
          lt4WnNo: 4,
          lt5WnNo: 5,
          lt6WnNo: 6,
          ltBnsWnNo: 7,
        },
      },
    ]);
    mockPrisma.personalPrediction.findMany.mockResolvedValue([]);
    mockPrisma.post.count.mockRejectedValue(new Error('DB timeout'));
    mockPrisma.postLike.count.mockRejectedValue(new Error('DB timeout'));
    mockPrisma.archiveFolder.count.mockResolvedValue(2);

    const result = await service.getProfileStats('user1234');

    expect(result.buckets.all.bestRank).toBe(1);
    expect(result.buckets.all.ranks.rank1).toBe(1);
    expect(result.community).toEqual({
      postCount: 0,
      receivedLikes: 0,
      archiveFolderCount: 2,
    });
  });

  it('normalizes profile visibility settings with safe defaults', () => {
    expect(normalizeProfileVisibility(null)).toEqual(
      DEFAULT_PROFILE_VISIBILITY,
    );
    expect(
      normalizeProfileVisibility({
        showPredictionStats: false,
        showFavoriteNumbers: 'invalid',
        showJoinedAt: false,
      }),
    ).toEqual({
      showPredictionStats: false,
      showFavoriteNumbers: true,
      showCommunityStats: true,
      showJoinedAt: false,
    });
  });
});
