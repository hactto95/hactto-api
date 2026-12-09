import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as os from 'os';
import { RedisService } from '../../../helpers/redis/application/redis.service';
import { AppGateway } from '../../../app.gateway';

interface BucketDelta {
  req: number;
  s2xx: number;
  s4xx: number;
  s5xx: number;
  latSum: number;
  latMax: number;
}

export type TrafficRange = '1h' | '6h' | '24h';

@Injectable()
export class AdminTrafficService implements OnModuleInit, OnModuleDestroy {
  private static readonly FLUSH_INTERVAL_MS = 5_000;
  private static readonly BUCKET_TTL_SECONDS = 86_400; // 24h bounded memory
  private static readonly KEY_PREFIX = 'hactto:traffic:min:';

  private buffer = new Map<string, BucketDelta>();
  private flushTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly redisService: RedisService,
    private readonly appGateway: AppGateway,
  ) {}

  onModuleInit() {
    this.flushTimer = setInterval(() => {
      void this.flush();
    }, AdminTrafficService.FLUSH_INTERVAL_MS);
    this.flushTimer.unref?.();
  }

  async onModuleDestroy() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    await this.flush();
  }

  private formatMinuteKey(date: Date): string {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    const hh = String(date.getUTCHours()).padStart(2, '0');
    const mm = String(date.getUTCMinutes()).padStart(2, '0');
    return `${y}${m}${d}${hh}${mm}`;
  }

  /**
   * Non-blocking in-memory accumulation. Never throws or awaits I/O.
   */
  recordRequest(statusCode: number, durationMs: number): void {
    try {
      const minuteKey = this.formatMinuteKey(new Date());
      let entry = this.buffer.get(minuteKey);
      if (!entry) {
        entry = { req: 0, s2xx: 0, s4xx: 0, s5xx: 0, latSum: 0, latMax: 0 };
        this.buffer.set(minuteKey, entry);
      }

      const safeDuration = Math.max(0, Math.round(durationMs));
      entry.req += 1;
      if (statusCode >= 500) {
        entry.s5xx += 1;
      } else if (statusCode >= 400) {
        entry.s4xx += 1;
      } else if (statusCode >= 200 && statusCode < 400) {
        entry.s2xx += 1;
      }
      entry.latSum += safeDuration;
      if (safeDuration > entry.latMax) {
        entry.latMax = safeDuration;
      }
    } catch {
      // Never affect request handling
    }
  }

  async flush(): Promise<void> {
    if (this.buffer.size === 0) return;

    const snapshot = this.buffer;
    this.buffer = new Map<string, BucketDelta>();

    try {
      const client = this.redisService.getClient();
      const pipeline = client.pipeline();

      for (const [minuteKey, delta] of snapshot.entries()) {
        const redisKey = `${AdminTrafficService.KEY_PREFIX}${minuteKey}`;
        pipeline.hincrby(redisKey, 'req', delta.req);
        if (delta.s2xx > 0) pipeline.hincrby(redisKey, 's2xx', delta.s2xx);
        if (delta.s4xx > 0) pipeline.hincrby(redisKey, 's4xx', delta.s4xx);
        if (delta.s5xx > 0) pipeline.hincrby(redisKey, 's5xx', delta.s5xx);
        if (delta.latSum > 0) {
          pipeline.hincrby(redisKey, 'latSum', delta.latSum);
        }
        if (delta.latMax > 0) {
          pipeline.hset(redisKey, 'latMax', String(delta.latMax));
        }
        pipeline.expire(redisKey, AdminTrafficService.BUCKET_TTL_SECONDS);
      }

      await pipeline.exec();
    } catch {
      // Non-blocking: drop batch on Redis error so monitoring never degrades app
    }
  }

  async getMetrics(range: TrafficRange = '1h') {
    const minutes = range === '24h' ? 1440 : range === '6h' ? 360 : 60;
    const stepMinutes = range === '24h' ? 15 : range === '6h' ? 5 : 1;

    const now = new Date();
    now.setUTCSeconds(0, 0);

    const minuteSlots: { date: Date; key: string }[] = [];
    for (let i = minutes - 1; i >= 0; i--) {
      const slotDate = new Date(now.getTime() - i * 60_000);
      minuteSlots.push({
        date: slotDate,
        key: this.formatMinuteKey(slotDate),
      });
    }

    const rawBuckets = new Map<string, Record<string, string>>();
    try {
      const client = this.redisService.getClient();
      const pipeline = client.pipeline();
      for (const slot of minuteSlots) {
        pipeline.hgetall(`${AdminTrafficService.KEY_PREFIX}${slot.key}`);
      }
      const results = await pipeline.exec();
      if (results) {
        results.forEach(([err, val], idx) => {
          if (!err && val && typeof val === 'object') {
            rawBuckets.set(minuteSlots[idx].key, val as Record<string, string>);
          }
        });
      }
    } catch {
      // Return empty/in-memory series if Redis is unavailable
    }

    // Aggregate into display step buckets
    const series: Array<{
      timestamp: string;
      rpm: number;
      avgLatencyMs: number;
      maxLatencyMs: number;
      s2xx: number;
      s4xx: number;
      s5xx: number;
      errorRate: number;
    }> = [];

    let totalReq = 0;
    let totalErrors = 0;
    let totalLatSum = 0;
    let peakRpm = 0;

    for (let i = 0; i < minuteSlots.length; i += stepMinutes) {
      const chunk = minuteSlots.slice(i, i + stepMinutes);
      let req = 0;
      let s2xx = 0;
      let s4xx = 0;
      let s5xx = 0;
      let latSum = 0;
      let latMax = 0;

      for (const slot of chunk) {
        const stored = rawBuckets.get(slot.key);
        const pending = this.buffer.get(slot.key);

        const slotReq = Number(stored?.req || 0) + (pending?.req || 0);
        const slotS2xx = Number(stored?.s2xx || 0) + (pending?.s2xx || 0);
        const slotS4xx = Number(stored?.s4xx || 0) + (pending?.s4xx || 0);
        const slotS5xx = Number(stored?.s5xx || 0) + (pending?.s5xx || 0);
        const slotLatSum = Number(stored?.latSum || 0) + (pending?.latSum || 0);
        const slotLatMax = Math.max(
          Number(stored?.latMax || 0),
          pending?.latMax || 0,
        );

        req += slotReq;
        s2xx += slotS2xx;
        s4xx += slotS4xx;
        s5xx += slotS5xx;
        latSum += slotLatSum;
        if (slotLatMax > latMax) latMax = slotLatMax;
      }

      const rpm = Math.round((req / chunk.length) * 10) / 10;
      const avgLatencyMs = req > 0 ? Math.round(latSum / req) : 0;
      const errCount = s4xx + s5xx;
      const errorRate = req > 0 ? Math.round((errCount / req) * 1000) / 10 : 0;

      totalReq += req;
      totalErrors += errCount;
      totalLatSum += latSum;
      if (rpm > peakRpm) peakRpm = rpm;

      series.push({
        timestamp: chunk[chunk.length - 1].date.toISOString(),
        rpm,
        avgLatencyMs,
        maxLatencyMs: latMax,
        s2xx,
        s4xx,
        s5xx,
        errorRate,
      });
    }

    const mem = process.memoryUsage();
    const cpus = os.cpus();
    const loadAvg = os.loadavg();
    const socketStats = this.appGateway.getConnectionStats();
    const latestPoint = series[series.length - 1];

    return {
      range,
      summary: {
        currentRpm: latestPoint?.rpm ?? 0,
        peakRpm,
        totalRequests: totalReq,
        avgLatencyMs: totalReq > 0 ? Math.round(totalLatSum / totalReq) : 0,
        errorRate:
          totalReq > 0 ? Math.round((totalErrors / totalReq) * 1000) / 10 : 0,
      },
      series,
      resources: {
        cpuCount: cpus.length,
        loadAvg1m: Math.round((loadAvg[0] || 0) * 100) / 100,
        loadAvg5m: Math.round((loadAvg[1] || 0) * 100) / 100,
        totalMemMb: Math.round(os.totalmem() / 1024 / 1024),
        freeMemMb: Math.round(os.freemem() / 1024 / 1024),
        processRssMb: Math.round(mem.rss / 1024 / 1024),
        processHeapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
        processHeapTotalMb: Math.round(mem.heapTotal / 1024 / 1024),
        uptimeSeconds: Math.floor(process.uptime()),
        connectedSockets: socketStats.totalCount,
        authenticatedSockets: socketStats.authenticatedCount,
      },
    };
  }
}
