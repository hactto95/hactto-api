import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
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

    return reports.map((report) => ({
      ...report,
      reporterNickname: nicknameMap.get(report.reporterId) ?? null,
      reportedUserNickname: report.reportedUserId
        ? (nicknameMap.get(report.reportedUserId) ?? null)
        : null,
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

      sanction = await prisma.chatUserSanction.create({
        data: {
          userId: report.reportedUserId,
          type: dto.sanctionType,
          reason: dto.sanctionReason?.trim() || '신고 처리에 따른 제재',
          expiresAt,
          createdBy: 'admin',
        },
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
        geminiModel: dto.geminiModel?.trim() ?? 'gemini-3.5-flash-lite',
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

  @ApiOperation({ summary: '[Admin] AI 일일 채팅방 요약 수동 실행' })
  @Post('ai/trigger-daily')
  async triggerDailySummary(@Body() dto?: TriggerDailySummaryDto) {
    return this.aiModeratorService.runDailyRoomSummaries(
      undefined,
      dto?.roomId,
    );
  }

  @ApiOperation({ summary: '[Admin] AI 주간 전체 브리핑 수동 실행' })
  @Post('ai/trigger-weekly')
  async triggerWeeklyBriefing(@Body() dto?: TriggerWeeklyBriefingDto) {
    return this.aiModeratorService.runWeeklyGlobalBriefing(dto?.round);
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
