import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../../helpers/redis/application/redis.service';

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
}

export type DailySummaryJobStatus = 'RUNNING' | 'COMPLETED' | 'FAILED';

export interface DailySummaryJobFailedRoom {
  roomId: string;
  roomTitle: string;
  roomSlug: string;
  error: string;
}

export interface DailySummaryJobState {
  jobId: string;
  summaryDate: string;
  roomId: string | null;
  round: number | null;
  status: DailySummaryJobStatus;
  totalRooms: number;
  completedRooms: number;
  processedRooms: number;
  skippedRooms: number;
  summaryIds: string[];
  failedRooms: DailySummaryJobFailedRoom[];
  error?: string;
  startedAt: string;
  updatedAt: string;
  finishedAt?: string;
}

@Injectable()
export class LoungeRedisService {
  private readonly logger = new Logger(LoungeRedisService.name);

  private static readonly ROOM_ONLINE_PREFIX = 'lounge:room:';
  private static readonly ROOM_ONLINE_SUFFIX = ':online';
  private static readonly RATE_LIMIT_PREFIX = 'lounge:rate:';
  private static readonly CRON_LOCK_PREFIX = 'lounge:cron:lock:';
  private static readonly AI_JOB_PREFIX = 'lounge:ai-job:';
  private static readonly AI_JOB_LATEST_KEY = 'lounge:ai-job:latest';
  private static readonly AI_JOB_LOCK_PREFIX = 'lounge:ai-job:lock:';
  private static readonly LLM_COOLDOWN_PREFIX = 'lounge:llm:cooldown:';
  private static readonly LLM_TIMEOUT_COUNT_PREFIX = 'lounge:llm:timeouts:';
  private static readonly ROOM_SUMMARY_LOCK_PREFIX = 'lounge:ai-room-lock:';
  private static readonly ROOM_SUMMARY_SKIPPED_PREFIX =
    'lounge:ai-room-skipped:';
  private static readonly BANNED_KEYWORDS_KEY = 'lounge:banned-keywords';
  private static readonly RATE_LIMIT_COOLDOWN_SEC = 10;

  constructor(private readonly redisService: RedisService) {}

  private roomOnlineKey(roomId: string): string {
    return `${LoungeRedisService.ROOM_ONLINE_PREFIX}${roomId}${LoungeRedisService.ROOM_ONLINE_SUFFIX}`;
  }

  async clearAllRoomOnlineCounts(): Promise<void> {
    try {
      const client = this.redisService.getClient();
      const pattern = `${LoungeRedisService.ROOM_ONLINE_PREFIX}*${LoungeRedisService.ROOM_ONLINE_SUFFIX}`;
      const keys = await client.keys(pattern);
      if (keys.length > 0) {
        await client.del(...keys);
        this.logger.log(
          `Cleared ${keys.length} stale lounge online presence key(s) on startup`,
        );
      }
    } catch (error) {
      this.logger.warn(
        `Redis clearAllRoomOnlineCounts failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async addRoomMember(roomId: string, socketId: string): Promise<number> {
    try {
      const client = this.redisService.getClient();
      const key = this.roomOnlineKey(roomId);
      await client.sadd(key, socketId);
      return await client.scard(key);
    } catch (error) {
      this.logger.warn(
        `Redis addRoomMember failed for room=${roomId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return 0;
    }
  }

  async removeRoomMember(roomId: string, socketId: string): Promise<number> {
    try {
      const client = this.redisService.getClient();
      const key = this.roomOnlineKey(roomId);
      await client.srem(key, socketId);
      return await client.scard(key);
    } catch (error) {
      this.logger.warn(
        `Redis removeRoomMember failed for room=${roomId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return 0;
    }
  }

  async getRoomOnlineCount(roomId: string): Promise<number> {
    try {
      const client = this.redisService.getClient();
      return await client.scard(this.roomOnlineKey(roomId));
    } catch (error) {
      this.logger.warn(
        `Redis getRoomOnlineCount failed for room=${roomId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return 0;
    }
  }

  async getAllOnlineCounts(roomIds: string[]): Promise<Record<string, number>> {
    if (roomIds.length === 0) {
      return {};
    }

    const fallback: Record<string, number> = {};
    for (const roomId of roomIds) {
      fallback[roomId] = 0;
    }

    try {
      const client = this.redisService.getClient();
      const pipeline = client.pipeline();
      for (const roomId of roomIds) {
        pipeline.scard(this.roomOnlineKey(roomId));
      }
      const results = await pipeline.exec();
      if (!results) {
        return fallback;
      }

      const counts: Record<string, number> = {};
      roomIds.forEach((roomId, index) => {
        const entry = results[index];
        const value = entry && !entry[0] ? Number(entry[1]) : 0;
        counts[roomId] = Number.isFinite(value) ? value : 0;
      });
      return counts;
    } catch (error) {
      this.logger.warn(
        `Redis getAllOnlineCounts failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return fallback;
    }
  }

  async checkRateLimit(
    userId: string,
    maxPerWindow = 5,
    windowSec = 5,
  ): Promise<RateLimitResult> {
    try {
      const client = this.redisService.getClient();
      const key = `${LoungeRedisService.RATE_LIMIT_PREFIX}${userId}`;
      const count = await client.incr(key);

      if (count === 1) {
        await client.expire(key, windowSec);
      }

      if (count > maxPerWindow) {
        if (count === maxPerWindow + 1) {
          await client.expire(key, LoungeRedisService.RATE_LIMIT_COOLDOWN_SEC);
        }
        const ttl = await client.ttl(key);
        return {
          allowed: false,
          retryAfterSec:
            ttl > 0 ? ttl : LoungeRedisService.RATE_LIMIT_COOLDOWN_SEC,
        };
      }

      return { allowed: true, retryAfterSec: 0 };
    } catch (error) {
      this.logger.warn(
        `Redis checkRateLimit failed for user=${userId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return { allowed: true, retryAfterSec: 0 };
    }
  }

  async acquireCronLock(
    jobName: string,
    key: string,
    ttlMs = 60_000,
  ): Promise<boolean> {
    try {
      const client = this.redisService.getClient();
      const lockKey = `${LoungeRedisService.CRON_LOCK_PREFIX}${jobName}:${key}`;
      const result = await client.set(
        lockKey,
        String(Date.now()),
        'PX',
        ttlMs,
        'NX',
      );
      return result === 'OK';
    } catch (error) {
      this.logger.warn(
        `Redis acquireCronLock failed for ${jobName}:${key}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return false;
    }
  }

  async getBannedKeywordsCache(): Promise<string[] | null> {
    try {
      const client = this.redisService.getClient();
      const raw = await client.get(LoungeRedisService.BANNED_KEYWORDS_KEY);
      if (!raw) {
        return null;
      }
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return null;
      }
      return parsed.filter((item): item is string => typeof item === 'string');
    } catch (error) {
      this.logger.warn(
        `Redis getBannedKeywordsCache failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  async setBannedKeywordsCache(
    keywords: string[],
    ttlSec = 300,
  ): Promise<void> {
    try {
      const client = this.redisService.getClient();
      await client.set(
        LoungeRedisService.BANNED_KEYWORDS_KEY,
        JSON.stringify(keywords),
        'EX',
        ttlSec,
      );
    } catch (error) {
      this.logger.warn(
        `Redis setBannedKeywordsCache failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async deleteBannedKeywordsCache(): Promise<void> {
    try {
      const client = this.redisService.getClient();
      await client.del(LoungeRedisService.BANNED_KEYWORDS_KEY);
    } catch (error) {
      this.logger.warn(
        `Redis deleteBannedKeywordsCache failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async acquireAiJobLock(
    lockScope: string,
    jobId: string,
    ttlMs = 35 * 60 * 1000,
    forceOverwrite = false,
  ): Promise<{ acquired: boolean; existingJobId: string | null }> {
    const lockKey = `${LoungeRedisService.AI_JOB_LOCK_PREFIX}${lockScope}`;
    try {
      const client = this.redisService.getClient();
      if (forceOverwrite) {
        await client.set(lockKey, jobId, 'PX', ttlMs);
        return { acquired: true, existingJobId: null };
      }

      const result = await client.set(lockKey, jobId, 'PX', ttlMs, 'NX');
      if (result === 'OK') {
        return { acquired: true, existingJobId: null };
      }

      const existingJobId = await client.get(lockKey);
      return { acquired: false, existingJobId };
    } catch (error) {
      this.logger.warn(
        `Redis acquireAiJobLock failed for ${lockScope}: ${error instanceof Error ? error.message : String(error)}`,
      );
      // Fail-open so manual recovery is never blocked by transient Redis errors
      return { acquired: true, existingJobId: null };
    }
  }

  async refreshAiJobLock(
    lockScope: string,
    jobId: string,
    ttlMs = 35 * 60 * 1000,
  ): Promise<void> {
    const lockKey = `${LoungeRedisService.AI_JOB_LOCK_PREFIX}${lockScope}`;
    try {
      const client = this.redisService.getClient();
      const current = await client.get(lockKey);
      if (current === jobId) {
        await client.pexpire(lockKey, ttlMs);
      }
    } catch (error) {
      this.logger.warn(
        `Redis refreshAiJobLock failed for ${lockScope}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async releaseAiJobLock(lockScope: string, jobId: string): Promise<void> {
    const lockKey = `${LoungeRedisService.AI_JOB_LOCK_PREFIX}${lockScope}`;
    try {
      const client = this.redisService.getClient();
      const current = await client.get(lockKey);
      if (current === jobId) {
        await client.del(lockKey);
      }
    } catch (error) {
      this.logger.warn(
        `Redis releaseAiJobLock failed for ${lockScope}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async setAiJobState(
    state: DailySummaryJobState,
    ttlSec = 10_800,
  ): Promise<void> {
    const jobKey = `${LoungeRedisService.AI_JOB_PREFIX}${state.jobId}`;
    const serialized = JSON.stringify(state);
    try {
      const client = this.redisService.getClient();
      await Promise.all([
        client.set(jobKey, serialized, 'EX', ttlSec),
        client.set(
          LoungeRedisService.AI_JOB_LATEST_KEY,
          state.jobId,
          'EX',
          ttlSec,
        ),
      ]);
    } catch (error) {
      this.logger.warn(
        `Redis setAiJobState failed for job=${state.jobId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async getAiJobState(jobId: string): Promise<DailySummaryJobState | null> {
    const jobKey = `${LoungeRedisService.AI_JOB_PREFIX}${jobId}`;
    try {
      const client = this.redisService.getClient();
      const raw = await client.get(jobKey);
      if (!raw) {
        return null;
      }
      return JSON.parse(raw) as DailySummaryJobState;
    } catch (error) {
      this.logger.warn(
        `Redis getAiJobState failed for job=${jobId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  async getLatestAiJobState(): Promise<DailySummaryJobState | null> {
    try {
      const client = this.redisService.getClient();
      const latestJobId = await client.get(
        LoungeRedisService.AI_JOB_LATEST_KEY,
      );
      if (!latestJobId) {
        return null;
      }
      return this.getAiJobState(latestJobId);
    } catch (error) {
      this.logger.warn(
        `Redis getLatestAiJobState failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  async isLlmModelInCooldown(modelKey: string): Promise<boolean> {
    try {
      const client = this.redisService.getClient();
      const value = await client.get(
        `${LoungeRedisService.LLM_COOLDOWN_PREFIX}${modelKey}`,
      );
      return value !== null;
    } catch (error) {
      this.logger.warn(
        `Redis isLlmModelInCooldown failed for ${modelKey}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return false;
    }
  }

  async setLlmModelCooldown(
    modelKey: string,
    ttlSec = 600,
    reason = 'error',
  ): Promise<void> {
    try {
      const client = this.redisService.getClient();
      await client.set(
        `${LoungeRedisService.LLM_COOLDOWN_PREFIX}${modelKey}`,
        reason,
        'EX',
        ttlSec,
      );
    } catch (error) {
      this.logger.warn(
        `Redis setLlmModelCooldown failed for ${modelKey}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async incrementLlmTimeoutCount(
    modelKey: string,
    windowSec = 600,
  ): Promise<number> {
    try {
      const client = this.redisService.getClient();
      const key = `${LoungeRedisService.LLM_TIMEOUT_COUNT_PREFIX}${modelKey}`;
      const count = await client.incr(key);
      if (count === 1) {
        await client.expire(key, windowSec);
      }
      return count;
    } catch (error) {
      this.logger.warn(
        `Redis incrementLlmTimeoutCount failed for ${modelKey}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return 1;
    }
  }

  async resetLlmTimeoutCount(modelKey: string): Promise<void> {
    try {
      const client = this.redisService.getClient();
      await client.del(
        `${LoungeRedisService.LLM_TIMEOUT_COUNT_PREFIX}${modelKey}`,
      );
    } catch (error) {
      this.logger.warn(
        `Redis resetLlmTimeoutCount failed for ${modelKey}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async acquireRoomSummaryLock(
    roomId: string,
    summaryDate: string,
    token: string,
    ttlMs = 3 * 60 * 1000,
  ): Promise<boolean> {
    const key = `${LoungeRedisService.ROOM_SUMMARY_LOCK_PREFIX}${roomId}:${summaryDate}`;
    try {
      const client = this.redisService.getClient();
      const result = await client.set(key, token, 'PX', ttlMs, 'NX');
      return result === 'OK';
    } catch (error) {
      this.logger.warn(
        `Redis acquireRoomSummaryLock failed for ${roomId}:${summaryDate}: ${error instanceof Error ? error.message : String(error)}`,
      );
      // Fail-open so transient Redis errors never block summaries
      return true;
    }
  }

  async releaseRoomSummaryLock(
    roomId: string,
    summaryDate: string,
    token: string,
  ): Promise<void> {
    const key = `${LoungeRedisService.ROOM_SUMMARY_LOCK_PREFIX}${roomId}:${summaryDate}`;
    try {
      const client = this.redisService.getClient();
      const current = await client.get(key);
      if (current === token) {
        await client.del(key);
      }
    } catch (error) {
      this.logger.warn(
        `Redis releaseRoomSummaryLock failed for ${roomId}:${summaryDate}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async isRoomSummarySkipped(
    roomId: string,
    summaryDate: string,
  ): Promise<boolean> {
    const key = `${LoungeRedisService.ROOM_SUMMARY_SKIPPED_PREFIX}${roomId}:${summaryDate}`;
    try {
      const client = this.redisService.getClient();
      const value = await client.get(key);
      return value !== null;
    } catch (error) {
      this.logger.warn(
        `Redis isRoomSummarySkipped failed for ${roomId}:${summaryDate}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return false;
    }
  }

  async markRoomSummarySkipped(
    roomId: string,
    summaryDate: string,
    reason = 'skipped',
    ttlSec = 26 * 60 * 60,
  ): Promise<void> {
    const key = `${LoungeRedisService.ROOM_SUMMARY_SKIPPED_PREFIX}${roomId}:${summaryDate}`;
    try {
      const client = this.redisService.getClient();
      await client.set(key, reason.slice(0, 120), 'EX', ttlSec);
    } catch (error) {
      this.logger.warn(
        `Redis markRoomSummarySkipped failed for ${roomId}:${summaryDate}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
