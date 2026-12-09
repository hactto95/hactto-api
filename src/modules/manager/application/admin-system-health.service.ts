import { Injectable } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { prisma } from '../../../libs/prisma';
import { RedisService } from '../../../helpers/redis/application/redis.service';
import { AppGateway } from '../../../app.gateway';

@Injectable()
export class AdminSystemHealthService {
  constructor(
    private readonly redisService: RedisService,
    private readonly appGateway: AppGateway,
    private readonly schedulerRegistry: SchedulerRegistry,
  ) {}

  async getHealth() {
    // 1. Database health check
    const dbStart = Date.now();
    let dbStatus: 'UP' | 'DOWN' = 'UP';
    let dbError: string | null = null;
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch (err) {
      dbStatus = 'DOWN';
      dbError = err instanceof Error ? err.message : 'DB connection error';
    }
    const dbLatencyMs = Date.now() - dbStart;

    // 2. Redis health check
    const redisStart = Date.now();
    let redisStatus: 'UP' | 'DOWN' = 'UP';
    let redisError: string | null = null;
    let redisUsedMemory = 'N/A';
    try {
      const client = this.redisService.getClient();
      const pong = await client.ping();
      if (pong !== 'PONG') {
        redisStatus = 'DOWN';
      } else {
        const memInfo = await client.info('memory');
        const match = memInfo.match(/used_memory_human:([^\r\n]+)/);
        if (match) redisUsedMemory = match[1].trim();
      }
    } catch (err) {
      redisStatus = 'DOWN';
      redisError = err instanceof Error ? err.message : 'Redis error';
    }
    const redisLatencyMs = Date.now() - redisStart;

    // 3. Socket.IO status
    const socketStats = this.appGateway.getConnectionStats();

    return {
      status:
        dbStatus === 'UP' && redisStatus === 'UP' ? 'HEALTHY' : 'DEGRADED',
      checkedAt: new Date().toISOString(),
      database: {
        status: dbStatus,
        latencyMs: dbLatencyMs,
        error: dbError,
      },
      redis: {
        status: redisStatus,
        latencyMs: redisLatencyMs,
        usedMemory: redisUsedMemory,
        error: redisError,
      },
      socket: {
        status: 'UP' as const,
        connectedSockets: socketStats.totalCount,
        authenticatedSockets: socketStats.authenticatedCount,
      },
      runtime: {
        nodeVersion: process.version,
        env: process.env.NODE_ENV || 'development',
        uptimeSeconds: Math.floor(process.uptime()),
      },
    };
  }

  async getSchedulers() {
    const cronJobs = this.schedulerRegistry.getCronJobs();
    const items: Array<{
      name: string;
      cronTime: string;
      running: boolean;
      nextDate: string | null;
      lastDate: string | null;
    }> = [];

    cronJobs.forEach((job, name) => {
      let nextDate: string | null = null;
      let lastDate: string | null = null;
      try {
        const next = job.nextDate();
        nextDate = next ? next.toISO() : null;
      } catch {
        nextDate = null;
      }
      try {
        const last = job.lastDate();
        lastDate = last ? last.toISOString() : null;
      } catch {
        lastDate = null;
      }

      const rawCronTime =
        (job as unknown as { cronTime?: { source?: unknown } }).cronTime
          ?.source ?? '';

      items.push({
        name,
        cronTime: String(rawCronTime),
        running: Boolean((job as unknown as { running?: boolean }).running),
        nextDate,
        lastDate,
      });
    });

    items.sort((a, b) => a.name.localeCompare(b.name));
    return {
      total: items.length,
      jobs: items,
    };
  }
}
