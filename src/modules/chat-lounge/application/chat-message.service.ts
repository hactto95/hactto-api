import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ChatReportReason, Prisma } from '../../../generated/prisma/client';
import { prisma } from '../../../libs/prisma';
import { LoungeRedisService } from '../infrastructure/lounge-redis.service';
import { ChatModerationFilterService } from './chat-moderation-filter.service';

export interface LottoShareMetadata {
  numbers: number[];
  label?: string;
}

export interface ChatMessageAuthorDto {
  nickname: string | null;
  avatarUrl: string | null;
  subscriptionPlan: string | null;
  equippedBadgeKey: string | null;
}

export interface ChatMessageDto {
  id: string;
  roomId: string;
  userId: string | null;
  senderType: string;
  messageType: string;
  content: string;
  metadata: unknown;
  round: number | null;
  isBlinded: boolean;
  createdAt: string;
  author: ChatMessageAuthorDto | null;
  authorSanctioned?: boolean;
}

export interface GetMessagesResult {
  messages: ChatMessageDto[];
  nextCursor: string | null;
}

export interface SendMessageParams {
  roomId: string;
  userId: string;
  content: string;
  messageType?: 'TEXT' | 'LOTTO_SHARE';
  metadata?: Record<string, unknown>;
}

export interface ReportMessageParams {
  messageId: string;
  reporterId: string;
  reason: ChatReportReason;
  detail?: string;
}

const BLINDED_MESSAGE_TEXT = '관리자에 의해 가려진 메시지입니다.';

@Injectable()
export class ChatMessageService {
  constructor(
    private readonly loungeRedis: LoungeRedisService,
    private readonly moderationFilter: ChatModerationFilterService,
  ) {}

  async getCurrentRound(): Promise<number> {
    const latest = await prisma.winningNumber.findFirst({
      orderBy: { episode: 'desc' },
      select: { episode: true },
    });
    return (latest?.episode ?? 0) + 1;
  }

  validateLottoShareMetadata(metadata: unknown): LottoShareMetadata {
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
      throw new BadRequestException(
        '로또 번호 공유 메타데이터 형식이 올바르지 않습니다.',
      );
    }

    const record = metadata as Record<string, unknown>;
    const rawNumbers = record.numbers;

    if (!Array.isArray(rawNumbers) || rawNumbers.length !== 6) {
      throw new BadRequestException(
        '로또 번호는 정확히 6개의 정수여야 합니다.',
      );
    }

    const parsedNumbers: number[] = [];
    for (const item of rawNumbers) {
      if (
        typeof item !== 'number' ||
        !Number.isInteger(item) ||
        item < 1 ||
        item > 45
      ) {
        throw new BadRequestException(
          '로또 번호는 1부터 45 사이의 정수여야 합니다.',
        );
      }
      parsedNumbers.push(item);
    }

    if (new Set(parsedNumbers).size !== 6) {
      throw new BadRequestException('로또 번호는 중복될 수 없습니다.');
    }

    const sortedNumbers = [...parsedNumbers].sort((a, b) => a - b);

    let label: string | undefined;
    if (record.label !== undefined && record.label !== null) {
      if (typeof record.label !== 'string') {
        throw new BadRequestException('조합 라벨은 문자열이어야 합니다.');
      }
      const trimmed = record.label.trim();
      if (trimmed.length > 60) {
        throw new BadRequestException(
          '조합 라벨은 최대 60자까지 입력할 수 있습니다.',
        );
      }
      if (trimmed.length > 0) {
        label = trimmed;
      }
    }

    return label
      ? { numbers: sortedNumbers, label }
      : { numbers: sortedNumbers };
  }

  private formatKstDateTime(date: Date): string {
    return date.toLocaleString('ko-KR', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  async getActiveSanction(userId: string) {
    const now = new Date();
    const activeSanction = await prisma.chatUserSanction.findFirst({
      where: {
        userId,
        type: { in: ['MUTE', 'BAN'] },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!activeSanction) {
      return null;
    }

    let targetMessageContents: string[] = [];
    try {
      const latestResolvedReport = await prisma.chatReport.findFirst({
        where: {
          reportedUserId: userId,
          status: 'RESOLVED',
        },
        orderBy: { resolvedAt: 'desc' },
        select: { messageId: true, reason: true, contextSnapshot: true },
      });
      if (latestResolvedReport?.contextSnapshot) {
        type SnapshotItem = {
          id?: string;
          userId?: string | null;
          content?: string;
          isTarget?: boolean;
        };
        const snap = latestResolvedReport.contextSnapshot as
          { messages?: SnapshotItem[] } | SnapshotItem[];
        const list = Array.isArray(snap)
          ? snap
          : Array.isArray(snap?.messages)
            ? snap.messages
            : [];
        const fmt = (raw?: string) => {
          const trimmed = raw?.trim();
          if (!trimmed) return null;
          return trimmed.length > 100 ? `${trimmed.slice(0, 100)}...` : trimmed;
        };

        if (latestResolvedReport.reason === 'SPAM') {
          targetMessageContents = list
            .filter((m) => m.userId === userId)
            .map((m) => fmt(m.content))
            .filter((v): v is string => Boolean(v))
            .slice(0, 5);
        }

        if (targetMessageContents.length === 0) {
          const target =
            list.find((m) => m.isTarget) ??
            list.find((m) => m.id && m.id === latestResolvedReport.messageId);
          const single = fmt(target?.content);
          if (single) targetMessageContents = [single];
        }
      }
    } catch {
      // Ignore snapshot lookup failure
    }

    return {
      id: activeSanction.id,
      type: activeSanction.type,
      reason: activeSanction.reason,
      targetMessageContent: targetMessageContents[0] ?? null,
      targetMessageContents,
      expiresAt: activeSanction.expiresAt
        ? activeSanction.expiresAt.toISOString()
        : null,
      createdAt: activeSanction.createdAt.toISOString(),
    };
  }

  async sendMessage(params: SendMessageParams): Promise<ChatMessageDto> {
    const { roomId, userId, content } = params;
    const messageType = params.messageType ?? 'TEXT';

    const room = await prisma.chatRoom.findUnique({
      where: { id: roomId },
      select: { id: true, isActive: true },
    });
    if (!room || !room.isActive) {
      throw new BadRequestException('유효하지 않거나 비활성화된 채팅방입니다.');
    }

    const now = new Date();
    const activeSanction = await prisma.chatUserSanction.findFirst({
      where: {
        userId,
        type: { in: ['MUTE', 'BAN'] },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: { createdAt: 'desc' },
    });

    if (activeSanction) {
      const expiryInfo = activeSanction.expiresAt
        ? `해제 예정: ${this.formatKstDateTime(activeSanction.expiresAt)}`
        : '영구 제재';
      const actionLabel =
        activeSanction.type === 'BAN' ? '이용 정지' : '채팅 금지';
      const reasonPart = activeSanction.reason
        ? ` · 사유: ${activeSanction.reason}`
        : '';
      throw new ForbiddenException(
        `${actionLabel} 상태입니다.${reasonPart} (${expiryInfo})`,
      );
    }

    const rateLimit = await this.loungeRedis.checkRateLimit(userId);
    if (!rateLimit.allowed) {
      throw new BadRequestException(
        `메시지를 너무 빠르게 보내고 있습니다. ${rateLimit.retryAfterSec}초 후에 다시 시도해 주세요.`,
      );
    }

    let validatedMetadata: Prisma.InputJsonValue | undefined;
    let finalContent = content ?? '';

    if (messageType === 'LOTTO_SHARE') {
      const lottoMeta = this.validateLottoShareMetadata(params.metadata);
      validatedMetadata = lottoMeta as unknown as Prisma.InputJsonValue;

      if (finalContent.trim().length > 0) {
        const validation =
          await this.moderationFilter.validateContent(finalContent);
        if (!validation.ok) {
          throw new BadRequestException(
            validation.reason ?? '메시지 내용이 유효하지 않습니다.',
          );
        }
      } else {
        finalContent = '';
      }
    } else {
      const validation =
        await this.moderationFilter.validateContent(finalContent);
      if (!validation.ok) {
        throw new BadRequestException(
          validation.reason ?? '메시지 내용이 유효하지 않습니다.',
        );
      }
    }

    const round = await this.getCurrentRound();

    const created = await prisma.chatMessage.create({
      data: {
        roomId,
        userId,
        senderType: 'USER',
        messageType,
        content: finalContent,
        metadata: validatedMetadata,
        round,
      },
    });

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        nickname: true,
        avatarUrl: true,
        equippedBadgeKey: true,
        subscription: {
          select: {
            plan: true,
            status: true,
          },
        },
      },
    });

    return this.toDto(created, user);
  }

  async getMessages(
    roomId: string,
    cursor?: string,
    limit = 50,
  ): Promise<GetMessagesResult> {
    const safeLimit = Math.min(Math.max(limit, 1), 100);

    const rows = await prisma.chatMessage.findMany({
      where: {
        roomId,
        deletedAt: null,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: safeLimit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = rows.length > safeLimit;
    const pageRows = hasMore ? rows.slice(0, safeLimit) : rows;
    const nextCursor =
      hasMore && pageRows.length > 0 ? pageRows[pageRows.length - 1].id : null;

    const chronological = [...pageRows].reverse();

    const userIds = Array.from(
      new Set(
        chronological
          .map((row) => row.userId)
          .filter(
            (id): id is string => typeof id === 'string' && id.length > 0,
          ),
      ),
    );

    const now = new Date();
    const [users, activeSanctions] =
      userIds.length > 0
        ? await Promise.all([
            prisma.user.findMany({
              where: { id: { in: userIds } },
              select: {
                id: true,
                nickname: true,
                avatarUrl: true,
                equippedBadgeKey: true,
                subscription: {
                  select: {
                    plan: true,
                    status: true,
                  },
                },
              },
            }),
            prisma.chatUserSanction.findMany({
              where: {
                userId: { in: userIds },
                type: { in: ['MUTE', 'BAN'] },
                OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
              },
              select: { userId: true },
            }),
          ])
        : [[], []];

    const userMap = new Map(users.map((u) => [u.id, u]));
    const sanctionedUserIds = new Set(activeSanctions.map((s) => s.userId));

    const messages = chronological.map((row) =>
      this.toDto(
        row,
        row.userId ? (userMap.get(row.userId) ?? null) : null,
        row.userId ? sanctionedUserIds.has(row.userId) : false,
      ),
    );

    return { messages, nextCursor };
  }

  async deleteMessage(
    messageId: string,
    requesterId: string,
    isAdmin = false,
  ): Promise<{ id: string; roomId: string }> {
    const message = await prisma.chatMessage.findUnique({
      where: { id: messageId },
      select: {
        id: true,
        roomId: true,
        userId: true,
        deletedAt: true,
      },
    });

    if (!message || message.deletedAt !== null) {
      throw new NotFoundException('메시지를 찾을 수 없습니다.');
    }

    if (!isAdmin && message.userId !== requesterId) {
      throw new ForbiddenException(
        '본인이 작성한 메시지만 삭제할 수 있습니다.',
      );
    }

    await prisma.chatMessage.update({
      where: { id: messageId },
      data: { deletedAt: new Date() },
    });

    return { id: message.id, roomId: message.roomId };
  }

  async reportMessage(params: ReportMessageParams) {
    const { messageId, reporterId, reason, detail } = params;

    const target = await prisma.chatMessage.findUnique({
      where: { id: messageId },
    });

    if (!target) {
      throw new NotFoundException('신고할 메시지를 찾을 수 없습니다.');
    }

    if (target.userId) {
      const now = new Date();
      const existingSanction = await prisma.chatUserSanction.findFirst({
        where: {
          userId: target.userId,
          type: { in: ['MUTE', 'BAN'] },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: { id: true },
      });

      if (existingSanction) {
        throw new BadRequestException('이미 제재가 부여된 이용자입니다.');
      }
    }

    const [beforeDesc, afterAsc] = await Promise.all([
      prisma.chatMessage.findMany({
        where: {
          roomId: target.roomId,
          deletedAt: null,
          id: { not: target.id },
          createdAt: { lte: target.createdAt },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 5,
      }),
      prisma.chatMessage.findMany({
        where: {
          roomId: target.roomId,
          deletedAt: null,
          id: { not: target.id },
          createdAt: { gte: target.createdAt },
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: 5,
      }),
    ]);

    const contextMessages = [...beforeDesc.reverse(), target, ...afterAsc].map(
      (msg) => ({
        id: msg.id,
        userId: msg.userId,
        senderType: msg.senderType,
        messageType: msg.messageType,
        content: msg.content,
        metadata: msg.metadata ?? null,
        createdAt: msg.createdAt.toISOString(),
        isTarget: msg.id === target.id,
      }),
    );

    return prisma.chatReport.create({
      data: {
        messageId: target.id,
        roomId: target.roomId,
        reporterId,
        reportedUserId: target.userId,
        reason,
        detail: detail?.trim() || null,
        contextSnapshot: contextMessages as unknown as Prisma.InputJsonValue,
      },
    });
  }

  private toDto(
    row: {
      id: string;
      roomId: string;
      userId: string | null;
      senderType: string;
      messageType: string;
      content: string;
      metadata: unknown;
      round: number | null;
      isBlinded: boolean;
      createdAt: Date;
    },
    user: {
      nickname: string | null;
      avatarUrl: string | null;
      equippedBadgeKey?: string | null;
      subscription?: { plan: string; status: string } | null;
    } | null,
    authorSanctioned = false,
  ): ChatMessageDto {
    const subscriptionPlan =
      user?.subscription?.status === 'ACTIVE' ? user.subscription.plan : null;

    return {
      id: row.id,
      roomId: row.roomId,
      userId: row.userId,
      senderType: row.senderType,
      messageType: row.messageType,
      content: row.isBlinded ? BLINDED_MESSAGE_TEXT : row.content,
      metadata: row.isBlinded ? null : (row.metadata ?? null),
      round: row.round,
      isBlinded: row.isBlinded,
      createdAt: row.createdAt.toISOString(),
      author: user
        ? {
            nickname: user.nickname,
            avatarUrl: user.avatarUrl,
            subscriptionPlan,
            equippedBadgeKey: user.equippedBadgeKey ?? null,
          }
        : null,
      authorSanctioned,
    };
  }
}
