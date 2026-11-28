import {
  Controller,
  Get,
  Post,
  Patch,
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
      ShortsDayType.TUE_TRIVIA,
      ShortsDayType.FRI_RECOMMEND,
      ShortsDayType.SUN_REVIEW,
    ];
    if (!body.dayType || !validTypes.includes(body.dayType)) {
      throw new BadRequestException(
        '유효한 요일 타입(TUE_TRIVIA, FRI_RECOMMEND, SUN_REVIEW)을 선택해 주세요.',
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
      '[Admin] 숏츠 제목/설명/씬 자막 수정 (자막·나레이션 수정 시 즉시 프리뷰 반영)',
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
      scenes?: Array<{
        id: string;
        subtitle?: string;
        narration?: string;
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

    if (Array.isArray(body.scenes) && Array.isArray(manifest.scenes)) {
      const editMap = new Map(body.scenes.map((s) => [s.id, s]));
      let narrationChanged = false;

      for (const scene of manifest.scenes) {
        const edit = editMap.get(scene.id);
        if (!edit) continue;
        if (typeof edit.subtitle === 'string') {
          scene.subtitle = edit.subtitle;
        }
        if (
          typeof edit.narration === 'string' &&
          edit.narration !== scene.narration
        ) {
          scene.narration = edit.narration;
          narrationChanged = true;
        }
      }

      if (body.regenerateTts && narrationChanged) {
        const resynthesized = await this.googleTtsService.synthesizeScenes(
          manifest.scenes,
        );
        manifest.scenes = resynthesized.scenes;
        manifest.totalFrames = resynthesized.totalFrames;
      }
    }

    let nextDescription = body.description?.trim() || job.description;
    if (
      !nextDescription.includes(
        '실제 동행복권 추첨 및 당첨 결과와는 전혀 관계가 없습니다',
      )
    ) {
      nextDescription = `${nextDescription}\n\n${SHORTS_LEGAL_DISCLAIMER}`;
    }

    const updated = await prisma.youtubeShortsJob.update({
      where: { id },
      data: {
        title: body.title?.trim() || job.title,
        description: nextDescription,
        tags: Array.isArray(body.tags) ? JSON.stringify(body.tags) : job.tags,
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
      throw new NotFoundException(`Shorts job not found: ${id}`);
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
      throw new NotFoundException(`Shorts job not found: ${id}`);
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
