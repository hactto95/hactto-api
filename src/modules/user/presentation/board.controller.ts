import {
  Controller,
  Post,
  Get,
  Delete,
  Patch,
  Param,
  Body,
  Query,
  Res,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
  UseGuards,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { prisma } from '../../../libs/prisma';
import { RequestParser } from '../../../common/utils/request-parser';
import {
  CreatePostDto,
  ReportPostDto,
  UpdatePostDto,
} from './dtos/requests/board-requests.dto';
import { BoardCategory } from '../../../generated/prisma/client';
import { UseInterceptors, UploadedFile } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as fs from 'fs';
import * as path from 'path';
import {
  LottoOcrService,
  WinningLineInfo,
} from '../application/lotto-ocr.service';
import {
  PostArchiveLinkService,
  parsePredictionNumbers,
} from '../application/post-archive-link.service';
import {
  extractPlainTextFromHtml,
  sanitizeBoardHtml,
} from '../application/board-html-sanitizer';
import { RedisService } from '../../../helpers/redis/application/redis.service';
import {
  AI_POST_TYPES,
  WeeklyKnowhowMetadata,
  buildYoutubeShortsUrl,
  formatWeatherSummary,
} from '../../lottery-analysis/domain/types/ai-post-metadata.types';

const USER_AUTHOR_SELECT = {
  id: true,
  nickname: true,
  avatarUrl: true,
  equippedBadgeKey: true,
} as const;

@ApiTags('- Board')
@Controller('user/board')
export class BoardController {
  private readonly logger = new Logger(BoardController.name);
  private static readonly HIGHLIGHTS_CACHE_KEY = 'board:highlights:v1';
  private static readonly HIGHLIGHTS_CACHE_TTL = 60;
  private readonly winningNumberCache = new Map<
    number,
    { numbers: number[]; bonusNumber: number }
  >();

  private async getWinningNumberCached(
    episode: number,
  ): Promise<{ numbers: number[]; bonusNumber: number } | null> {
    const cached = this.winningNumberCache.get(episode);
    if (cached) return cached;

    const row = await prisma.winningNumber.findUnique({
      where: { episode },
    });
    if (!row) {
      // Positive-only caching: never cache null so Saturday draw updates take effect immediately
      return null;
    }

    const entry = {
      numbers: [
        row.lt1WnNo,
        row.lt2WnNo,
        row.lt3WnNo,
        row.lt4WnNo,
        row.lt5WnNo,
        row.lt6WnNo,
      ],
      bonusNumber: row.ltBnsWnNo,
    };
    this.winningNumberCache.set(episode, entry);
    return entry;
  }

  private async invalidateHighlightsCache(): Promise<void> {
    try {
      await this.redisService.del(BoardController.HIGHLIGHTS_CACHE_KEY);
    } catch (err) {
      this.logger.warn('Failed to invalidate board highlights cache:', err);
    }
  }

  constructor(
    private readonly requestParser: RequestParser,
    private readonly lottoOcrService: LottoOcrService,
    private readonly redisService: RedisService,
    private readonly postArchiveLinkService: PostArchiveLinkService,
  ) {}

  @ApiOperation({ summary: 'Get posts with pagination and category filter' })
  @Get()
  async getPosts(
    @Query('category') category?: BoardCategory | 'ALL',
    @Query('sort') sort: 'latest' | 'likes' | 'views' = 'latest',
    @Query('rank') rank?: string,
    @Query('round') round?: string,
    @Query('query') query?: string,
    @Query('target') target?: 'all' | 'title' | 'content' | 'author',
    @Query('page') pageStr: string = '1',
    @Query('limit') limitStr: string = '15',
    @Query('aiOnly') aiOnly?: string,
    @Query('myPosts') myPosts?: string,
    @Res({ passthrough: true }) res?: Response,
  ) {
    const page = Math.max(1, parseInt(pageStr, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(limitStr, 10) || 15));
    const skip = (page - 1) * limit;

    const where: any = {
      isDeleted: false,
      isBlocked: false,
    };
    if (myPosts === 'true') {
      res?.setHeader('Cache-Control', 'private, no-store');
      let userId: string | undefined;
      try {
        userId = this.requestParser.getUserId();
      } catch {
        userId = undefined;
      }
      if (!userId) {
        throw new UnauthorizedException(
          '내 게시글을 조회하려면 로그인이 필요합니다.',
        );
      }
      where.userId = userId;
    }
    if (category && category !== 'ALL') {
      where.category = category;
      if (category === BoardCategory.WINNING) {
        if (rank) {
          where.lottoRank = parseInt(rank, 10);
        }
        if (round) {
          where.lottoRound = parseInt(round, 10);
        }
      }
    }
    if (aiOnly === 'true') {
      where.isAi = true;
    }

    if (query) {
      const q = query.trim();
      if (q) {
        if (target === 'title') {
          where.title = { contains: q };
        } else if (target === 'content') {
          where.content = { contains: q };
        } else if (target === 'author') {
          where.user = { nickname: { contains: q } };
        } else {
          where.OR = [
            { title: { contains: q } },
            { content: { contains: q } },
            { user: { nickname: { contains: q } } },
          ];
        }
      }
    }

    const orderBy: any =
      sort === 'likes'
        ? { likes: { _count: 'desc' } }
        : sort === 'views'
          ? [{ viewCount: 'desc' }, { createdAt: 'desc' }]
          : { createdAt: 'desc' };

    try {
      const [posts, total] = await Promise.all([
        prisma.post.findMany({
          where,
          orderBy,
          skip,
          take: limit,
          include: {
            user: { select: USER_AUTHOR_SELECT },
            _count: {
              select: { likes: true, comments: true, archiveLinks: true },
            },
            attachments: true,
            archiveLinks: {
              take: 1,
              orderBy: { id: 'asc' },
              select: { episode: true, numbers: true },
            },
          },
        }),
        prisma.post.count({ where }),
      ]);

      const normalized = posts.map((post: any) => {
        const firstLink = Array.isArray(post.archiveLinks)
          ? post.archiveLinks[0]
          : null;
        const parsedNumbers = firstLink
          ? parsePredictionNumbers(firstLink.numbers)
          : [];
        const rest = { ...post };
        delete rest.archiveLinks;
        delete rest.lottoIdentifier;
        return {
          ...rest,
          archivePreview:
            firstLink && parsedNumbers.length >= 6
              ? {
                  episode: firstLink.episode,
                  numbers: parsedNumbers.slice(0, 6),
                }
              : null,
        };
      });

      return {
        success: true,
        data: normalized,
        meta: { total, page, limit },
      };
    } catch (err: any) {
      this.logger.error('Failed to get posts:', err);
      throw err;
    }
  }

  @ApiOperation({
    summary: 'Get cached board highlights for sidebar and dashboard',
  })
  @Get('highlights')
  async getHighlights() {
    try {
      const cached = await this.redisService.get(
        BoardController.HIGHLIGHTS_CACHE_KEY,
      );
      if (cached) {
        return { success: true, data: JSON.parse(cached) };
      }
    } catch (err) {
      this.logger.warn('Failed to read board highlights cache:', err);
    }

    const activeWhere = { isDeleted: false, isBlocked: false };
    const summarySelect = {
      id: true,
      category: true,
      title: true,
      imageUrl: true,
      lottoRank: true,
      lottoRound: true,
      verificationType: true,
      viewCount: true,
      createdAt: true,
      isAi: true,
      isAdmin: true,
      aiPostType: true,
      user: { select: USER_AUTHOR_SELECT },
      _count: { select: { likes: true, comments: true, archiveLinks: true } },
      attachments: { take: 1, select: { id: true, imageUrl: true } },
    };

    const [hotPosts, latestAiPosts, recentWinnings, groupedCounts] =
      await Promise.all([
        prisma.post.findMany({
          where: activeWhere,
          orderBy: [
            { likes: { _count: 'desc' } },
            { viewCount: 'desc' },
            { createdAt: 'desc' },
          ],
          take: 5,
          select: summarySelect,
        }),
        prisma.post.findMany({
          where: { ...activeWhere, isAi: true },
          orderBy: { createdAt: 'desc' },
          take: 3,
          select: summarySelect,
        }),
        prisma.post.findMany({
          where: { ...activeWhere, category: BoardCategory.WINNING },
          orderBy: { createdAt: 'desc' },
          take: 4,
          select: summarySelect,
        }),
        prisma.post.groupBy({
          by: ['category'],
          where: activeWhere,
          _count: { _all: true },
        }),
      ]);

    const categoryCounts = { ALL: 0, FREE: 0, KNOWHOW: 0, WINNING: 0 };
    for (const row of groupedCounts) {
      const cnt = row._count._all;
      if (row.category in categoryCounts) {
        categoryCounts[row.category as keyof typeof categoryCounts] = cnt;
      }
      categoryCounts.ALL += cnt;
    }

    const payload = {
      hotPosts,
      latestAiPosts,
      recentWinnings,
      categoryCounts,
    };

    try {
      await this.redisService.set(
        BoardController.HIGHLIGHTS_CACHE_KEY,
        JSON.stringify(payload),
        BoardController.HIGHLIGHTS_CACHE_TTL,
      );
    } catch (err) {
      this.logger.warn('Failed to write board highlights cache:', err);
    }

    return { success: true, data: payload };
  }

  private isBotOrPrefetchRequest(): boolean {
    try {
      const headers = (this.requestParser.getHeaders() || {}) as Record<
        string,
        string | string[] | undefined
      >;
      const purpose = String(
        headers['purpose'] ||
          headers['sec-purpose'] ||
          headers['x-purpose'] ||
          headers['x-moz'] ||
          '',
      ).toLowerCase();
      if (
        purpose.includes('prefetch') ||
        purpose.includes('preview') ||
        headers['next-router-prefetch']
      ) {
        return true;
      }

      const ua = String(headers['user-agent'] || '').toLowerCase();
      if (
        /(bot|crawler|spider|kakaotalk-scrap|slackbot|facebookexternalhit|twitterbot|discordbot|whatsapp|line-poker)/i.test(
          ua,
        )
      ) {
        return true;
      }
    } catch {
      // Ignore header parsing error
    }
    return false;
  }

  @ApiOperation({ summary: 'Get single post details' })
  @Get(':id')
  async getPost(@Param('id') id: string) {
    const numId = parseInt(id, 10);
    if (isNaN(numId)) {
      throw new BadRequestException('올바르지 않은 ID 형식입니다.');
    }

    let userId: string | undefined = undefined;
    try {
      userId = this.requestParser.getUserId();
    } catch (e) {
      console.error(e);
    }

    const post = await prisma.post.findUnique({
      where: { id: numId },
      include: {
        user: { select: USER_AUTHOR_SELECT },
        _count: { select: { likes: true, comments: true, archiveLinks: true } },
        attachments: true,
        archiveLinks: { orderBy: { id: 'asc' } },
        comments: {
          orderBy: { createdAt: 'desc' },
          include: {
            user: { select: USER_AUTHOR_SELECT },
            _count: { select: { likes: true } },
            likes: userId ? { where: { userId } } : false,
          },
        },
        likes: userId ? { where: { userId } } : false,
      },
    });

    if (!post) {
      throw new NotFoundException('게시글을 찾을 수 없습니다.');
    }

    let currentViewCount = post.viewCount ?? 0;
    const isAuthor = Boolean(userId && post.userId === userId);

    if (!isAuthor && !this.isBotOrPrefetchRequest()) {
      try {
        let viewerKey: string | null = userId ? `user:${userId}` : null;
        if (!viewerKey) {
          try {
            const ip = this.requestParser.getIpOrThrow();
            if (ip) viewerKey = `ip:${ip}`;
          } catch {
            viewerKey = null;
          }
        }

        if (viewerKey) {
          const redisKey = `board:post:view:${numId}:${viewerKey}`;
          const isFirstView = await this.redisService.setNx(
            redisKey,
            '1',
            86400,
          );
          if (isFirstView) {
            await prisma.$executeRaw`UPDATE post SET view_count = view_count + 1 WHERE id = ${numId}`;
            currentViewCount += 1;
          }
        }
      } catch (err) {
        this.logger.warn(
          `Failed to increment view count for post ${numId}:`,
          err,
        );
      }
    }

    const isLiked = post.likes && post.likes.length > 0;
    const comments = post.comments.map((c) => ({
      ...c,
      isLiked: c.likes && c.likes.length > 0,
      likes: undefined,
    }));

    // Unidirectional Read-through: enrich missing youtubeVideoId or corrupted [object Object] weather summaries
    let resolvedAiMetadata = post.aiMetadata;
    if (post.aiPostType === AI_POST_TYPES.WEEKLY_KNOWHOW && post.aiMetadata) {
      try {
        const parsed = JSON.parse(post.aiMetadata) as WeeklyKnowhowMetadata;
        const ws = parsed?.weatherSimilarity;
        const needsYoutubeEnrich = Boolean(ws && !ws.youtubeVideoId);
        const needsWeatherRepair = Boolean(
          ws &&
          (!ws.todayWeather ||
            ws.todayWeather === '[object Object]' ||
            typeof ws.todayWeather !== 'string' ||
            !ws.matchedWeather ||
            ws.matchedWeather === '[object Object]' ||
            typeof ws.matchedWeather !== 'string'),
        );
        if (
          ws &&
          ws.satShortsJobId &&
          (needsYoutubeEnrich || needsWeatherRepair)
        ) {
          const satJob = await prisma.youtubeShortsJob.findUnique({
            where: { id: ws.satShortsJobId },
            select: {
              youtubeVideoId: true,
              manifestJson: needsWeatherRepair,
            },
          });
          let mutated = false;
          if (needsYoutubeEnrich && satJob?.youtubeVideoId) {
            ws.youtubeVideoId = satJob.youtubeVideoId;
            ws.youtubeShortsUrl = buildYoutubeShortsUrl(satJob.youtubeVideoId);
            mutated = true;
          }
          if (needsWeatherRepair && satJob?.manifestJson) {
            const manifest = JSON.parse(satJob.manifestJson) as {
              weather?: { todayWeather?: unknown; matchedWeather?: unknown };
            };
            const formattedToday = formatWeatherSummary(
              manifest?.weather?.todayWeather,
            );
            const formattedMatched = formatWeatherSummary(
              manifest?.weather?.matchedWeather,
            );
            if (formattedToday) {
              ws.todayWeather = formattedToday;
              mutated = true;
            }
            if (formattedMatched) {
              ws.matchedWeather = formattedMatched;
              mutated = true;
            }
          }
          if (mutated) {
            resolvedAiMetadata = JSON.stringify(parsed);
          }
        }
      } catch {
        // Keep original aiMetadata string if malformed
      }
    }

    const enrichedArchiveLinks =
      await this.postArchiveLinkService.enrichWithMatchResults(
        post.archiveLinks ?? [],
      );

    let winningLines: WinningLineInfo[] = [];
    if (
      post.category === BoardCategory.WINNING &&
      post.lottoIdentifier &&
      post.verificationType !== 'ONLINE_OCR'
    ) {
      try {
        const parsed = LottoOcrService.parseQrGamesFromIdentifier(
          post.lottoIdentifier,
        );
        if (parsed) {
          const winningInfo = await this.getWinningNumberCached(parsed.episode);
          if (winningInfo) {
            winningLines = LottoOcrService.computeWinningLines(
              parsed.games,
              winningInfo.numbers,
              winningInfo.bonusNumber,
            );
          } else {
            this.logger.warn(
              `[BoardController] WinningNumber not found for episode=${parsed.episode} (postId=${post.id})`,
            );
          }
        }
      } catch (err) {
        this.logger.warn(
          `[BoardController] Failed to derive winningLines for postId=${post.id}:`,
          err,
        );
      }
    }

    return {
      success: true,
      data: {
        ...post,
        lottoIdentifier: undefined,
        winningLines,
        contentFormat: post.contentFormat ?? 'PLAIN',
        archiveLinks: enrichedArchiveLinks,
        aiMetadata: resolvedAiMetadata,
        viewCount: currentViewCount,
        isLiked,
        likes: undefined,
        comments,
      },
    };
  }

  @ApiOperation({ summary: 'Toggle post like' })
  @UseGuards(JwtAuthGuard)
  @Post(':id/like')
  async toggleLike(@Param('id') id: string) {
    const numId = parseInt(id, 10);
    if (isNaN(numId))
      throw new BadRequestException('올바르지 않은 ID 형식입니다.');
    const userId = this.requestParser.getUserId();
    if (!userId)
      throw new UnauthorizedException('방문자 ID가 유효하지 않습니다.');

    const existing = await prisma.postLike.findUnique({
      where: { postId_userId: { postId: numId, userId } },
    });

    if (existing) {
      await prisma.postLike.delete({
        where: { postId_userId: { postId: numId, userId } },
      });
      return { success: true, liked: false };
    } else {
      await prisma.postLike.create({ data: { postId: numId, userId } });
      return { success: true, liked: true };
    }
  }

  @ApiOperation({ summary: 'Create comment' })
  @UseGuards(JwtAuthGuard)
  @Post(':id/comments')
  async createComment(
    @Param('id') id: string,
    @Body('content') content: string,
  ) {
    const numId = parseInt(id, 10);
    if (isNaN(numId))
      throw new BadRequestException('올바르지 않은 ID 형식입니다.');
    if (!content) throw new BadRequestException('내용이 필요합니다.');

    const userId = this.requestParser.getUserId();
    if (!userId)
      throw new UnauthorizedException('방문자 ID가 유효하지 않습니다.');

    const masterKey = this.requestParser.getMasterKey();
    let isAdmin = false;
    if (masterKey) {
      let ip = 'unknown';
      try {
        ip = this.requestParser.getIpOrThrow();
      } catch {}
      const rawUa = this.requestParser.getHeaders?.('user-agent');
      const userAgent = Array.isArray(rawUa)
        ? rawUa[0]
        : (rawUa as string | undefined);
      isAdmin = await this.redisService.validateMasterKey(masterKey, {
        ip,
        userId,
        userAgent,
      });
    }

    const comment = await prisma.postComment.create({
      data: {
        postId: numId,
        userId,
        content,
        isAdmin,
      },
      include: {
        user: { select: USER_AUTHOR_SELECT },
      },
    });
    return { success: true, data: comment };
  }

  @ApiOperation({ summary: 'Delete comment' })
  @UseGuards(JwtAuthGuard)
  @Delete(':id/comments/:commentId')
  async deleteComment(
    @Param('id') id: string,
    @Param('commentId') commentId: string,
  ) {
    const numId = parseInt(id, 10);
    const numCommentId = parseInt(commentId, 10);
    if (isNaN(numId) || isNaN(numCommentId))
      throw new BadRequestException('Invalid ID');

    const userId = this.requestParser.getUserId();
    if (!userId)
      throw new UnauthorizedException('방문자 ID가 유효하지 않습니다.');

    const comment = await prisma.postComment.findUnique({
      where: { id: numCommentId },
    });
    if (!comment) throw new NotFoundException('댓글이 존재하지 않습니다.');
    if (comment.userId !== userId)
      throw new UnauthorizedException('삭제 권한이 없습니다.');

    await prisma.postComment.delete({ where: { id: numCommentId } });
    return { success: true };
  }

  @ApiOperation({ summary: 'Toggle comment like' })
  @UseGuards(JwtAuthGuard)
  @Post(':id/comments/:commentId/like')
  async toggleCommentLike(
    @Param('id') id: string,
    @Param('commentId') commentId: string,
  ) {
    const numCommentId = parseInt(commentId, 10);
    if (isNaN(numCommentId)) throw new BadRequestException('Invalid ID');

    const userId = this.requestParser.getUserId();
    if (!userId)
      throw new UnauthorizedException('방문자 ID가 유효하지 않습니다.');

    const existing = await prisma.commentLike.findUnique({
      where: { commentId_userId: { commentId: numCommentId, userId } },
    });

    if (existing) {
      await prisma.commentLike.delete({
        where: { commentId_userId: { commentId: numCommentId, userId } },
      });
      return { success: true, liked: false };
    } else {
      await prisma.commentLike.create({
        data: { commentId: numCommentId, userId },
      });
      return { success: true, liked: true };
    }
  }

  @ApiOperation({ summary: 'Report comment' })
  @UseGuards(JwtAuthGuard)
  @Post(':id/comments/:commentId/report')
  async reportComment(
    @Param('id') id: string,
    @Param('commentId') commentId: string,
    @Body('reason') reason: string,
  ) {
    const numCommentId = parseInt(commentId, 10);
    if (isNaN(numCommentId)) throw new BadRequestException('Invalid ID');
    if (!reason) throw new BadRequestException('사유를 입력해주세요.');

    const userId = this.requestParser.getUserId();
    if (!userId)
      throw new UnauthorizedException('방문자 ID가 유효하지 않습니다.');

    await prisma.commentReport.create({
      data: {
        commentId: numCommentId,
        userId,
        reason,
      },
    });

    return { success: true };
  }

  @ApiOperation({ summary: 'Create a post' })
  @UseGuards(JwtAuthGuard)
  @Post()
  async createPost(@Body() body: CreatePostDto) {
    const userId = this.requestParser.getUserId();
    if (!userId) {
      throw new BadRequestException('방문자 ID가 존재하지 않습니다.');
    }

    // Ensure user exists in DB
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('회원 정보를 찾을 수 없습니다.');
    }

    if (body.category === BoardCategory.WINNING && !body.imageUrl) {
      throw new BadRequestException(
        '당첨 카테고리에는 인증 사진 첨부가 필수입니다.',
      );
    }

    const masterKey = this.requestParser.getMasterKey();
    let isAdmin = false;
    if (masterKey) {
      let ip = 'unknown';
      try {
        ip = this.requestParser.getIpOrThrow();
      } catch {}
      const rawUa = this.requestParser.getHeaders?.('user-agent');
      const userAgent = Array.isArray(rawUa)
        ? rawUa[0]
        : (rawUa as string | undefined);
      isAdmin = await this.redisService.validateMasterKey(masterKey, {
        ip,
        userId,
        userAgent,
      });
    }

    const contentFormat = body.contentFormat === 'HTML' ? 'HTML' : 'PLAIN';
    let finalContent = body.content;
    if (contentFormat === 'HTML') {
      finalContent = sanitizeBoardHtml(body.content);
      const plainText = extractPlainTextFromHtml(finalContent);
      if (!plainText && !/<img\b/i.test(finalContent)) {
        throw new BadRequestException('내용을 입력해주세요.');
      }
    }

    const archiveSnapshots = body.archiveLinks?.length
      ? await this.postArchiveLinkService.resolveNewArchiveSnapshots(
          userId,
          body.archiveLinks,
        )
      : [];

    const post = await prisma.post.create({
      data: {
        userId,
        category: body.category,
        title: body.title,
        content: finalContent,
        contentFormat,
        imageUrl: body.imageUrl,
        originalFileName: body.originalFileName ?? null,
        isAdmin,
        lottoRank:
          body.category === BoardCategory.WINNING ? body.lottoRank : null,
        lottoRound:
          body.category === BoardCategory.WINNING ? body.lottoRound : null,
        lottoIdentifier:
          body.category === BoardCategory.WINNING ? body.lottoIdentifier : null,
        verificationType:
          body.category === BoardCategory.WINNING
            ? (body.verificationType ?? 'QR')
            : null,
        attachments: body.attachments?.length
          ? {
              create: body.attachments.map((att: any) => ({
                imageUrl: att.imageUrl,
                originalFileName: att.originalFileName ?? null,
              })),
            }
          : undefined,
        archiveLinks: archiveSnapshots.length
          ? {
              create: archiveSnapshots,
            }
          : undefined,
      },
      include: {
        user: { select: USER_AUTHOR_SELECT },
        attachments: true,
        archiveLinks: { orderBy: { id: 'asc' } },
        _count: { select: { likes: true, comments: true } },
      },
    });

    const enrichedArchiveLinks =
      await this.postArchiveLinkService.enrichWithMatchResults(
        post.archiveLinks ?? [],
      );

    await this.invalidateHighlightsCache();

    return {
      success: true,
      data: {
        ...post,
        archiveLinks: enrichedArchiveLinks,
      },
    };
  }

  @ApiOperation({ summary: 'Update a post' })
  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  async updatePost(@Param('id') id: string, @Body() body: UpdatePostDto) {
    const numId = parseInt(id, 10);
    if (isNaN(numId)) {
      throw new BadRequestException('올바르지 않은 ID 형식입니다.');
    }

    const userId = this.requestParser.getUserId();
    const masterKey = this.requestParser.getMasterKey();

    const post = await prisma.post.findUnique({
      where: { id: numId },
      include: { archiveLinks: { orderBy: { id: 'asc' } } },
    });
    if (!post) {
      throw new NotFoundException('게시글을 찾을 수 없습니다.');
    }

    let isAdmin = false;
    if (masterKey) {
      let ip = 'unknown';
      try {
        ip = this.requestParser.getIpOrThrow();
      } catch {}
      const rawUa = this.requestParser.getHeaders?.('user-agent');
      const userAgent = Array.isArray(rawUa)
        ? rawUa[0]
        : (rawUa as string | undefined);
      isAdmin = await this.redisService.validateMasterKey(masterKey, {
        ip,
        userId,
        userAgent,
      });
    }

    if (post.userId !== userId && !isAdmin) {
      throw new BadRequestException('본인의 게시글만 수정할 수 있습니다.');
    }

    if (post.isAdmin && !isAdmin) {
      throw new BadRequestException(
        '관리자가 작성한 게시글은 관리자만 수정할 수 있습니다.',
      );
    }

    const nextContentFormat =
      body.contentFormat ?? (post.contentFormat === 'HTML' ? 'HTML' : 'PLAIN');
    let nextContent = post.content;
    if (body.content !== undefined) {
      if (nextContentFormat === 'HTML') {
        nextContent = sanitizeBoardHtml(body.content);
        const plainText = extractPlainTextFromHtml(nextContent);
        if (!plainText && !/<img\b/i.test(nextContent)) {
          throw new BadRequestException('내용을 입력해주세요.');
        }
      } else {
        nextContent = body.content;
      }
    }

    let archiveLinksUpdate:
      | {
          deleteMany?: { id: { in: number[] } };
          create?: any[];
        }
      | undefined;

    if (
      body.keepArchiveLinkIds !== undefined ||
      body.addArchiveLinks !== undefined
    ) {
      const diff = await this.postArchiveLinkService.buildUpdateDiff(
        userId ?? post.userId,
        post.archiveLinks ?? [],
        body.keepArchiveLinkIds,
        body.addArchiveLinks,
      );
      if (diff.deleteIds.length > 0 || diff.createSnapshots.length > 0) {
        archiveLinksUpdate = {
          ...(diff.deleteIds.length > 0
            ? { deleteMany: { id: { in: diff.deleteIds } } }
            : {}),
          ...(diff.createSnapshots.length > 0
            ? { create: diff.createSnapshots }
            : {}),
        };
      }
    }

    const updatedPost = await prisma.post.update({
      where: { id: numId },
      data: {
        title: body.title !== undefined ? body.title : post.title,
        content: nextContent,
        contentFormat: nextContentFormat,
        imageUrl: body.imageUrl !== undefined ? body.imageUrl : post.imageUrl,
        originalFileName:
          body.imageUrl === null
            ? null
            : body.originalFileName !== undefined
              ? body.originalFileName
              : post.originalFileName,
        ...(body.attachments !== undefined && {
          attachments: {
            deleteMany: {},
            create: body.attachments.map((att: any) => ({
              imageUrl: att.imageUrl,
              originalFileName: att.originalFileName ?? null,
            })),
          },
        }),
        ...(archiveLinksUpdate && {
          archiveLinks: archiveLinksUpdate,
        }),
      },
      include: {
        user: { select: USER_AUTHOR_SELECT },
        attachments: true,
        archiveLinks: { orderBy: { id: 'asc' } },
        _count: { select: { likes: true, comments: true } },
      },
    });

    const enrichedArchiveLinks =
      await this.postArchiveLinkService.enrichWithMatchResults(
        updatedPost.archiveLinks ?? [],
      );

    await this.invalidateHighlightsCache();

    return {
      success: true,
      data: {
        ...updatedPost,
        archiveLinks: enrichedArchiveLinks,
      },
    };
  }

  @ApiOperation({ summary: 'Delete a post' })
  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async deletePost(@Param('id') id: string) {
    const numId = parseInt(id, 10);
    if (isNaN(numId)) {
      throw new BadRequestException('올바르지 않은 ID 형식입니다.');
    }

    const userId = this.requestParser.getUserId();
    const masterKey = this.requestParser.getMasterKey();

    const post = await prisma.post.findUnique({ where: { id: numId } });
    if (!post) {
      throw new NotFoundException('게시글을 찾을 수 없습니다.');
    }

    // Check if owner or admin
    let isAdmin = false;
    if (masterKey) {
      // Basic check or check masterkey validation
      isAdmin = true;
    }

    if (post.userId !== userId && !isAdmin) {
      throw new BadRequestException('본인의 게시글만 삭제할 수 있습니다.');
    }

    if (post.isAdmin && !isAdmin) {
      throw new BadRequestException(
        '관리자가 작성한 게시글은 관리자만 삭제할 수 있습니다.',
      );
    }

    if (post.imageUrl) {
      try {
        const url = new URL(post.imageUrl);
        const filename = path.basename(url.pathname);
        const filePath = path.join(
          __dirname,
          '..',
          '..',
          '..',
          '..',
          'attachments',
          filename,
        );
        if (fs.existsSync(filePath)) {
          await fs.promises.unlink(filePath);
        }
        const privateOriginalPath =
          LottoOcrService.getPrivateOriginalPath(filename);
        if (fs.existsSync(privateOriginalPath)) {
          await fs.promises.unlink(privateOriginalPath);
        }
      } catch (err) {
        console.error('Failed to delete local object when deleting post:', err);
      }
    }

    await prisma.post.delete({ where: { id: numId } });
    await this.invalidateHighlightsCache();
    return { success: true };
  }

  @ApiOperation({ summary: 'Report a post' })
  @UseGuards(JwtAuthGuard)
  @Post(':id/report')
  async reportPost(@Param('id') id: string, @Body() body: ReportPostDto) {
    const numId = parseInt(id, 10);
    if (isNaN(numId)) {
      throw new BadRequestException('올바르지 않은 ID 형식입니다.');
    }

    const userId = this.requestParser.getUserId();
    if (!userId) {
      throw new BadRequestException('방문자 ID가 존재하지 않습니다.');
    }

    const post = await prisma.post.findUnique({ where: { id: numId } });
    if (!post) {
      throw new NotFoundException('게시글을 찾을 수 없습니다.');
    }

    // Prevent duplicate report
    const existing = await prisma.postReport.findFirst({
      where: {
        postId: numId,
        userId,
      },
    });

    if (existing) {
      throw new BadRequestException('이미 이 게시글을 신고하셨습니다.');
    }

    const report = await prisma.postReport.create({
      data: {
        postId: numId,
        userId,
        reason: body.reason,
      },
    });

    return { success: true, data: report };
  }

  @ApiOperation({ summary: 'Upload file for board' })
  @UseGuards(JwtAuthGuard)
  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 15 * 1024 * 1024, // 15MB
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
          // Decode filename from latin1 (multer default) to utf8
          file.originalname = Buffer.from(file.originalname, 'latin1').toString(
            'utf8',
          );
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          const safeFilename = file.originalname.replace(
            /[^a-zA-Z0-9.\-_가-힣ㄱ-ㅎㅏ-ㅣ]/g,
            '_',
          );
          cb(null, `${uniqueSuffix}-${safeFilename}`);
        },
      }),
    }),
  )
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('파일이 업로드되지 않았습니다.');
    }

    const appUrl = process.env.APP_URL || 'http://localhost:3000';
    const imageUrl = `${appUrl}/hactto/v1/attachments/${file.filename}`;

    return {
      success: true,
      data: {
        imageUrl,
        originalFilename: file.originalname,
      },
    };
  }

  @ApiOperation({ summary: 'Analyze Lotto Image for Winning Rank' })
  @UseGuards(JwtAuthGuard)
  @Post('analyze-lotto')
  async analyzeLotto(@Body('imageUrl') imageUrl: string) {
    if (!imageUrl) {
      throw new BadRequestException('이미지 URL이 필요합니다.');
    }
    const result = await this.lottoOcrService.analyzeLottoImage(imageUrl);

    // 중복 로또 용지 검사 로직
    if (result.lottoIdentifier) {
      const existing = await prisma.post.findUnique({
        where: { lottoIdentifier: result.lottoIdentifier },
      });
      if (existing) {
        throw new BadRequestException(
          '이미 인증된 로또 용지입니다. 중복 인증은 불가합니다.',
        );
      }
    }

    return { success: true, data: result };
  }
}
