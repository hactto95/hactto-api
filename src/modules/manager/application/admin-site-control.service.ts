import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma } from '../../../libs/prisma';
import { RedisService } from '../../../helpers/redis/application/redis.service';

export interface MaintenanceConfig {
  enabled: boolean;
  message: string;
  endsAt: string | null;
}

export interface RateLimitOverride {
  pathPrefix: string;
  windowSec: number;
  maxRequests: number;
}

export interface RateLimitConfig {
  enabled: boolean;
  windowSec: number;
  maxRequests: number;
  adminMaxRequests: number;
  routeOverrides: RateLimitOverride[];
}

export interface BlockedIpEntry {
  id: number;
  ip: string;
  reason: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface SiteControlSnapshot {
  maintenance: MaintenanceConfig;
  rateLimit: RateLimitConfig;
  blockedIps: Map<string, BlockedIpEntry>;
  loadedAt: number;
}

const DEFAULT_MAINTENANCE: MaintenanceConfig = {
  enabled: false,
  message: '시스템 점검 중입니다. 잠시 후 다시 이용해 주세요.',
  endsAt: null,
};

const DEFAULT_RATE_LIMIT: RateLimitConfig = {
  enabled: false,
  windowSec: 60,
  maxRequests: 120,
  adminMaxRequests: 240,
  routeOverrides: [],
};

@Injectable()
export class AdminSiteControlService {
  private static readonly CACHE_TTL_MS = 5_000;
  private static readonly REDIS_SNAPSHOT_KEY = 'hactto:site-control:snapshot';
  private static readonly SETTING_MAINTENANCE = 'maintenance';
  private static readonly SETTING_RATE_LIMIT = 'rate_limit';

  private lastKnownGood: SiteControlSnapshot = {
    maintenance: { ...DEFAULT_MAINTENANCE },
    rateLimit: { ...DEFAULT_RATE_LIMIT },
    blockedIps: new Map<string, BlockedIpEntry>(),
    loadedAt: 0,
  };

  constructor(private readonly redisService: RedisService) {}

  /**
   * 5s local TTL -> Redis snapshot -> MariaDB source of truth.
   * On any transient error, safely falls back to Last-Known-Good in-memory snapshot.
   */
  async getSnapshot(forceRefresh = false): Promise<SiteControlSnapshot> {
    const now = Date.now();
    if (
      !forceRefresh &&
      this.lastKnownGood.loadedAt > 0 &&
      now - this.lastKnownGood.loadedAt < AdminSiteControlService.CACHE_TTL_MS
    ) {
      return this.lastKnownGood;
    }

    if (!forceRefresh) {
      try {
        const cachedRaw = await this.redisService.get(
          AdminSiteControlService.REDIS_SNAPSHOT_KEY,
        );
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw) as {
            maintenance: MaintenanceConfig;
            rateLimit: RateLimitConfig;
            blockedIps: BlockedIpEntry[];
          };
          const ipMap = new Map<string, BlockedIpEntry>();
          for (const entry of parsed.blockedIps || []) {
            ipMap.set(entry.ip, entry);
          }
          this.lastKnownGood = {
            maintenance: { ...DEFAULT_MAINTENANCE, ...parsed.maintenance },
            rateLimit: { ...DEFAULT_RATE_LIMIT, ...parsed.rateLimit },
            blockedIps: ipMap,
            loadedAt: now,
          };
          return this.lastKnownGood;
        }
      } catch {
        // Ignore Redis read failure; fall through or use LKG
      }
    }

    try {
      const [settings, blockedRows] = await Promise.all([
        prisma.adminSiteSetting.findMany({
          where: {
            key: {
              in: [
                AdminSiteControlService.SETTING_MAINTENANCE,
                AdminSiteControlService.SETTING_RATE_LIMIT,
              ],
            },
          },
        }),
        prisma.blockedIp.findMany({
          where: {
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      const maintenanceRow = settings.find(
        (s) => s.key === AdminSiteControlService.SETTING_MAINTENANCE,
      );
      const rateLimitRow = settings.find(
        (s) => s.key === AdminSiteControlService.SETTING_RATE_LIMIT,
      );

      const maintenance: MaintenanceConfig = {
        ...DEFAULT_MAINTENANCE,
        ...((maintenanceRow?.value as Partial<MaintenanceConfig>) || {}),
      };
      const rateLimit: RateLimitConfig = {
        ...DEFAULT_RATE_LIMIT,
        ...((rateLimitRow?.value as Partial<RateLimitConfig>) || {}),
      };

      const blockedList: BlockedIpEntry[] = blockedRows.map((row) => ({
        id: row.id,
        ip: row.ip,
        reason: row.reason,
        expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      }));

      const ipMap = new Map<string, BlockedIpEntry>();
      for (const item of blockedList) {
        ipMap.set(item.ip, item);
      }

      this.lastKnownGood = {
        maintenance,
        rateLimit,
        blockedIps: ipMap,
        loadedAt: now,
      };

      try {
        await this.redisService.set(
          AdminSiteControlService.REDIS_SNAPSHOT_KEY,
          JSON.stringify({ maintenance, rateLimit, blockedIps: blockedList }),
          15,
        );
      } catch {
        // Ignore Redis write error; local LKG cache is already updated
      }
    } catch {
      // Fail-Safe: keep Last-Known-Good snapshot on DB/table errors
      this.lastKnownGood.loadedAt = now;
    }

    return this.lastKnownGood;
  }

  private async invalidateCache(): Promise<void> {
    this.lastKnownGood.loadedAt = 0;
    try {
      await this.redisService.del(AdminSiteControlService.REDIS_SNAPSHOT_KEY);
    } catch {
      // Ignore
    }
    await this.getSnapshot(true);
  }

  async getMaintenance(): Promise<MaintenanceConfig> {
    const snap = await this.getSnapshot();
    return snap.maintenance;
  }

  async updateMaintenance(
    input: Partial<MaintenanceConfig>,
  ): Promise<MaintenanceConfig> {
    const current = await this.getMaintenance();
    const next: MaintenanceConfig = {
      enabled:
        typeof input.enabled === 'boolean' ? input.enabled : current.enabled,
      message:
        typeof input.message === 'string' && input.message.trim()
          ? input.message.trim()
          : current.message,
      endsAt:
        input.endsAt === null
          ? null
          : typeof input.endsAt === 'string' && input.endsAt.trim()
            ? input.endsAt.trim()
            : current.endsAt,
    };

    await prisma.adminSiteSetting.upsert({
      where: { key: AdminSiteControlService.SETTING_MAINTENANCE },
      update: { value: next as unknown as object },
      create: {
        key: AdminSiteControlService.SETTING_MAINTENANCE,
        value: next as unknown as object,
      },
    });

    await this.invalidateCache();
    return next;
  }

  async getRateLimit(): Promise<RateLimitConfig> {
    const snap = await this.getSnapshot();
    return snap.rateLimit;
  }

  async updateRateLimit(
    input: Partial<RateLimitConfig>,
  ): Promise<RateLimitConfig> {
    const current = await this.getRateLimit();
    const windowSec = Math.max(
      5,
      Math.min(3600, Number(input.windowSec ?? current.windowSec) || 60),
    );
    const maxRequests = Math.max(
      10,
      Math.min(100000, Number(input.maxRequests ?? current.maxRequests) || 120),
    );
    const adminMaxRequests = Math.max(
      30,
      Math.min(
        100000,
        Number(input.adminMaxRequests ?? current.adminMaxRequests) || 240,
      ),
    );

    const routeOverrides = Array.isArray(input.routeOverrides)
      ? input.routeOverrides
          .filter(
            (r) => r && typeof r.pathPrefix === 'string' && r.pathPrefix.trim(),
          )
          .map((r) => ({
            pathPrefix: r.pathPrefix.trim(),
            windowSec: Math.max(5, Math.min(3600, Number(r.windowSec) || 60)),
            maxRequests: Math.max(
              5,
              Math.min(100000, Number(r.maxRequests) || 60),
            ),
          }))
      : current.routeOverrides;

    const next: RateLimitConfig = {
      enabled:
        typeof input.enabled === 'boolean' ? input.enabled : current.enabled,
      windowSec,
      maxRequests,
      adminMaxRequests,
      routeOverrides,
    };

    await prisma.adminSiteSetting.upsert({
      where: { key: AdminSiteControlService.SETTING_RATE_LIMIT },
      update: { value: next as unknown as object },
      create: {
        key: AdminSiteControlService.SETTING_RATE_LIMIT,
        value: next as unknown as object,
      },
    });

    await this.invalidateCache();
    return next;
  }

  async listBlockedIps(): Promise<BlockedIpEntry[]> {
    const rows = await prisma.blockedIp.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({
      id: r.id,
      ip: r.ip,
      reason: r.reason,
      expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async blockIp(input: {
    ip: string;
    reason?: string;
    durationHours?: number | null;
  }): Promise<BlockedIpEntry> {
    const normalizedIp = input.ip.trim().replace(/^::ffff:/, '');
    if (!normalizedIp || normalizedIp.length > 64) {
      throw new BadRequestException('올바른 IP 주소를 입력해 주세요.');
    }

    const expiresAt =
      input.durationHours && input.durationHours > 0
        ? new Date(Date.now() + input.durationHours * 3600 * 1000)
        : null;

    const saved = await prisma.blockedIp.upsert({
      where: { ip: normalizedIp },
      update: {
        reason: input.reason?.trim() || null,
        expiresAt,
      },
      create: {
        ip: normalizedIp,
        reason: input.reason?.trim() || null,
        expiresAt,
      },
    });

    await this.invalidateCache();
    return {
      id: saved.id,
      ip: saved.ip,
      reason: saved.reason,
      expiresAt: saved.expiresAt ? saved.expiresAt.toISOString() : null,
      createdAt: saved.createdAt.toISOString(),
    };
  }

  async unblockIp(id: number): Promise<void> {
    const existing = await prisma.blockedIp.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('차단 IP 항목을 찾을 수 없습니다.');
    }
    await prisma.blockedIp.delete({ where: { id } });
    await this.invalidateCache();
  }

  async checkRateLimit(
    ip: string,
    path: string,
    isAdminPath: boolean,
  ): Promise<{
    allowed: boolean;
    limit: number;
    remaining: number;
    resetSec: number;
  }> {
    const snap = await this.getSnapshot();
    const cfg = snap.rateLimit;

    if (!cfg.enabled) {
      return {
        allowed: true,
        limit: cfg.maxRequests,
        remaining: cfg.maxRequests,
        resetSec: cfg.windowSec,
      };
    }

    let windowSec = cfg.windowSec;
    let limit = isAdminPath ? cfg.adminMaxRequests : cfg.maxRequests;
    let scopeKey = isAdminPath ? 'admin' : 'global';

    if (!isAdminPath && cfg.routeOverrides.length > 0) {
      const matched = cfg.routeOverrides.find((r) =>
        path.includes(r.pathPrefix),
      );
      if (matched) {
        windowSec = matched.windowSec;
        limit = matched.maxRequests;
        scopeKey = matched.pathPrefix;
      }
    }

    try {
      const client = this.redisService.getClient();
      const bucket = Math.floor(Date.now() / (windowSec * 1000));
      const key = `hactto:rl:${scopeKey}:${ip}:${bucket}`;
      const count = await client.incr(key);
      if (count === 1) {
        await client.expire(key, windowSec + 1);
      }
      const remaining = Math.max(0, limit - count);
      return {
        allowed: count <= limit,
        limit,
        remaining,
        resetSec: windowSec,
      };
    } catch {
      // Fail-open for rate-limit counter on transient Redis error
      return { allowed: true, limit, remaining: limit, resetSec: windowSec };
    }
  }
}
