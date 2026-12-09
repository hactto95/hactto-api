import { Injectable } from '@nestjs/common';
import { prisma } from '../../../libs/prisma';
import { AppGateway } from '../../../app.gateway';

@Injectable()
export class AdminOverviewService {
  constructor(private readonly appGateway: AppGateway) {}

  async getOverview() {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(startOfToday);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const [
      totalUsers,
      todayNewUsers,
      deletedUsers,
      activeSubscribers,
      activeBlocks,
      algoPredictions24h,
      personalPredictions24h,
      pendingInquiries,
      pendingPostReports,
      pendingNicknameReports,
      recentUsers,
      recentAlgoPreds,
      recentPersonalPreds,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { createdAt: { gte: startOfToday } } }),
      prisma.user.count({ where: { deletedAt: { not: null } } }),
      prisma.subscription.count({
        where: { status: 'ACTIVE', endsAt: { gt: now } },
      }),
      prisma.block.count({
        where: {
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
      }),
      prisma.prediction.count({ where: { createdAt: { gte: last24h } } }),
      prisma.personalPrediction.count({
        where: { createdAt: { gte: last24h } },
      }),
      prisma.inquiry.count({ where: { status: 'PENDING' } }),
      prisma.postReport.count({ where: { status: 'PENDING' } }),
      prisma.nicknameReport.count({ where: { status: 'PENDING' } }),
      prisma.user.findMany({
        where: { createdAt: { gte: sevenDaysAgo } },
        select: { createdAt: true },
      }),
      prisma.prediction.findMany({
        where: { createdAt: { gte: sevenDaysAgo } },
        select: { createdAt: true },
      }),
      prisma.personalPrediction.findMany({
        where: { createdAt: { gte: sevenDaysAgo } },
        select: { createdAt: true },
      }),
    ]);

    // Build 7-day trend buckets (YYYY-MM-DD in local time)
    const formatDay = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const trendMap = new Map<
      string,
      { date: string; newUsers: number; predictions: number }
    >();
    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo);
      d.setDate(sevenDaysAgo.getDate() + i);
      const key = formatDay(d);
      trendMap.set(key, { date: key, newUsers: 0, predictions: 0 });
    }

    for (const u of recentUsers) {
      const entry = trendMap.get(formatDay(u.createdAt));
      if (entry) entry.newUsers += 1;
    }
    for (const p of recentAlgoPreds) {
      const entry = trendMap.get(formatDay(p.createdAt));
      if (entry) entry.predictions += 1;
    }
    for (const p of recentPersonalPreds) {
      const entry = trendMap.get(formatDay(p.createdAt));
      if (entry) entry.predictions += 1;
    }

    const socketStats = this.appGateway.getConnectionStats();
    const mem = process.memoryUsage();

    return {
      kpis: {
        totalUsers,
        todayNewUsers,
        deletedUsers,
        activeSubscribers,
        activeBlocks,
        predictions24h: algoPredictions24h + personalPredictions24h,
        algoPredictions24h,
        personalPredictions24h,
      },
      pendingQueue: {
        inquiries: pendingInquiries,
        postReports: pendingPostReports,
        nicknameReports: pendingNicknameReports,
        total: pendingInquiries + pendingPostReports + pendingNicknameReports,
      },
      dailyTrend: Array.from(trendMap.values()),
      realtime: {
        connectedSockets: socketStats.totalCount,
        authenticatedSockets: socketStats.authenticatedCount,
        uptimeSeconds: Math.floor(process.uptime()),
        memoryRssMb: Math.round(mem.rss / 1024 / 1024),
        memoryHeapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
      },
    };
  }
}
