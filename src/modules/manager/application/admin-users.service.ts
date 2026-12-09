import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '../../../libs/prisma';

export interface AdminUserListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'ALL' | 'ACTIVE' | 'BLOCKED' | 'DELETED';
  subscription?: 'ALL' | 'ACTIVE' | 'NONE';
  provider?: string;
  sortBy?: 'createdAt' | 'updatedAt' | 'hon' | 'predictions';
  order?: 'asc' | 'desc';
}

@Injectable()
export class AdminUsersService {
  async listUsers(query: AdminUserListQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;
    const now = new Date();

    const where: Record<string, unknown> = {};
    const andConditions: Record<string, unknown>[] = [];

    if (query.search && query.search.trim()) {
      const kw = query.search.trim();
      andConditions.push({
        OR: [
          { id: { contains: kw } },
          { nickname: { contains: kw } },
          { email: { contains: kw } },
          { ip: { contains: kw } },
        ],
      });
    }

    if (query.status === 'DELETED') {
      andConditions.push({ deletedAt: { not: null } });
    } else if (query.status === 'BLOCKED') {
      andConditions.push({
        deletedAt: null,
        block: {
          is: {
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
        },
      });
    } else if (query.status === 'ACTIVE') {
      andConditions.push({
        deletedAt: null,
        OR: [
          { block: { is: null } },
          { block: { is: { expiresAt: { lte: now } } } },
        ],
      });
    }

    if (query.subscription === 'ACTIVE') {
      andConditions.push({
        subscription: {
          is: { status: 'ACTIVE', endsAt: { gt: now } },
        },
      });
    } else if (query.subscription === 'NONE') {
      andConditions.push({
        OR: [
          { subscription: { is: null } },
          { subscription: { is: { status: { not: 'ACTIVE' } } } },
          { subscription: { is: { endsAt: { lte: now } } } },
        ],
      });
    }

    if (query.provider && query.provider !== 'ALL') {
      andConditions.push({ provider: query.provider });
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const sortOrder = query.order === 'asc' ? 'asc' : 'desc';
    let orderBy: Record<string, unknown> = { createdAt: sortOrder };
    if (query.sortBy === 'updatedAt') {
      orderBy = { updatedAt: sortOrder };
    } else if (query.sortBy === 'hon') {
      orderBy = { hon: { paidBalance: sortOrder } };
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          hon: true,
          subscription: true,
          block: true,
          _count: {
            select: {
              posts: true,
              postComments: true,
              inquiries: true,
            },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    const userIds = users.map((u) => u.id);

    const [algoCounts, personalCounts] =
      userIds.length > 0
        ? await Promise.all([
            prisma.prediction.groupBy({
              by: ['userId'],
              where: { userId: { in: userIds } },
              _count: { _all: true },
            }),
            prisma.personalPrediction.groupBy({
              by: ['userId'],
              where: { userId: { in: userIds } },
              _count: { _all: true },
            }),
          ])
        : [[], []];

    const algoCountMap = new Map<string, number>();
    for (const row of algoCounts) {
      if (row.userId) algoCountMap.set(row.userId, row._count._all);
    }
    const personalCountMap = new Map<string, number>();
    for (const row of personalCounts) {
      personalCountMap.set(row.userId, row._count._all);
    }

    const enriched = users.map((u) => {
      const activeBlock =
        u.block && (!u.block.expiresAt || new Date(u.block.expiresAt) > now)
          ? u.block
          : null;
      const freeBalance = u.hon?.freeBalance ?? 0;
      const paidBalance = u.hon?.paidBalance ?? 0;
      const algoPredictionCount = algoCountMap.get(u.id) ?? 0;
      const personalPredictionCount = personalCountMap.get(u.id) ?? 0;
      const isSubscriptionActive =
        !!u.subscription &&
        u.subscription.status === 'ACTIVE' &&
        new Date(u.subscription.endsAt) > now;

      return {
        id: u.id,
        ip: u.ip,
        email: u.email,
        nickname: u.nickname,
        provider: u.provider,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
        deletedAt: u.deletedAt,
        isBlocked: !!activeBlock,
        blockExpiresAt: activeBlock?.expiresAt ?? null,
        blockDescription: activeBlock?.description ?? null,
        freeBalance,
        paidBalance,
        honCount: freeBalance + paidBalance,
        isSubscriptionActive,
        subscriptionPlan: u.subscription?.plan ?? null,
        subscriptionStatus: u.subscription?.status ?? null,
        subscriptionEndsAt: u.subscription?.endsAt ?? null,
        algoPredictionCount,
        personalPredictionCount,
        totalPredictionCount: algoPredictionCount + personalPredictionCount,
        postCount: u._count.posts,
        commentCount: u._count.postComments,
        inquiryCount: u._count.inquiries,
      };
    });

    if (query.sortBy === 'predictions') {
      enriched.sort((a, b) =>
        sortOrder === 'asc'
          ? a.totalPredictionCount - b.totalPredictionCount
          : b.totalPredictionCount - a.totalPredictionCount,
      );
    } else if (query.sortBy === 'hon') {
      enriched.sort((a, b) =>
        sortOrder === 'asc' ? a.honCount - b.honCount : b.honCount - a.honCount,
      );
    }

    return {
      data: enriched,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getUserSummary(idOrIp: string) {
    const now = new Date();
    let user = await prisma.user.findUnique({
      where: { id: idOrIp },
      include: {
        hon: true,
        subscription: true,
        block: true,
        _count: {
          select: {
            posts: true,
            postComments: true,
            postLikes: true,
            inquiries: true,
            reports: true,
            commentReports: true,
          },
        },
      },
    });

    if (!user) {
      user = await prisma.user.findFirst({
        where: { ip: idOrIp },
        include: {
          hon: true,
          subscription: true,
          block: true,
          _count: {
            select: {
              posts: true,
              postComments: true,
              postLikes: true,
              inquiries: true,
              reports: true,
              commentReports: true,
            },
          },
        },
      });
    }

    if (!user) {
      throw new NotFoundException('사용자를 찾을 수 없습니다.');
    }

    const userId = user.id;
    const loginFailOr: Record<string, unknown>[] = [];
    if (user.ip) loginFailOr.push({ ip: user.ip });
    if (user.email) loginFailOr.push({ email: user.email });

    const [
      algoPredictionCount,
      personalPredictionCount,
      recentAlgoPreds,
      recentPersonalPreds,
      payments,
      recentHonEvents,
      recentInquiries,
      nicknameReportsCount,
      loginFailLogs,
    ] = await Promise.all([
      prisma.prediction.count({ where: { userId } }),
      prisma.personalPrediction.count({ where: { userId } }),
      prisma.prediction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          episode: true,
          algorithmType: true,
          numbers: true,
          chargedHon: true,
          createdAt: true,
        },
      }),
      prisma.personalPrediction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          episode: true,
          pp1WnNo: true,
          pp2WnNo: true,
          pp3WnNo: true,
          pp4WnNo: true,
          pp5WnNo: true,
          pp6WnNo: true,
          createdAt: true,
        },
      }),
      prisma.paymentProjection.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      prisma.honEvent.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      prisma.inquiry.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          title: true,
          type: true,
          status: true,
          refundStatus: true,
          createdAt: true,
        },
      }),
      user.nickname
        ? prisma.nicknameReport.count({
            where: { targetNickname: user.nickname },
          })
        : Promise.resolve(0),
      loginFailOr.length > 0
        ? prisma.loginFailLog.findMany({
            where: { OR: loginFailOr },
            orderBy: { updatedAt: 'desc' },
            take: 10,
          })
        : Promise.resolve([]),
    ]);

    const paidPayments = payments.filter((p) => p.status === 'PAID');
    const totalPaidAmount = paidPayments.reduce((sum, p) => sum + p.amount, 0);

    const activeBlock =
      user.block &&
      (!user.block.expiresAt || new Date(user.block.expiresAt) > now)
        ? user.block
        : null;

    const freeBalance = user.hon?.freeBalance ?? 0;
    const paidBalance = user.hon?.paidBalance ?? 0;

    return {
      profile: {
        id: user.id,
        ip: user.ip,
        email: user.email,
        nickname: user.nickname,
        provider: user.provider,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        deletedAt: user.deletedAt,
      },
      serviceUsage: {
        algorithmPredictionCount: algoPredictionCount,
        personalPredictionCount: personalPredictionCount,
        totalPredictionCount: algoPredictionCount + personalPredictionCount,
        recentAlgorithmPredictions: recentAlgoPreds,
        recentPersonalPredictions: recentPersonalPreds.map((p) => ({
          id: p.id,
          episode: p.episode,
          numbers: [
            p.pp1WnNo,
            p.pp2WnNo,
            p.pp3WnNo,
            p.pp4WnNo,
            p.pp5WnNo,
            p.pp6WnNo,
          ],
          createdAt: p.createdAt,
        })),
      },
      billing: {
        hon: {
          freeBalance,
          paidBalance,
          balance: freeBalance + paidBalance,
        },
        subscription: user.subscription
          ? {
              plan: user.subscription.plan,
              status: user.subscription.status,
              startsAt: user.subscription.startsAt,
              endsAt: user.subscription.endsAt,
              nextPaymentAt: user.subscription.nextPaymentAt,
              isActive:
                user.subscription.status === 'ACTIVE' &&
                new Date(user.subscription.endsAt) > now,
            }
          : null,
        totalPaidAmount,
        paidCount: paidPayments.length,
        recentPayments: payments.slice(0, 10),
        recentHonEvents,
      },
      community: {
        postCount: user._count.posts,
        commentCount: user._count.postComments,
        postLikeCount: user._count.postLikes,
        inquiryCount: user._count.inquiries,
        postReportCount: user._count.reports,
        commentReportCount: user._count.commentReports,
        nicknameReportCount: nicknameReportsCount,
        recentInquiries,
      },
      security: {
        ip: user.ip,
        isBlocked: !!activeBlock,
        blockDetail: activeBlock
          ? {
              description: activeBlock.description,
              period: activeBlock.period,
              expiresAt: activeBlock.expiresAt,
              createdAt: activeBlock.createdAt,
            }
          : null,
        isDeleted: !!user.deletedAt,
        deletedAt: user.deletedAt,
        loginFailLogs,
      },
    };
  }
}
