import { Injectable, Logger, Optional } from '@nestjs/common';
import { prisma } from '../../../../libs/prisma';
import { RedisService } from '../../../../helpers/redis/application/redis.service';

export interface WinningShopRankingItem {
  shopName: string;
  shopAddress: string;
  region: string;
  firstPrizeCount: number;
  secondPrizeCount: number;
  totalCount: number;
  autoCount: number;
  manualCount: number;
  semiAutoCount: number;
  latestEpisode: number;
  shopLatitude: number | null;
  shopLongitude: number | null;
}

export interface WinningShopRankingQuery {
  region?: string;
  rank?: '1' | '2' | 'ALL';
  purchaseType?: '자동' | '수동' | '반자동' | 'ALL';
  q?: string;
  limit?: number;
}

export interface WinningShopRankingResponse {
  totalMatched: number;
  items: WinningShopRankingItem[];
  regionCounts: Record<string, number>;
}

const CACHE_KEY = 'hactto:shops:ranking:all';
const CACHE_TTL_SEC = 3600; // 1 hour

@Injectable()
export class WinningShopRankingService {
  private readonly logger = new Logger(WinningShopRankingService.name);

  constructor(@Optional() private readonly redisService?: RedisService) {}

  async invalidateCache(): Promise<void> {
    if (!this.redisService) return;
    try {
      await this.redisService.getClient().del(CACHE_KEY);
      this.logger.log('Invalidated winning shop ranking Redis cache.');
    } catch (err) {
      this.logger.warn(
        `Failed to invalidate winning shop ranking cache: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private async getAllAggregatedShops(): Promise<WinningShopRankingItem[]> {
    if (this.redisService) {
      try {
        const cached = await this.redisService.getClient().get(CACHE_KEY);
        if (cached) {
          return JSON.parse(cached) as WinningShopRankingItem[];
        }
      } catch {
        // Fallback to DB on Redis read failure
      }
    }

    const rows = await prisma.winningShop.findMany({
      select: {
        episode: true,
        rank: true,
        shopName: true,
        shopAddress: true,
        purchaseType: true,
        region: true,
        shopLatitude: true,
        shopLongitude: true,
      },
    });

    const map = new Map<string, WinningShopRankingItem>();

    for (const row of rows) {
      const normalizedName = (row.shopName || '').trim();
      const normalizedAddr = (row.shopAddress || '').trim();
      if (!normalizedName) continue;

      const key = `${row.region}::${normalizedName}::${normalizedAddr}`;
      let entry = map.get(key);

      if (!entry) {
        entry = {
          shopName: normalizedName,
          shopAddress: normalizedAddr,
          region: row.region || '기타',
          firstPrizeCount: 0,
          secondPrizeCount: 0,
          totalCount: 0,
          autoCount: 0,
          manualCount: 0,
          semiAutoCount: 0,
          latestEpisode: row.episode,
          shopLatitude: row.shopLatitude ?? null,
          shopLongitude: row.shopLongitude ?? null,
        };
        map.set(key, entry);
      }

      if (row.rank === 1) entry.firstPrizeCount += 1;
      else if (row.rank === 2) entry.secondPrizeCount += 1;
      entry.totalCount += 1;

      if (row.purchaseType === '자동') entry.autoCount += 1;
      else if (row.purchaseType === '수동') entry.manualCount += 1;
      else if (row.purchaseType === '반자동') entry.semiAutoCount += 1;

      if (row.episode > entry.latestEpisode) {
        entry.latestEpisode = row.episode;
        if (row.shopLatitude != null && row.shopLongitude != null) {
          entry.shopLatitude = row.shopLatitude;
          entry.shopLongitude = row.shopLongitude;
        }
      } else if (
        entry.shopLatitude == null &&
        row.shopLatitude != null &&
        row.shopLongitude != null
      ) {
        entry.shopLatitude = row.shopLatitude;
        entry.shopLongitude = row.shopLongitude;
      }
    }

    const aggregated = Array.from(map.values());

    if (this.redisService) {
      try {
        await this.redisService
          .getClient()
          .set(CACHE_KEY, JSON.stringify(aggregated), 'EX', CACHE_TTL_SEC);
      } catch {
        // Ignore Redis write failure
      }
    }

    return aggregated;
  }

  async getRanking(
    query: WinningShopRankingQuery = {},
  ): Promise<WinningShopRankingResponse> {
    const all = await this.getAllAggregatedShops();
    const rankFilter = query.rank || 'ALL';
    const typeFilter = query.purchaseType || 'ALL';
    const search = (query.q || '').trim().toLowerCase();
    const limit = Math.min(Math.max(query.limit ?? 30, 1), 100);

    // Filter by rank/purchaseType/search first to compute region counts across the map
    const baseFiltered = all.filter((shop) => {
      if (rankFilter === '1' && shop.firstPrizeCount === 0) return false;
      if (rankFilter === '2' && shop.secondPrizeCount === 0) return false;

      if (typeFilter === '자동' && shop.autoCount === 0) return false;
      if (typeFilter === '수동' && shop.manualCount === 0) return false;
      if (typeFilter === '반자동' && shop.semiAutoCount === 0) return false;

      if (
        search &&
        !shop.shopName.toLowerCase().includes(search) &&
        !shop.shopAddress.toLowerCase().includes(search)
      ) {
        return false;
      }

      return true;
    });

    const regionCounts: Record<string, number> = {};
    for (const shop of baseFiltered) {
      regionCounts[shop.region] = (regionCounts[shop.region] || 0) + 1;
    }

    const regionFiltered =
      query.region && query.region !== 'ALL'
        ? baseFiltered.filter((s) => s.region === query.region)
        : baseFiltered;

    regionFiltered.sort((a, b) => {
      if (rankFilter === '1') {
        if (b.firstPrizeCount !== a.firstPrizeCount) {
          return b.firstPrizeCount - a.firstPrizeCount;
        }
      } else if (rankFilter === '2') {
        if (b.secondPrizeCount !== a.secondPrizeCount) {
          return b.secondPrizeCount - a.secondPrizeCount;
        }
      } else {
        if (b.firstPrizeCount !== a.firstPrizeCount) {
          return b.firstPrizeCount - a.firstPrizeCount;
        }
        if (b.totalCount !== a.totalCount) {
          return b.totalCount - a.totalCount;
        }
      }
      return b.latestEpisode - a.latestEpisode;
    });

    return {
      totalMatched: regionFiltered.length,
      items: regionFiltered.slice(0, limit),
      regionCounts,
    };
  }
}
