import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { prisma } from '../../../libs/prisma';
import { AiModeratorService } from '../application/ai-moderator.service';
import { ChatMessageService } from '../application/chat-message.service';
import { LoungeRedisService } from '../infrastructure/lounge-redis.service';
import { ReportMessageDto } from './dto/chat-lounge.dto';
import { LoungeGateway } from './lounge.gateway';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

interface AuthenticatedRequest {
  user?: {
    sub?: string;
    id?: string;
  };
}

@ApiTags('Chat Lounge')
@Controller('chat')
export class ChatLoungeController {
  constructor(
    private readonly loungeRedis: LoungeRedisService,
    private readonly chatMessageService: ChatMessageService,
    private readonly aiModeratorService: AiModeratorService,
    private readonly loungeGateway: LoungeGateway,
  ) {}

  @ApiOperation({ summary: '활성 채팅 라운지 방 목록 조회' })
  @Get('rooms')
  async getRooms() {
    return this.getEnrichedActiveRooms();
  }

  @ApiOperation({ summary: '홈 대시보드용 채팅 라운지 위젯 데이터 조회' })
  @Get('dashboard-widget')
  async getDashboardWidget() {
    const [enrichedRooms, latestGlobal] = await Promise.all([
      this.getEnrichedActiveRooms(),
      prisma.chatAiSummary.findFirst({
        where: {
          scope: 'GLOBAL_PRE_DRAW',
          isPublished: true,
        },
        orderBy: [{ round: 'desc' }, { createdAt: 'desc' }],
      }),
    ]);

    const latestSummary =
      latestGlobal ??
      (await prisma.chatAiSummary.findFirst({
        where: {
          scope: 'ROOM_DAILY',
          isPublished: true,
        },
        orderBy: { createdAt: 'desc' },
      }));

    const topRooms = [...enrichedRooms]
      .sort((a, b) => {
        if (b.onlineCount !== a.onlineCount) {
          return b.onlineCount - a.onlineCount;
        }
        if (b.messageCountToday !== a.messageCountToday) {
          return b.messageCountToday - a.messageCountToday;
        }
        const aTime = a.latestMessageAt
          ? new Date(a.latestMessageAt).getTime()
          : 0;
        const bTime = b.latestMessageAt
          ? new Date(b.latestMessageAt).getTime()
          : 0;
        if (bTime !== aTime) {
          return bTime - aTime;
        }
        return a.sortOrder - b.sortOrder;
      })
      .slice(0, 3);

    const roomOnlineSum = enrichedRooms.reduce(
      (sum, room) => sum + room.onlineCount,
      0,
    );
    const totalOnlineCount = Math.max(
      roomOnlineSum,
      this.loungeGateway.getTotalOnlineCount(),
    );

    const latestBriefing = latestSummary
      ? {
          id: latestSummary.id,
          scope: latestSummary.scope,
          roomId: latestSummary.roomId,
          round: latestSummary.round,
          summaryDate: latestSummary.summaryDate,
          title: latestSummary.title,
          headline: this.extractHeadline(
            latestSummary.content,
            latestSummary.title,
          ),
          mentionedNumbers: Array.isArray(latestSummary.mentionedNumbers)
            ? latestSummary.mentionedNumbers.slice(0, 5)
            : [],
          createdAt: latestSummary.createdAt,
        }
      : null;

    return {
      topRooms,
      latestBriefing,
      totalOnlineCount,
    };
  }

  @ApiOperation({ summary: '채팅방 메시지 목록 커서 페이징 조회' })
  @Get('rooms/:id/messages')
  async getRoomMessages(
    @Param('id') id: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limitStr?: string,
  ) {
    const parsedLimit = limitStr ? parseInt(limitStr, 10) : 50;
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), 100)
      : 50;

    return this.chatMessageService.getMessages(
      id,
      cursor?.trim() || undefined,
      limit,
    );
  }

  @ApiOperation({ summary: '내 활성 채팅 제재 상태 조회' })
  @UseGuards(JwtAuthGuard)
  @Get('my-sanction')
  async getMySanction(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.sub || req.user?.id;
    if (!userId) {
      throw new BadRequestException('사용자 정보를 확인할 수 없습니다.');
    }
    return this.chatMessageService.getActiveSanction(userId);
  }

  @ApiOperation({ summary: '채팅 메시지 신고' })
  @UseGuards(JwtAuthGuard)
  @Post('messages/:id/report')
  async reportMessage(
    @Param('id') id: string,
    @Body() dto: ReportMessageDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const reporterId = req.user?.sub || req.user?.id;
    if (!reporterId) {
      throw new BadRequestException('사용자 정보를 확인할 수 없습니다.');
    }

    return this.chatMessageService.reportMessage({
      messageId: id,
      reporterId,
      reason: dto.reason,
      detail: dto.detail,
    });
  }

  @ApiOperation({ summary: '채팅방별 공개된 AI 일일 요약 목록 조회' })
  @Get('rooms/:id/summaries')
  async getRoomSummaries(
    @Param('id') id: string,
    @Query('limit') limitStr?: string,
  ) {
    const parsedLimit = limitStr ? parseInt(limitStr, 10) : 14;
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), 50)
      : 14;

    return prisma.chatAiSummary.findMany({
      where: {
        roomId: id,
        scope: 'ROOM_DAILY',
        isPublished: true,
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  @ApiOperation({ summary: '최신 전체 주간 프리드로우 AI 브리핑 조회' })
  @Get('briefings/latest')
  async getLatestBriefing() {
    return this.aiModeratorService.getLatestGlobalBriefing();
  }

  @ApiOperation({ summary: '회차별 전체 주간 프리드로우 AI 브리핑 조회' })
  @Get('briefings/round/:round')
  async getBriefingByRound(@Param('round', ParseIntPipe) round: number) {
    return this.aiModeratorService.getGlobalBriefingByRound(round);
  }

  @ApiOperation({ summary: '전체 주간 프리드로우 AI 브리핑 목록 조회' })
  @Get('briefings')
  async listBriefings(
    @Query('page') pageStr?: string,
    @Query('limit') limitStr?: string,
  ) {
    const parsedPage = pageStr ? parseInt(pageStr, 10) : 1;
    const parsedLimit = limitStr ? parseInt(limitStr, 10) : 10;
    const page = Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1;
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), 50)
      : 10;

    return this.aiModeratorService.listGlobalBriefings(page, limit);
  }

  private async getEnrichedActiveRooms() {
    const rooms = await prisma.chatRoom.findMany({
      where: { isActive: true },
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

  private extractHeadline(content: unknown, fallback: string): string {
    if (content && typeof content === 'object' && !Array.isArray(content)) {
      const headline = (content as Record<string, unknown>).headline;
      if (typeof headline === 'string' && headline.trim().length > 0) {
        return headline.trim();
      }
    }
    return fallback;
  }
}
