import { ApiOperation, ApiTags } from '@nestjs/swagger';
import * as crypto from 'crypto';
import {
  BadRequestException,
  Controller,
  Inject,
  Post,
  Get,
  Body,
  Param,
  Query,
  NotFoundException,
  Patch,
  UseInterceptors,
  UploadedFile,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as path from 'path';
import {
  IUserRepository,
  USER_REPOSITORY_TOKEN,
} from '../domain/ports/user.port';
import { RedisService } from '../../../helpers/redis/application/redis.service';
import { RequestParser } from '../../../common/utils/request-parser';
import { HonService, MinigameType } from '../application/hon.service';
import { PaymentService } from '../application/payment.service';
import { RefundService } from '../application/refund.service';
import { BadWordsService } from '../application/bad-words.service';
import {
  UserProfileStatsService,
  normalizeProfileVisibility,
  ProfileVisibilitySettings,
} from '../application/user-profile-stats.service';
import { prisma } from '../../../libs/prisma';
import { InquiryType } from '../../../generated/prisma/enums';
import { CreateInquiryDto } from './dtos/requests/create-inquiry-request.dto';

@ApiTags('- User')
@Controller('user')
export class UserController {
  constructor(
    @Inject(USER_REPOSITORY_TOKEN)
    private readonly userRepository: IUserRepository,
    private readonly redisService: RedisService,
    private readonly honService: HonService,
    private readonly paymentService: PaymentService,
    private readonly refundService: RefundService,
    private readonly requestParser: RequestParser,
    private readonly badWordsService: BadWordsService,
    private readonly userProfileStatsService: UserProfileStatsService,
  ) {}

  @ApiOperation({ summary: 'Get current user profile' })
  @UseGuards(JwtAuthGuard)
  @Get('me')
  async getMe() {
    const userId = this.requestParser.getUserId();
    if (!userId) throw new BadRequestException('User ID가 유효하지 않습니다.');
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) throw new NotFoundException('방문자를 찾을 수 없습니다.');
    return { success: true, data: user };
  }

  @ApiOperation({
    summary: 'Get aggregated profile activity, winning, and community stats',
  })
  @UseGuards(JwtAuthGuard)
  @Get('profile-stats')
  async getProfileStats() {
    const userId = this.requestParser.getUserId();
    if (!userId) throw new BadRequestException('User ID가 유효하지 않습니다.');
    const data = await this.userProfileStatsService.getProfileStats(userId);
    return { success: true, data };
  }

  @ApiOperation({
    summary: 'Get current user public profile visibility settings',
  })
  @UseGuards(JwtAuthGuard)
  @Get('profile-visibility')
  async getProfileVisibility() {
    const userId = this.requestParser.getUserId();
    if (!userId) throw new BadRequestException('User ID가 유효하지 않습니다.');
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { profileVisibility: true },
    });
    if (!user) throw new NotFoundException('방문자를 찾을 수 없습니다.');
    return {
      success: true,
      data: normalizeProfileVisibility(user.profileVisibility),
    };
  }

  @ApiOperation({
    summary: 'Update current user public profile visibility settings',
  })
  @UseGuards(JwtAuthGuard)
  @Patch('profile-visibility')
  async updateProfileVisibility(
    @Body() body: Partial<ProfileVisibilitySettings>,
  ) {
    const userId = this.requestParser.getUserId();
    if (!userId) throw new BadRequestException('User ID가 유효하지 않습니다.');
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { profileVisibility: true },
    });
    if (!user) throw new NotFoundException('방문자를 찾을 수 없습니다.');

    const current = normalizeProfileVisibility(user.profileVisibility);
    const next: ProfileVisibilitySettings = {
      showPredictionStats:
        typeof body?.showPredictionStats === 'boolean'
          ? body.showPredictionStats
          : current.showPredictionStats,
      showFavoriteNumbers:
        typeof body?.showFavoriteNumbers === 'boolean'
          ? body.showFavoriteNumbers
          : current.showFavoriteNumbers,
      showCommunityStats:
        typeof body?.showCommunityStats === 'boolean'
          ? body.showCommunityStats
          : current.showCommunityStats,
      showJoinedAt:
        typeof body?.showJoinedAt === 'boolean'
          ? body.showJoinedAt
          : current.showJoinedAt,
    };

    await prisma.user.update({
      where: { id: userId },
      data: { profileVisibility: next as unknown as object },
    });

    return { success: true, data: next };
  }

  @ApiOperation({
    summary:
      'Get current user UI preferences (Live Lounge toggle, favorite algorithms, etc.)',
  })
  @UseGuards(JwtAuthGuard)
  @Get('preferences')
  async getUserPreferences() {
    const userId = this.requestParser.getUserId();
    if (!userId) throw new BadRequestException('User ID가 유효하지 않습니다.');
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { showLiveLounge: true, favoriteAlgorithms: true },
    });
    if (!user) throw new NotFoundException('방문자를 찾을 수 없습니다.');
    const favoriteAlgorithms = Array.isArray(user.favoriteAlgorithms)
      ? user.favoriteAlgorithms.filter(
          (item): item is string => typeof item === 'string',
        )
      : null;
    return {
      success: true,
      data: {
        showLiveLounge: user.showLiveLounge ?? true,
        favoriteAlgorithms,
      },
    };
  }

  @ApiOperation({
    summary:
      'Update current user UI preferences (Live Lounge toggle, favorite algorithms, etc.)',
  })
  @UseGuards(JwtAuthGuard)
  @Patch('preferences')
  async updateUserPreferences(
    @Body()
    body: {
      showLiveLounge?: boolean;
      favoriteAlgorithms?: string[];
    },
  ) {
    const userId = this.requestParser.getUserId();
    if (!userId) throw new BadRequestException('User ID가 유효하지 않습니다.');
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { showLiveLounge: true, favoriteAlgorithms: true },
    });
    if (!user) throw new NotFoundException('방문자를 찾을 수 없습니다.');

    const updateData: {
      showLiveLounge?: boolean;
      favoriteAlgorithms?: string[];
    } = {};

    if (typeof body?.showLiveLounge === 'boolean') {
      updateData.showLiveLounge = body.showLiveLounge;
    }

    if (body?.favoriteAlgorithms !== undefined) {
      if (!Array.isArray(body.favoriteAlgorithms)) {
        throw new BadRequestException(
          'favoriteAlgorithms는 문자열 배열이어야 합니다.',
        );
      }
      const validAlgorithms = await prisma.algorithm.findMany({
        select: { type: true },
      });
      const validTypeSet = new Set(validAlgorithms.map((algo) => algo.type));
      const seen = new Set<string>();
      const normalized: string[] = [];
      for (const raw of body.favoriteAlgorithms) {
        if (typeof raw !== 'string') continue;
        const trimmed = raw.trim();
        if (!trimmed || seen.has(trimmed) || !validTypeSet.has(trimmed)) {
          continue;
        }
        seen.add(trimmed);
        normalized.push(trimmed);
        if (normalized.length >= 50) break;
      }
      updateData.favoriteAlgorithms = normalized;
    }

    const updated =
      Object.keys(updateData).length > 0
        ? await prisma.user.update({
            where: { id: userId },
            data: updateData,
            select: { showLiveLounge: true, favoriteAlgorithms: true },
          })
        : user;

    const favoriteAlgorithms = Array.isArray(updated.favoriteAlgorithms)
      ? updated.favoriteAlgorithms.filter(
          (item): item is string => typeof item === 'string',
        )
      : null;

    return {
      success: true,
      data: {
        showLiveLounge: updated.showLiveLounge ?? true,
        favoriteAlgorithms,
      },
    };
  }

  @ApiOperation({ summary: 'Check if nickname exists' })
  @Get('check-nickname')
  async checkNickname(@Query('nickname') nickname: string) {
    if (!nickname) throw new BadRequestException('Nickname is required.');
    if (this.badWordsService.containsBadWord(nickname)) {
      throw new BadRequestException('사용할 수 없는 단어가 포함되어 있습니다.');
    }
    if (nickname.includes('관리자')) {
      return { success: true, exists: true };
    }
    const user = await prisma.user.findUnique({ where: { nickname } });
    return { success: true, exists: !!user };
  }

  @ApiOperation({ summary: 'Set nickname (only once)' })
  @UseGuards(JwtAuthGuard)
  @Post('nickname')
  async setNickname(@Body('nickname') nickname: string) {
    const userId = this.requestParser.getUserId();
    if (!userId) throw new BadRequestException('User ID가 유효하지 않습니다.');
    if (!nickname || nickname.length > 30)
      throw new BadRequestException('유효하지 않은 닉네임입니다.');
    if (this.badWordsService.containsBadWord(nickname))
      throw new BadRequestException('사용할 수 없는 단어가 포함되어 있습니다.');
    if (nickname.includes('관리자'))
      throw new BadRequestException(
        '관리자가 포함된 닉네임은 사용할 수 없습니다.',
      );

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) throw new NotFoundException('방문자를 찾을 수 없습니다.');
    if (user.nickname)
      throw new BadRequestException('이미 닉네임이 설정되어 있습니다.');

    const existing = await prisma.user.findUnique({ where: { nickname } });
    if (existing) throw new BadRequestException('이미 사용 중인 닉네임입니다.');

    await prisma.user.update({
      where: { id: userId },
      data: { nickname },
    });

    return { success: true };
  }
  @ApiOperation({ summary: 'Submit an inquiry' })
  @Post('inquiries')
  async createInquiry(@Body() body: CreateInquiryDto) {
    const userId = this.requestParser.getUserId();
    if (!userId) {
      throw new BadRequestException('방문자 ID가 존재하지 않습니다.');
    }

    if (body.type === InquiryType.CHAT_SANCTION) {
      const now = new Date();
      const activeSanction = await prisma.chatUserSanction.findFirst({
        where: {
          userId,
          type: { in: ['MUTE', 'BAN'] },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: { id: true },
      });
      if (!activeSanction) {
        throw new BadRequestException(
          '현재 적용 중인 채팅 제재 내역이 없습니다.',
        );
      }
    }

    // Check duplicate pending inquiry of the same type (BLOCK, REFUND, or CHAT_SANCTION)
    if (
      body.type === InquiryType.BLOCK ||
      body.type === InquiryType.REFUND ||
      body.type === InquiryType.CHAT_SANCTION
    ) {
      const existing = await prisma.inquiry.findFirst({
        where: {
          userId,
          type: body.type,
          OR: [{ status: 'PENDING' }, { refundStatus: 'PROPOSED' }],
        },
      });
      if (existing) {
        throw new BadRequestException(
          '이미 처리 중이거나 답변 확인 대기 중인 문의가 존재합니다.',
        );
      }
    }

    // Ensure user exists
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      throw new NotFoundException('방문자를 찾을 수 없습니다.');
    }

    const inquiry = await prisma.inquiry.create({
      data: {
        userId,
        title: body.title,
        content: body.content,
        type: body.type,
        paymentId: body.paymentId,
        refundStatus: body.type === InquiryType.REFUND ? 'PENDING' : 'NONE',
        isForBlock: body.type === InquiryType.BLOCK, // compatibility
      },
    });

    return { success: true, data: inquiry };
  }

  @ApiOperation({ summary: 'Get user inquiries' })
  @Get('inquiries')
  async getInquiries(@Query('type') type?: string) {
    const userId = this.requestParser.getUserId();
    if (!userId) {
      throw new BadRequestException('방문자 ID가 존재하지 않습니다.');
    }

    const where: any = { userId };
    if (type && type !== 'ALL') {
      where.type = type;
    }

    const inquiries = await prisma.inquiry.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    return { success: true, data: inquiries };
  }

  @ApiOperation({ summary: 'Get active notices' })
  @Get('notices')
  async getActiveNotices() {
    const now = new Date();
    const notices = await prisma.notice.findMany({
      where: {
        endsAt: {
          gt: now,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return { success: true, data: notices };
  }

  @ApiOperation({ summary: 'Confirm and execute refund' })
  @UseGuards(JwtAuthGuard)
  @Post('inquiries/:id/confirm-refund')
  async confirmRefund(@Param('id') id: string) {
    const numId = parseInt(id, 10);
    if (isNaN(numId))
      throw new BadRequestException('올바르지 않은 ID 형식입니다.');
    const userId = this.requestParser.getUserId();
    if (!userId) {
      throw new BadRequestException('방문자 ID가 존재하지 않습니다.');
    }

    const updatedInquiry = await this.refundService.confirmRefund(
      numId,
      userId,
    );
    return { success: true, data: updatedInquiry };
  }

  @ApiOperation({ summary: 'Cancel refund inquiry' })
  @UseGuards(JwtAuthGuard)
  @Post('inquiries/:id/cancel-refund')
  async cancelRefund(@Param('id') id: string) {
    const numId = parseInt(id, 10);
    if (isNaN(numId))
      throw new BadRequestException('올바르지 않은 ID 형식입니다.');
    const userId = this.requestParser.getUserId();
    if (!userId) {
      throw new BadRequestException('방문자 ID가 존재하지 않습니다.');
    }

    const inquiry = await prisma.inquiry.findFirst({
      where: { id: numId, userId },
    });
    if (!inquiry) {
      throw new NotFoundException('문의 내역을 찾을 수 없습니다.');
    }
    if (inquiry.type !== InquiryType.REFUND) {
      throw new BadRequestException('환불 문의가 아닙니다.');
    }
    if (inquiry.status !== 'PENDING' && inquiry.refundStatus !== 'PROPOSED') {
      throw new BadRequestException('취소 가능한 상태가 아닙니다.');
    }

    const updatedInquiry = await prisma.inquiry.update({
      where: { id: numId },
      data: {
        refundStatus: 'CANCELLED',
        status: 'ANSWERED',
        answeredAt: new Date(),
        answer:
          (inquiry.answer ? inquiry.answer + '\n\n' : '') +
          `[문의 취소]\n사용자가 환불 요청을 취소하였습니다.`,
      },
    });

    return { success: true, data: updatedInquiry };
  }

  @ApiOperation({ summary: 'Get user hon events' })
  @UseGuards(JwtAuthGuard)
  @Get('hon-events')
  async getHonEvents() {
    const userId = this.requestParser.getUserId();
    if (!userId) {
      throw new BadRequestException('방문자 ID가 존재하지 않습니다.');
    }

    const events = await this.honService.getHonEvents(userId);
    return { success: true, data: events };
  }

  @ApiOperation({ summary: 'Issue stateless minigame start ticket' })
  @Get('minigame/ticket')
  async issueMinigameTicket(@Query('gameType') gameType: string = 'QUIZ') {
    const issuedAt = Date.now();
    const ticket = this.honService.issueMinigameTicket(gameType, issuedAt);
    return {
      success: true,
      data: {
        ticket,
        gameType: (gameType || 'QUIZ').toUpperCase(),
        issuedAt,
      },
    };
  }

  @ApiOperation({ summary: 'Get daily minigame reward status (KST)' })
  @UseGuards(JwtAuthGuard)
  @Get('minigame/status')
  async getMinigameStatus() {
    const userId = this.requestParser.getUserId();
    if (!userId) {
      throw new BadRequestException('방문자 ID가 존재하지 않습니다.');
    }

    const status = await this.honService.getMinigameStatus(userId);
    return { success: true, data: status };
  }

  @ApiOperation({
    summary:
      'Claim daily 10 HON minigame reward and +30 HON 4-game all-clear bonus (KST)',
  })
  @UseGuards(JwtAuthGuard)
  @Post('minigame/claim')
  async claimMinigameReward(
    @Body('gameType') gameType: MinigameType,
    @Body('ticket') ticket?: string,
    @Body('clearedGames') clearedGames?: MinigameType[],
  ) {
    const userId = this.requestParser.getUserId();
    if (!userId) {
      throw new BadRequestException('방문자 ID가 존재하지 않습니다.');
    }

    const result = await this.honService.claimMinigameReward(
      userId,
      gameType,
      ticket,
      clearedGames,
    );
    return { success: true, data: result };
  }

  @ApiOperation({ summary: 'Report a nickname' })
  @UseGuards(JwtAuthGuard)
  @Post('nickname-report')
  async reportNickname(
    @Body('targetNickname') targetNickname: string,
    @Body('reason') reason?: string,
  ) {
    const reporterId = this.requestParser.getUserId();
    if (!reporterId) throw new BadRequestException('User ID is required.');
    if (!targetNickname)
      throw new BadRequestException('Target nickname is required.');

    const targetUser = await prisma.user.findUnique({
      where: { nickname: targetNickname },
    });
    if (!targetUser)
      throw new NotFoundException('해당 닉네임을 찾을 수 없습니다.');

    await prisma.nicknameReport.create({
      data: {
        targetNickname,
        reporterId,
        reason: reason || null,
      },
    });

    return { success: true };
  }
  @ApiOperation({ summary: 'Get user notifications' })
  @UseGuards(JwtAuthGuard)
  @Get('notifications')
  async getNotifications() {
    const userId = this.requestParser.getUserId();
    if (!userId) throw new BadRequestException('User ID is required.');

    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    return { success: true, data: notifications };
  }

  @ApiOperation({ summary: 'Get unread notification count' })
  @UseGuards(JwtAuthGuard)
  @Get('notifications/unread-count')
  async getUnreadNotificationCount() {
    const userId = this.requestParser.getUserId();
    if (!userId) throw new BadRequestException('User ID is required.');

    const count = await prisma.notification.count({
      where: { userId, isRead: false },
    });

    return { success: true, data: { count } };
  }

  @ApiOperation({ summary: 'Mark notification as read' })
  @UseGuards(JwtAuthGuard)
  @Patch('notifications/:id/read')
  async markNotificationAsRead(@Param('id') id: string) {
    const numId = parseInt(id, 10);
    if (isNaN(numId)) throw new BadRequestException('Invalid ID');

    const userId = this.requestParser.getUserId();
    if (!userId) throw new BadRequestException('User ID is required.');

    const notification = await prisma.notification.findFirst({
      where: { id: numId, userId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    const updated = await prisma.notification.update({
      where: { id: numId },
      data: { isRead: true },
    });

    return { success: true, data: updated };
  }
  @ApiOperation({ summary: 'Get user profile' })
  @Get('profile/:userId')
  async getUserProfile(@Param('userId') targetUserId: string) {
    const user = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        nickname: true,
        avatarUrl: true,
        createdAt: true,
        profileVisibility: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const visibility = normalizeProfileVisibility(user.profileVisibility);
    const needStatsService =
      visibility.showPredictionStats ||
      visibility.showFavoriteNumbers ||
      visibility.showCommunityStats;

    const [winningPosts, profileStats] = await Promise.all([
      visibility.showCommunityStats
        ? prisma.post.findMany({
            where: {
              userId: targetUserId,
              lottoRank: { not: null, lte: 5 },
              isDeleted: false,
              isBlocked: false,
            },
            select: { lottoRank: true },
          })
        : Promise.resolve([] as { lottoRank: number | null }[]),
      needStatsService
        ? this.userProfileStatsService.getProfileStats(targetUserId)
        : Promise.resolve(null),
    ]);

    const winningStats = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };

    winningPosts.forEach((post) => {
      if (post.lottoRank && post.lottoRank >= 1 && post.lottoRank <= 5) {
        winningStats[post.lottoRank]++;
      }
    });

    const buckets =
      visibility.showPredictionStats && profileStats
        ? {
            all: {
              ...profileStats.buckets.all,
              favoriteNumbers: visibility.showFavoriteNumbers
                ? profileStats.buckets.all.favoriteNumbers
                : [],
            },
            prediction: {
              ...profileStats.buckets.prediction,
              favoriteNumbers: visibility.showFavoriteNumbers
                ? profileStats.buckets.prediction.favoriteNumbers
                : [],
            },
            personalAnalysis: {
              ...profileStats.buckets.personalAnalysis,
              favoriteNumbers: visibility.showFavoriteNumbers
                ? profileStats.buckets.personalAnalysis.favoriteNumbers
                : [],
            },
          }
        : null;

    const favoriteNumbers =
      visibility.showFavoriteNumbers && profileStats
        ? {
            all: profileStats.buckets.all.favoriteNumbers,
            prediction: profileStats.buckets.prediction.favoriteNumbers,
            personalAnalysis:
              profileStats.buckets.personalAnalysis.favoriteNumbers,
          }
        : null;

    return {
      success: true,
      data: {
        nickname: user.nickname,
        avatarUrl: user.avatarUrl,
        joinedAt: visibility.showJoinedAt ? user.createdAt : null,
        visibility,
        winningStats: visibility.showCommunityStats ? winningStats : null,
        buckets,
        favoriteNumbers,
        community:
          visibility.showCommunityStats && profileStats
            ? {
                postCount: profileStats.community.postCount,
                receivedLikes: profileStats.community.receivedLikes,
                verifiedWinCount: winningPosts.length,
              }
            : null,
      },
    };
  }

  @ApiOperation({ summary: 'Upload avatar image' })
  @UseGuards(JwtAuthGuard)
  @Post('avatar/upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
      },
      storage: diskStorage({
        destination: path.join(
          __dirname,
          '..',
          '..',
          '..',
          '..',
          'attachments',
        ),
        filename: (req, file, cb) => {
          const uniqueSuffix = Date.now() + '-' + crypto.randomUUID();
          const ext = path.extname(file.originalname);
          cb(null, `avatars-${uniqueSuffix}${ext}`);
        },
      }),
    }),
  )
  async uploadAvatar(@UploadedFile() file: Express.Multer.File) {
    const userId = this.requestParser.getUserId();
    if (!userId) {
      throw new BadRequestException('User ID가 유효하지 않습니다.');
    }

    if (!file) {
      throw new BadRequestException('파일이 업로드되지 않았습니다.');
    }

    if (!file.mimetype.startsWith('image/')) {
      throw new BadRequestException('이미지 파일만 업로드할 수 있습니다.');
    }

    const appUrl = process.env.APP_URL || 'http://localhost:3000';
    const imageUrl = `${appUrl}/hactto/v1/attachments/${file.filename}`;

    return {
      success: true,
      data: {
        imageUrl,
      },
    };
  }

  @ApiOperation({ summary: 'Update avatar URL' })
  @UseGuards(JwtAuthGuard)
  @Patch('avatar')
  async updateAvatar(@Body('avatarUrl') avatarUrl: string) {
    const userId = this.requestParser.getUserId();
    if (!userId) {
      throw new BadRequestException('User ID가 유효하지 않습니다.');
    }

    await prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
    });

    return { success: true };
  }
}
