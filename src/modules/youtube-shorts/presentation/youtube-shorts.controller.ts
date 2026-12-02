import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Headers,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Admin } from '../../../common/decorators/admin.decorator';
import { prisma } from '../../../libs/prisma';
import {
  ShortsDayType,
  ShortsJobStatus,
} from '../../../generated/prisma/client';
import { GenerateShortsJobCommand } from '../application/commands/generate-shorts-job.command';
import { GithubActionsDispatcherService } from '../infrastructure/services/github-actions-dispatcher.service';
import {
  GoogleTtsService,
  SHORTS_FPS,
} from '../infrastructure/services/google-tts.service';
import { SHORTS_LEGAL_DISCLAIMER } from '../../../common/services/gemini.service';
import { sanitizeTriviaNarrationForTts } from '../domain/constants/lotto-trivia.constants';

@ApiTags('- YouTube Shorts Automation')
@Controller()
export class YoutubeShortsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly dispatcherService: GithubActionsDispatcherService,
    private readonly googleTtsService: GoogleTtsService,
  ) {}

  @ApiOperation({ summary: '[Admin] 화/금/일 YouTube 숏츠 에피소드 목록 조회' })
  @Admin()
  @Get('manager/youtube-shorts')
  async listShortsJobs() {
    const [latestWinning, jobs] = await Promise.all([
      prisma.winningNumber.findFirst({
        where: { isDrawn: true },
        orderBy: { episode: 'desc' },
      }),
      prisma.youtubeShortsJob.findMany({
        orderBy: { createdAt: 'desc' },
        take: 30,
        select: {
          id: true,
          episode: true,
          dayType: true,
          status: true,
          title: true,
          description: true,
          tags: true,
          triviaId: true,
          triviaCycle: true,
          totalFrames: true,
          githubRunId: true,
          youtubeVideoId: true,
          errorMessage: true,
          scheduledUploadAt: true,
          dispatchedAt: true,
          uploadedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    return {
      success: true,
      data: {
        latestDrawnEpisode: latestWinning?.episode || null,
        jobs,
      },
    };
  }

  @ApiOperation({
    summary:
      '[Admin] 특정 YouTube 숏츠 상세 및 @remotion/player 매니페스트 조회',
  })
  @Admin()
  @Get('manager/youtube-shorts/:id')
  async getShortsJobDetail(@Param('id') id: string) {
    const job = await prisma.youtubeShortsJob.findUnique({
      where: { id },
    });

    if (!job) {
      throw new NotFoundException('해당 숏츠 에피소드를 찾을 수 없습니다.');
    }

    let manifest = null;
    try {
      manifest = JSON.parse(job.manifestJson);
    } catch {
      manifest = null;
    }

    return {
      success: true,
      data: {
        ...job,
        manifest,
      },
    };
  }

  @ApiOperation({
    summary: '[Admin] 화/금/일 YouTube 숏츠 에피소드 수동/즉시 생성',
  })
  @Admin()
  @Post('manager/youtube-shorts/generate')
  async generateShortsJob(
    @Body()
    body: {
      dayType: ShortsDayType;
      episode?: number;
      force?: boolean;
    },
  ) {
    const validTypes: ShortsDayType[] = [
      ShortsDayType.MON_TRIVIA,
      ShortsDayType.TUE_TRIVIA,
      ShortsDayType.WED_TRIVIA,
      ShortsDayType.THU_TRIVIA,
      ShortsDayType.FRI_RECOMMEND,
      ShortsDayType.SAT_WEATHER,
      ShortsDayType.SUN_REVIEW,
    ];
    if (!body.dayType || !validTypes.includes(body.dayType)) {
      throw new BadRequestException(
        '유효한 요일 타입(MON_TRIVIA, TUE_TRIVIA, WED_TRIVIA, THU_TRIVIA, FRI_RECOMMEND, SAT_WEATHER, SUN_REVIEW)을 선택해 주세요.',
      );
    }

    const ep =
      body.episode && !isNaN(Number(body.episode))
        ? Number(body.episode)
        : undefined;

    const result = await this.commandBus.execute(
      new GenerateShortsJobCommand(body.dayType, ep, Boolean(body.force)),
    );

    return {
      success: true,
      data: result,
    };
  }

  @ApiOperation({
    summary:
      '[Admin] 숏츠 제목/설명/씬 자막·나레이션·프레임(초)·화면 중앙 카드 텍스트 수정',
  })
  @Admin()
  @Patch('manager/youtube-shorts/:id')
  async updateShortsJob(
    @Param('id') id: string,
    @Body()
    body: {
      title?: string;
      description?: string;
      tags?: string[];
      regenerateTts?: boolean;
      trivia?: Record<string, any>;
      recommendation?: Record<string, any>;
      review?: Record<string, any>;
      weather?: Record<string, any>;
      scenes?: Array<{
        id: string;
        subtitle?: string;
        narration?: string;
        durationInFrames?: number;
        postSpeechHoldMs?: number;
        visualData?: Record<string, any>;
      }>;
    },
  ) {
    const job = await prisma.youtubeShortsJob.findUnique({ where: { id } });
    if (!job) {
      throw new NotFoundException('해당 숏츠 에피소드를 찾을 수 없습니다.');
    }

    const manifest = JSON.parse(job.manifestJson);
    if (body.title?.trim()) {
      manifest.title = body.title.trim();
    }

    // 가드레일 3: 루트 메타데이터(trivia / recommendation / review) 양방향 영속화
    if (body.trivia && typeof body.trivia === 'object') {
      manifest.trivia = { ...(manifest.trivia || {}), ...body.trivia };
    }
    if (body.recommendation && typeof body.recommendation === 'object') {
      manifest.recommendation = {
        ...(manifest.recommendation || {}),
        ...body.recommendation,
      };
    }
    if (body.review && typeof body.review === 'object') {
      manifest.review = { ...(manifest.review || {}), ...body.review };
    }
    if (body.weather && typeof body.weather === 'object') {
      manifest.weather = { ...(manifest.weather || {}), ...body.weather };
    }

    if (Array.isArray(body.scenes) && Array.isArray(manifest.scenes)) {
      const editMap = new Map(body.scenes.map((s) => [s.id, s]));
      let cursorFrame = 0;

      for (let i = 0; i < manifest.scenes.length; i++) {
        const scene = manifest.scenes[i];
        const edit = editMap.get(scene.id);
        let narrationChanged = false;

        if (edit) {
          if (typeof edit.subtitle === 'string') {
            scene.subtitle = edit.subtitle;
          }
          if (
            typeof edit.narration === 'string' &&
            edit.narration !== scene.narration
          ) {
            scene.narration = sanitizeTriviaNarrationForTts(edit.narration);
            narrationChanged = true;
          }
          if (edit.visualData && typeof edit.visualData === 'object') {
            scene.visualData = {
              ...(scene.visualData || {}),
              ...edit.visualData,
            };
          }
          if (typeof edit.postSpeechHoldMs === 'number') {
            scene.postSpeechHoldMs = edit.postSpeechHoldMs;
          }
        }

        // 가드레일 1 & 2: 대사가 변경되어 TTS 재합성이 필요한 씬만 선택적으로 재합성하고,
        // 월/화/수/목 퀴즈 인트로(mon-intro / tue-intro / wed-intro / thu-intro)는 항상 postSpeechHoldMs: 3000(+90f)을 보장
        if (body.regenerateTts && (narrationChanged || !scene.audioBase64)) {
          const isQuizQuestion =
            scene.id === 'mon-intro' ||
            scene.id === 'tue-intro' ||
            scene.id === 'wed-intro' ||
            scene.id === 'thu-intro' ||
            scene.visualData?.phase === 'QUESTION';
          const resynthesized =
            await this.googleTtsService.synthesizeSingleScene(
              {
                ...scene,
                postSpeechHoldMs:
                  typeof scene.postSpeechHoldMs === 'number'
                    ? scene.postSpeechHoldMs
                    : isQuizQuestion
                      ? 3000
                      : 0,
              },
              undefined,
              undefined,
              cursorFrame,
            );
          manifest.scenes[i] = resynthesized;
          cursorFrame += resynthesized.durationInFrames;
        } else {
          // 수동 Frame 조절값(durationInFrames) 보존 및 최소 프레임 하한선 Clamping
          const isQuizQuestion =
            scene.id === 'mon-intro' ||
            scene.id === 'tue-intro' ||
            scene.id === 'wed-intro' ||
            scene.id === 'thu-intro' ||
            scene.visualData?.phase === 'QUESTION';
          const minAllowedFrames =
            scene.type === 'OUTRO'
              ? 90
              : isQuizQuestion
                ? 120 // 최소 1초 발화 + 3초(90f) 카운트다운
                : 30;

          const requestedFrames =
            edit &&
            typeof edit.durationInFrames === 'number' &&
            !isNaN(edit.durationInFrames)
              ? Math.round(edit.durationInFrames)
              : scene.durationInFrames;

          scene.durationInFrames = Math.max(requestedFrames, minAllowedFrames);
          scene.durationMs = Math.round(
            (scene.durationInFrames / SHORTS_FPS) * 1000,
          );
          scene.startFrame = cursorFrame;
          cursorFrame += scene.durationInFrames;
        }
      }

      manifest.totalFrames = cursorFrame;
    }

    let nextDescription = (body.description?.trim() || job.description)
      .replace(/->/g, '→')
      .replace(/<-/g, '←')
      .replace(/</g, '［')
      .replace(/>/g, '］');
    if (
      !nextDescription.includes(
        '실제 동행복권 추첨 및 당첨 결과와는 전혀 관계가 없습니다',
      )
    ) {
      nextDescription = `${nextDescription}\n\n${SHORTS_LEGAL_DISCLAIMER}`;
    }

    const cleanTitle = (body.title?.trim() || job.title)
      .replace(/->/g, '→')
      .replace(/<-/g, '←')
      .replace(/</g, '［')
      .replace(/>/g, '］');

    const updated = await prisma.youtubeShortsJob.update({
      where: { id },
      data: {
        title: cleanTitle,
        description: nextDescription,
        tags: Array.isArray(body.tags) ? JSON.stringify(body.tags) : job.tags,
        recommendedGames: manifest.recommendation?.recommendedGames
          ? JSON.stringify(manifest.recommendation.recommendedGames)
          : job.recommendedGames,
        manifestJson: JSON.stringify(manifest),
        totalFrames: manifest.totalFrames || job.totalFrames,
      },
    });

    return {
      success: true,
      data: {
        ...updated,
        manifest,
      },
    };
  }

  @ApiOperation({
    summary: '[Admin] 특정 YouTube 숏츠 에피소드 삭제',
  })
  @Admin()
  @Delete('manager/youtube-shorts/:id')
  async deleteShortsJob(@Param('id') id: string) {
    const job = await prisma.youtubeShortsJob.findUnique({ where: { id } });
    if (!job) {
      throw new NotFoundException('삭제할 숏츠 에피소드를 찾을 수 없습니다.');
    }

    await prisma.youtubeShortsJob.delete({ where: { id } });

    return {
      success: true,
      data: {
        deletedId: id,
      },
    };
  }

  @ApiOperation({
    summary:
      '[Admin] 검수 완료된 숏츠를 GitHub Actions 워커로 렌더링 & YouTube 업로드 실행',
  })
  @Admin()
  @Post('manager/youtube-shorts/:id/dispatch')
  async dispatchShortsJob(@Param('id') id: string) {
    const result = await this.dispatcherService.dispatchRenderAndUpload(id);
    return {
      success: true,
      data: result,
    };
  }

  // =========================================================================
  // GitHub Actions Render Worker Callbacks (가드레일 3 & 5: 서명 시크릿 검증)
  // =========================================================================

  private verifyWorkerSecret(secretHeader?: string) {
    const expected = process.env.SHORTS_WEBHOOK_SECRET;
    if (!expected || !secretHeader || secretHeader !== expected) {
      throw new UnauthorizedException('유효하지 않은 워커 시크릿입니다.');
    }
  }

  @ApiOperation({
    summary: '[Worker] GitHub Actions 워커 부팅 시 run_id 역등록 핸드셰이크',
  })
  @Patch('youtube-shorts/worker/jobs/:id/start')
  async markJobRendering(
    @Param('id') id: string,
    @Headers('x-shorts-webhook-secret') secretHeader: string,
    @Body() body: { githubRunId?: string },
  ) {
    this.verifyWorkerSecret(secretHeader);

    const job = await prisma.youtubeShortsJob.findUnique({ where: { id } });
    if (!job) {
      return {
        success: false,
        message: `Shorts job already deleted: ${id}`,
      };
    }

    const updated = await prisma.youtubeShortsJob.update({
      where: { id },
      data: {
        status: ShortsJobStatus.RENDERING,
        githubRunId: body.githubRunId || job.githubRunId,
      },
    });

    return {
      success: true,
      data: {
        id: updated.id,
        status: updated.status,
        githubRunId: updated.githubRunId,
      },
    };
  }

  @ApiOperation({
    summary:
      '[Worker] GitHub Actions 워커가 렌더링 매니페스트 및 오디오 페이로드 Pull',
  })
  @Get('youtube-shorts/worker/jobs/:id/payload')
  async getWorkerPayload(
    @Param('id') id: string,
    @Headers('x-shorts-webhook-secret') secretHeader: string,
  ) {
    this.verifyWorkerSecret(secretHeader);

    const job = await prisma.youtubeShortsJob.findUnique({ where: { id } });
    if (!job) {
      throw new NotFoundException(`Shorts job not found: ${id}`);
    }

    const manifest = JSON.parse(job.manifestJson);
    let tags: string[] = [];
    try {
      tags = JSON.parse(job.tags);
    } catch {
      tags = ['로또', '핵또', 'hactto', 'Shorts'];
    }

    return {
      success: true,
      data: {
        id: job.id,
        episode: job.episode,
        dayType: job.dayType,
        title: job.title,
        description: job.description,
        tags,
        fps: SHORTS_FPS,
        totalFrames: job.totalFrames,
        youtubeVideoId: job.youtubeVideoId,
        manifest,
      },
    };
  }

  @ApiOperation({
    summary:
      '[Worker] GitHub Actions 워커 렌더링 및 YouTube 업로드 완료/실패 콜백',
  })
  @Post('youtube-shorts/worker/jobs/:id/complete')
  async completeWorkerJob(
    @Param('id') id: string,
    @Headers('x-shorts-webhook-secret') secretHeader: string,
    @Body()
    body: {
      success: boolean;
      youtubeVideoId?: string;
      githubRunId?: string;
      errorMessage?: string;
    },
  ) {
    this.verifyWorkerSecret(secretHeader);

    const job = await prisma.youtubeShortsJob.findUnique({ where: { id } });
    if (!job) {
      return {
        success: false,
        message: `Shorts job already deleted: ${id}`,
      };
    }

    const updated = await prisma.youtubeShortsJob.update({
      where: { id },
      data: body.success
        ? {
            status: ShortsJobStatus.UPLOADED,
            youtubeVideoId: body.youtubeVideoId || job.youtubeVideoId,
            githubRunId: body.githubRunId || job.githubRunId,
            uploadedAt: new Date(),
            errorMessage: null,
          }
        : {
            status: ShortsJobStatus.FAILED,
            githubRunId: body.githubRunId || job.githubRunId,
            errorMessage:
              body.errorMessage || '렌더링 또는 업로드 중 알 수 없는 오류 발생',
          },
    });

    return {
      success: true,
      data: {
        id: updated.id,
        status: updated.status,
        youtubeVideoId: updated.youtubeVideoId,
      },
    };
  }
}
