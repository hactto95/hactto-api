import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppGateway } from '../../../app.gateway';
import { Admin } from '../../../common/decorators/admin.decorator';
import {
  ChatReportStatus,
  ChatSummaryScope,
  ChatUserSanction,
  Prisma,
} from '../../../generated/prisma/client';
import { prisma } from '../../../libs/prisma';
import { AiModeratorService } from '../application/ai-moderator.service';
import { ChatArchivePurgeService } from '../application/chat-archive-purge.service';
import { ChatModerationFilterService } from '../application/chat-moderation-filter.service';
import { LoungeRedisService } from '../infrastructure/lounge-redis.service';
import {
  CreateAdminArchiveDto,
  CreateChatRoomDto,
  ResolveChatReportDto,
  TriggerDailySummaryDto,
  TriggerWeeklyBriefingDto,
  UpdateAiSummaryDto,
  UpdateChatLoungeConfigDto,
  UpdateChatRoomDto,
} from './dto/chat-lounge.dto';
import { LoungeGateway } from './lounge.gateway';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

@ApiTags('Admin Chat Lounge')
@Admin()
@Controller('manager/chat')
export class AdminChatLoungeController {
  constructor(
    private readonly loungeRedis: LoungeRedisService,
    private readonly loungeGateway: LoungeGateway,
    private readonly appGateway: AppGateway,
    private readonly moderationFilter: ChatModerationFilterService,
    private readonly aiModeratorService: AiModeratorService,
    private readonly chatArchivePurgeService: ChatArchivePurgeService,
  ) {}

  @ApiOperation({ summary: '[Admin] 채팅 라운지 운영 개요 조회' })
  @Get('overview')
  async getOverview() {
    const todayStart = this.getKstTodayStart();

    const [
      rooms,
      todayMessagesCount,
      pendingReportsCount,
      latestWeeklyBriefing,
      latestDailySummary,
      storageStats,
    ] = await Promise.all([
      prisma.chatRoom.findMany({
        select: { id: true, isActive: true },
      }),
      prisma.chatMessage.count({
        where: {
          deletedAt: null,
          createdAt: { gte: todayStart },
        },
      }),
      prisma.chatReport.count({
        where: { status: 'PENDING' },
      }),
      prisma.chatAiSummary.findFirst({
        where: { scope: 'GLOBAL_PRE_DRAW' },
        orderBy: [{ round: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.chatAiSummary.findFirst({
        where: { scope: 'ROOM_DAILY' },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
      this.chatArchivePurgeService.getStorageStats(),
    ]);

    const activeRooms = rooms.filter((r) => r.isActive);
    const onlineCounts = await this.loungeRedis.getAllOnlineCounts(
      activeRooms.map((r) => r.id),
    );
    const roomOnlineSum = Object.values(onlineCounts).reduce(
      (sum, count) => sum + count,
      0,
    );
    const totalOnlineCount = Math.max(
      roomOnlineSum,
      this.loungeGateway.getTotalOnlineCount(),
    );

    return {
      totalOnlineCount,
      activeRoomsCount: activeRooms.length,
      totalRoomsCount: rooms.length,
      todayMessagesCount,
      pendingReportsCount,
      latestWeeklyBriefing,
      latestDailySummaryAt: latestDailySummary?.createdAt ?? null,
      storageStats,
    };
  }

  @ApiOperation({ summary: '[Admin] 전체 채팅방 목록 조회 (비활성 포함)' })
  @Get('rooms')
  async listRooms() {
    const rooms = await prisma.chatRoom.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    if (rooms.length === 0) {
      return [];
    }

    const roomIds = rooms.map((r) => r.id);
    const todayStart = this.getKstTodayStart();

    const [onlineCounts, latestGroups, todayCountGroups] = await Promise.all([
      this.loungeRedis.getAllOnlineCounts(roomIds),
      prisma.chatMessage.groupBy({
        by: ['roomId'],
        where: {
          roomId: { in: roomIds },
          deletedAt: null,
        },
        _max: {
          createdAt: true,
        },
      }),
      prisma.chatMessage.groupBy({
        by: ['roomId'],
        where: {
          roomId: { in: roomIds },
          deletedAt: null,
          createdAt: { gte: todayStart },
        },
        _count: {
          _all: true,
        },
      }),
    ]);

    const latestByRoom = new Map(
      latestGroups.map((g) => [g.roomId, g._max.createdAt ?? null]),
    );
    const todayCountByRoom = new Map(
      todayCountGroups.map((g) => [g.roomId, g._count._all]),
    );

    return rooms.map((room) => ({
      ...room,
      onlineCount: onlineCounts[room.id] ?? 0,
      latestMessageAt: latestByRoom.get(room.id)?.toISOString() ?? null,
      messageCountToday: todayCountByRoom.get(room.id) ?? 0,
    }));
  }

  @ApiOperation({ summary: '[Admin] 새 주제별 채팅방 생성' })
  @Post('rooms')
  async createRoom(@Body() dto: CreateChatRoomDto) {
    const existing = await prisma.chatRoom.findUnique({
      where: { slug: dto.slug },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('이미 사용 중인 채팅방 슬러그입니다.');
    }

    return prisma.chatRoom.create({
      data: {
        slug: dto.slug.trim(),
        title: dto.title.trim(),
        description: dto.description.trim(),
        topicTag: dto.topicTag.trim(),
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
  }

  @ApiOperation({ summary: '[Admin] 채팅방 수정' })
  @Patch('rooms/:id')
  async updateRoom(@Param('id') id: string, @Body() dto: UpdateChatRoomDto) {
    const existing = await prisma.chatRoom.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('채팅방을 찾을 수 없습니다.');
    }

    const data: Prisma.ChatRoomUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.description !== undefined)
      data.description = dto.description.trim();
    if (dto.topicTag !== undefined) data.topicTag = dto.topicTag.trim();
    if (dto.isActive !== undefined) data.isActive = dto.isActive;
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder;

    return prisma.chatRoom.update({
      where: { id },
      data,
    });
  }

  @ApiOperation({ summary: '[Admin] 채팅방 삭제' })
  @Delete('rooms/:id')
  async deleteRoom(@Param('id') id: string) {
    const existing = await prisma.chatRoom.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('삭제할 채팅방을 찾을 수 없습니다.');
    }

    return prisma.chatRoom.delete({
      where: { id },
    });
  }

  @ApiOperation({ summary: '[Admin] 채팅 신고 목록 조회' })
  @Get('reports')
  async listReports(@Query('status') status?: string) {
    const where: Prisma.ChatReportWhereInput = {};
    const effectiveStatus = status ?? 'PENDING';

    if (effectiveStatus !== 'ALL') {
      if (
        !Object.values(ChatReportStatus).includes(
          effectiveStatus as ChatReportStatus,
        )
      ) {
        throw new BadRequestException('유효하지 않은 신고 상태입니다.');
      }
      where.status = effectiveStatus as ChatReportStatus;
    }

    const reports = await prisma.chatReport.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        room: {
          select: {
            id: true,
            title: true,
            slug: true,
          },
        },
      },
    });

    const userIds = Array.from(
      new Set(
        reports
          .flatMap((r) => [r.reporterId, r.reportedUserId])
          .filter(
            (uid): uid is string => typeof uid === 'string' && uid.length > 0,
          ),
      ),
    );

    const users =
      userIds.length > 0
        ? await prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, nickname: true },
          })
        : [];

    const nicknameMap = new Map(users.map((u) => [u.id, u.nickname]));

    const reportedUserIds = Array.from(
      new Set(
        reports
          .map((r) => r.reportedUserId)
          .filter(
            (uid): uid is string => typeof uid === 'string' && uid.length > 0,
          ),
      ),
    );

    const now = new Date();
    const pastSanctions =
      reportedUserIds.length > 0
        ? await prisma.chatUserSanction.findMany({
            where: { userId: { in: reportedUserIds } },
            orderBy: { createdAt: 'desc' },
            take: 200,
          })
        : [];

    const sanctionsByUser = new Map<
      string,
      Array<{
        id: string;
        type: string;
        reason: string;
        expiresAt: Date | null;
        createdAt: Date;
        isActive: boolean;
      }>
    >();
    for (const s of pastSanctions) {
      const list = sanctionsByUser.get(s.userId) ?? [];
      list.push({
        id: s.id,
        type: s.type,
        reason: s.reason,
        expiresAt: s.expiresAt,
        createdAt: s.createdAt,
        isActive: s.expiresAt === null || s.expiresAt > now,
      });
      sanctionsByUser.set(s.userId, list);
    }

    return reports.map((report) => ({
      ...report,
      reporterNickname: nicknameMap.get(report.reporterId) ?? null,
      reportedUserNickname: report.reportedUserId
        ? (nicknameMap.get(report.reportedUserId) ?? null)
        : null,
      reportedUserSanctionHistory: report.reportedUserId
        ? (sanctionsByUser.get(report.reportedUserId) ?? [])
        : [],
    }));
  }

  @ApiOperation({ summary: '[Admin] 채팅 신고 처리 (블라인드/삭제/제재 포함)' })
  @Post('reports/:id/resolve')
  async resolveReport(
    @Param('id') id: string,
    @Body() dto: ResolveChatReportDto,
  ) {
    const report = await prisma.chatReport.findUnique({
      where: { id },
    });

    if (!report) {
      throw new NotFoundException('신고 내역을 찾을 수 없습니다.');
    }

    if (report.messageId) {
      if (dto.action === 'BLIND') {
        await prisma.chatMessage.updateMany({
          where: { id: report.messageId },
          data: { isBlinded: true },
        });
        this.loungeGateway.emitMessageBlinded(report.roomId, report.messageId);
      } else if (dto.action === 'DELETE') {
        await prisma.chatMessage.updateMany({
          where: { id: report.messageId },
          data: { deletedAt: new Date() },
        });
        this.loungeGateway.emitMessageDeleted(report.roomId, report.messageId);
      }
    }

    let sanction: ChatUserSanction | null = null;
    if (dto.sanctionType && report.reportedUserId) {
      const expiresAt = dto.sanctionHours
        ? new Date(Date.now() + dto.sanctionHours * 60 * 60 * 1000)
        : null;

      const reason = dto.sanctionReason?.trim() || '신고 처리에 따른 제재';
      sanction = await prisma.chatUserSanction.create({
        data: {
          userId: report.reportedUserId,
          type: dto.sanctionType,
          reason,
          expiresAt,
          createdBy: 'admin',
        },
      });

      const actionLabel =
        dto.sanctionType === 'BAN' ? '토론방 이용 정지' : '토론방 채팅 금지';
      const expiryLabel = expiresAt
        ? `${expiresAt.toLocaleString('ko-KR', {
            timeZone: 'Asia/Seoul',
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          })} 해제 예정`
        : '영구 제재';

      const targetMessages = this.extractTargetMessagesFromSnapshot(
        report.contextSnapshot,
        report.messageId,
        report.reportedUserId,
        report.reason === 'SPAM',
      );
      const targetLines =
        targetMessages.length > 0
          ? `\n${targetMessages.map((m) => `대상 채팅: "${m}"`).join('\n')}`
          : '';

      try {
        const notification = await prisma.notification.create({
          data: {
            userId: report.reportedUserId,
            title: `[로또 토론방] ${actionLabel} 안내`,
            content: `커뮤니티 운영 정책에 따라 ${actionLabel} 처리되었습니다.\n사유: ${reason}${targetLines}\n기간: ${expiryLabel}`,
          },
        });
        this.appGateway.sendToUser(
          report.reportedUserId,
          'new-notification',
          notification,
        );
      } catch {
        // Ignore notification errors so report resolution never fails
      }

      this.loungeGateway.emitUserSanction(report.reportedUserId, {
        id: sanction.id,
        type: sanction.type,
        reason: sanction.reason,
        targetMessageContent: targetMessages[0] ?? null,
        targetMessageContents: targetMessages,
        expiresAt: sanction.expiresAt ? sanction.expiresAt.toISOString() : null,
        createdAt: sanction.createdAt.toISOString(),
      });
    }

    const updatedReport = await prisma.chatReport.update({
      where: { id },
      data: {
        status: dto.status,
        resolvedBy: 'admin',
        resolvedAt: new Date(),
      },
    });

    return {
      report: updatedReport,
      sanction,
    };
  }

  @ApiOperation({ summary: '[Admin] 활성 채팅 제재 목록 조회' })
  @Get('sanctions')
  async getSanctions(@Query('activeOnly') activeOnlyStr?: string) {
    const activeOnly = activeOnlyStr !== 'false';
    const now = new Date();

    const sanctions = await prisma.chatUserSanction.findMany({
      where: activeOnly
        ? {
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const userIds = Array.from(new Set(sanctions.map((s) => s.userId)));
    const users =
      userIds.length > 0
        ? await prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, nickname: true, email: true },
          })
        : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    return sanctions.map((s) => {
      const u = userMap.get(s.userId);
      const isActive = s.expiresAt === null || s.expiresAt > now;
      return {
        ...s,
        isActive,
        nickname: u?.nickname ?? null,
        email: u?.email ?? null,
      };
    });
  }

  @ApiOperation({ summary: '[Admin] 채팅 제재 즉시 해제 (1:1 문의 소명 등)' })
  @Post('sanctions/:id/revoke')
  async revokeSanction(@Param('id') id: string) {
    const sanction = await prisma.chatUserSanction.findUnique({
      where: { id },
    });

    if (!sanction) {
      throw new NotFoundException('제재 내역을 찾을 수 없습니다.');
    }

    const now = new Date();
    const updated = await prisma.chatUserSanction.update({
      where: { id },
      data: {
        expiresAt: now,
      },
    });

    const actionLabel =
      sanction.type === 'BAN' ? '토론방 이용 정지' : '토론방 채팅 금지';

    // Auto-answer any pending CHAT_SANCTION appeal inquiries for this user
    let autoAnsweredInquiriesCount = 0;
    try {
      const autoAnswerResult = await prisma.inquiry.updateMany({
        where: {
          userId: sanction.userId,
          type: 'CHAT_SANCTION',
          status: 'PENDING',
        },
        data: {
          status: 'ANSWERED',
          answer: `안녕하세요, Hactto 운영팀입니다.\n소명 내용을 검토하여 로또 토론방 ${actionLabel} 제재를 즉시 해제 처리하였습니다.\n지금부터 로또 토론방에 정상적으로 참여하실 수 있습니다.`,
          answeredAt: now,
        },
      });
      autoAnsweredInquiriesCount = autoAnswerResult.count;
    } catch {
      // Ignore inquiry auto-answer failure so sanction revocation never fails
    }

    try {
      const notification = await prisma.notification.create({
        data: {
          userId: sanction.userId,
          title: `[로또 토론방] ${actionLabel} 해제 안내`,
          content: `관리자 검토에 따라 ${actionLabel} 제재가 즉시 해제되었습니다.\n지금부터 로또 토론방에 정상적으로 참여하실 수 있습니다.${
            autoAnsweredInquiriesCount > 0
              ? '\n접수하신 1:1 채팅 제재 해제 문의에도 답변이 완료되었습니다.'
              : ''
          }`,
        },
      });
      this.appGateway.sendToUser(
        sanction.userId,
        'new-notification',
        notification,
      );
    } catch {
      // Ignore notification failure
    }

    this.loungeGateway.emitUserSanction(sanction.userId, null);

    return {
      revoked: true,
      sanction: updated,
      autoAnsweredInquiriesCount,
    };
  }

  @ApiOperation({ summary: '[Admin] 채팅 라운지 설정 조회' })
  @Get('config')
  async getConfig() {
    return prisma.chatLoungeConfig.upsert({
      where: { id: 1 },
      update: {},
      create: {
        id: 1,
        bannedKeywordsJson: [],
      },
    });
  }

  @ApiOperation({ summary: '[Admin] 채팅 라운지 설정 수정' })
  @Patch('config')
  async updateConfig(@Body() dto: UpdateChatLoungeConfigDto) {
    const updateData: Prisma.ChatLoungeConfigUpdateInput = {};

    if (dto.geminiModel !== undefined) {
      updateData.geminiModel = dto.geminiModel.trim();
    }
    if (dto.thinkingLevel !== undefined) {
      updateData.thinkingLevel = dto.thinkingLevel.trim();
    }
    if (dto.dailySummaryCron !== undefined) {
      updateData.dailySummaryCron = dto.dailySummaryCron.trim();
    }
    if (dto.weeklyBriefingCron !== undefined) {
      updateData.weeklyBriefingCron = dto.weeklyBriefingCron.trim();
    }
    if (dto.minSummaryMessages !== undefined) {
      updateData.minSummaryMessages = dto.minSummaryMessages;
    }
    if (dto.messageRetentionDays !== undefined) {
      updateData.messageRetentionDays = dto.messageRetentionDays;
    }
    if (dto.bannedKeywordsJson !== undefined) {
      updateData.bannedKeywordsJson =
        dto.bannedKeywordsJson as unknown as Prisma.InputJsonValue;
    }
    if (dto.systemPromptOverride !== undefined) {
      updateData.systemPromptOverride =
        dto.systemPromptOverride === null
          ? null
          : dto.systemPromptOverride.trim() || null;
    }

    const updated = await prisma.chatLoungeConfig.upsert({
      where: { id: 1 },
      update: updateData,
      create: {
        id: 1,
        geminiModel: dto.geminiModel?.trim() ?? 'gemini-4-hydrogen',
        thinkingLevel: dto.thinkingLevel?.trim() ?? 'low',
        dailySummaryCron: dto.dailySummaryCron?.trim() ?? '0 0 23 * * *',
        weeklyBriefingCron: dto.weeklyBriefingCron?.trim() ?? '0 0 18 * * 6',
        minSummaryMessages: dto.minSummaryMessages ?? 5,
        messageRetentionDays: dto.messageRetentionDays ?? 14,
        bannedKeywordsJson: (dto.bannedKeywordsJson ??
          []) as unknown as Prisma.InputJsonValue,
        systemPromptOverride:
          dto.systemPromptOverride === undefined
            ? null
            : dto.systemPromptOverride === null
              ? null
              : dto.systemPromptOverride.trim() || null,
      },
    });

    if (dto.bannedKeywordsJson !== undefined) {
      await this.moderationFilter.invalidateCache();
    }

    return updated;
  }

  @ApiOperation({
    summary:
      '[Admin] AI 일일 채팅방 요약 수동 실행 (비동기 백그라운드, 기본값 전날 KST)',
  })
  @Post('ai/trigger-daily')
  @HttpCode(HttpStatus.ACCEPTED)
  async triggerDailySummary(@Body() dto?: TriggerDailySummaryDto) {
    return this.aiModeratorService.triggerManualDailySummaryAsync(
      dto?.targetDate,
      dto?.roomId,
    );
  }

  @ApiOperation({ summary: '[Admin] 최근 AI 일일 요약 비동기 실행 상태 조회' })
  @Get('ai/jobs/latest')
  async getLatestDailySummaryJob() {
    return this.aiModeratorService.getLatestDailySummaryJob();
  }

  @ApiOperation({ summary: '[Admin] AI 일일 요약 비동기 실행 상태 조회' })
  @Get('ai/jobs/:jobId')
  async getDailySummaryJob(@Param('jobId') jobId: string) {
    const job = await this.aiModeratorService.getDailySummaryJob(jobId);
    if (!job) {
      throw new NotFoundException('요약 실행 작업을 찾을 수 없습니다.');
    }
    return job;
  }

  @ApiOperation({ summary: '[Admin] AI 주간 전체 브리핑 수동 실행' })
  @Post('ai/trigger-weekly')
  async triggerWeeklyBriefing(@Body() dto?: TriggerWeeklyBriefingDto) {
    return this.aiModeratorService.runWeeklyGlobalBriefing(dto?.round, true);
  }

  @ApiOperation({ summary: '[Admin] AI 요약/브리핑 목록 조회 (비공개 포함)' })
  @Get('summaries')
  async listSummaries(
    @Query('scope') scope?: string,
    @Query('limit') limitStr?: string,
  ) {
    const parsedLimit = limitStr ? parseInt(limitStr, 10) : 20;
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), 100)
      : 20;

    const where: Prisma.ChatAiSummaryWhereInput = {};
    if (scope && scope !== 'ALL') {
      if (
        !Object.values(ChatSummaryScope).includes(scope as ChatSummaryScope)
      ) {
        throw new BadRequestException('유효하지 않은 요약 범위입니다.');
      }
      where.scope = scope as ChatSummaryScope;
    }

    return prisma.chatAiSummary.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        room: {
          select: {
            id: true,
            title: true,
            slug: true,
          },
        },
      },
    });
  }

  @ApiOperation({ summary: '[Admin] AI 요약/브리핑 수정 및 공개 전환' })
  @Patch('summaries/:id')
  async updateSummary(
    @Param('id') id: string,
    @Body() dto: UpdateAiSummaryDto,
  ) {
    const existing = await prisma.chatAiSummary.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('AI 요약 내역을 찾을 수 없습니다.');
    }

    const data: Prisma.ChatAiSummaryUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.isPublished !== undefined) data.isPublished = dto.isPublished;
    if (dto.content !== undefined) {
      data.content = dto.content as unknown as Prisma.InputJsonValue;
    }

    const updated = await prisma.chatAiSummary.update({
      where: { id },
      data,
    });

    if (
      !existing.isPublished &&
      updated.isPublished &&
      updated.scope === 'GLOBAL_PRE_DRAW'
    ) {
      this.loungeGateway.emitGlobalBriefing(updated);
    }

    return updated;
  }

  @ApiOperation({ summary: '[Admin] 보존 기간 만료 채팅 메시지 수동 퍼지' })
  @Post('purge/run')
  async runPurge() {
    return this.chatArchivePurgeService.purgeOldMessages();
  }

  @ApiOperation({ summary: '[Admin] 채팅방 아카이브 목록 조회' })
  @Get('archives')
  async listArchives() {
    return this.chatArchivePurgeService.listAdminArchives();
  }

  @ApiOperation({ summary: '[Admin] 특정 채팅방 스냅샷 아카이브 생성' })
  @Post('rooms/:id/archive')
  async createArchive(
    @Param('id') id: string,
    @Body() dto?: CreateAdminArchiveDto,
  ) {
    return this.chatArchivePurgeService.createAdminArchive(
      id,
      dto?.round ?? null,
      'admin',
    );
  }

  @ApiOperation({ summary: '[Admin] 채팅방 아카이브 상세 조회 (압축 해제)' })
  @Get('archives/:id')
  async getArchive(@Param('id') id: string) {
    return this.chatArchivePurgeService.readAdminArchive(id);
  }

  @ApiOperation({ summary: '[Admin] 채팅방 아카이브 삭제' })
  @Delete('archives/:id')
  async deleteArchive(@Param('id') id: string) {
    return this.chatArchivePurgeService.deleteAdminArchive(id);
  }

  private extractTargetMessagesFromSnapshot(
    snapshot: Prisma.JsonValue | null | undefined,
    messageId: string | null,
    reportedUserId: string | null,
    includeMultipleForSpam: boolean,
  ): string[] {
    if (!snapshot || typeof snapshot !== 'object') {
      return [];
    }
    type SnapshotItem = {
      id?: string;
      userId?: string | null;
      content?: string;
      isTarget?: boolean;
    };
    const items: SnapshotItem[] = Array.isArray(snapshot)
      ? (snapshot as SnapshotItem[])
      : Array.isArray((snapshot as { messages?: unknown }).messages)
        ? (snapshot as { messages: SnapshotItem[] }).messages
        : [];

    const format = (raw?: string): string | null => {
      const trimmed = raw?.trim();
      if (!trimmed) return null;
      return trimmed.length > 100 ? `${trimmed.slice(0, 100)}...` : trimmed;
    };

    if (includeMultipleForSpam && reportedUserId) {
      const spamMsgs = items
        .filter((m) => m.userId === reportedUserId)
        .map((m) => format(m.content))
        .filter((v): v is string => Boolean(v))
        .slice(0, 5);
      if (spamMsgs.length > 0) {
        return spamMsgs;
      }
    }

    const target =
      items.find((m) => m.isTarget) ??
      items.find((m) => m.id && messageId && m.id === messageId);
    const single = format(target?.content);
    return single ? [single] : [];
  }

  private getKstTodayStart(): Date {
    const kstNow = new Date(Date.now() + KST_OFFSET_MS);
    const startUtcMs =
      Date.UTC(
        kstNow.getUTCFullYear(),
        kstNow.getUTCMonth(),
        kstNow.getUTCDate(),
        0,
        0,
        0,
        0,
      ) - KST_OFFSET_MS;
    return new Date(startUtcMs);
  }
}
