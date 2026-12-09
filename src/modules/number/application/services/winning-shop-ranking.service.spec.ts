import { WinningShopRankingService } from './winning-shop-ranking.service';
import { prisma } from '../../../../libs/prisma';

jest.mock('../../../../libs/prisma', () => ({
  prisma: {
    winningShop: {
      findMany: jest.fn(),
    },
  },
}));

describe('WinningShopRankingService', () => {
  let service: WinningShopRankingService;
  let redisClientMock: { get: jest.Mock; set: jest.Mock; del: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();
    redisClientMock = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue('OK'),
      del: jest.fn().mockResolvedValue(1),
    };
    const redisServiceMock = {
      getClient: () => redisClientMock,
    } as never;

    service = new WinningShopRankingService(redisServiceMock);
  });

  it('aggregates, sorts by 1st prize count, filters by region/search, and caches in Redis', async () => {
    (prisma.winningShop.findMany as jest.Mock).mockResolvedValue([
      {
        episode: 1100,
        rank: 1,
        shopName: '부일카서비스',
        shopAddress: '부산 동구 자성로',
        purchaseType: '자동',
        region: '부산',
        shopLatitude: 35.13,
        shopLongitude: 129.06,
      },
      {
        episode: 1150,
        rank: 1,
        shopName: '부일카서비스',
        shopAddress: '부산 동구 자성로',
        purchaseType: '수동',
        region: '부산',
        shopLatitude: 35.13,
        shopLongitude: 129.06,
      },
      {
        episode: 1160,
        rank: 2,
        shopName: '스파',
        shopAddress: '서울 노원구 동일로',
        purchaseType: '자동',
        region: '서울',
        shopLatitude: 37.65,
        shopLongitude: 127.06,
      },
    ]);

    const res = await service.getRanking({ region: '부산', rank: '1' });

    expect(res.totalMatched).toBe(1);
    expect(res.items[0]).toMatchObject({
      shopName: '부일카서비스',
      firstPrizeCount: 2,
      secondPrizeCount: 0,
      autoCount: 1,
      manualCount: 1,
      latestEpisode: 1150,
    });
    expect(redisClientMock.set).toHaveBeenCalledTimes(1);
  });

  it('invalidates Redis cache on invalidateCache()', async () => {
    await service.invalidateCache();
    expect(redisClientMock.del).toHaveBeenCalledWith(
      'hactto:shops:ranking:all',
    );
  });
});
