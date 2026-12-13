import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Body,
  Headers,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Optional,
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
import { ShortsSettingsService } from '../infrastructure/services/shorts-settings.service';
import { SHORTS_LEGAL_DISCLAIMER } from '../../../common/services/gemini.service';
import { sanitizeTriviaNarrationForTts } from '../domain/constants/lotto-trivia.constants';
import {
  DEFAULT_FALLBACK_TTS_VOICE,
  SHORTS_TTS_VOICE_PRESETS,
  isValidShortsTtsVoice,
} from '../domain/constants/tts-voices.constants';
import { SlackNotifierService } from '../../../common/services/slack-notifier.service';
import {
  buildMorningShortsUrl,
  injectMorningShortsLink,
} from '../domain/services/friday-premium-shorts.service';

const ALLOWED_THUMBNAIL_HIGHLIGHT_COLORS = new Set([
  'yellow',
  'cyan',
  'coral',
  'lime',
  'amber',
]);

@ApiTags('- YouTube Shorts Automation')
@Controller()
export class YoutubeShortsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly dispatcherService: GithubActionsDispatcherService,
    private readonly googleTtsService: GoogleTtsService,
    @Optional() private readonly slackNotifierService?: SlackNotifierService,
    @Optional()
    private readonly shortsSettingsService?: ShortsSettingsService,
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
          sourceJobId: true,
          topicKey: true,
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
      '[Admin] 사용 가능한 YouTube 숏츠 Google TTS 보이스 프리셋 목록 조회',
  })
  @Admin()
  @Get('manager/youtube-shorts/voices')
  listTtsVoices() {
    return {
      success: true,
      data: SHORTS_TTS_VOICE_PRESETS,
    };
  }

  @ApiOperation({
    summary: '[Admin] YouTube 숏츠 런타임 설정 조회 (편성표 인트로 On/Off 등)',
  })
  @Admin()
  @Get('manager/youtube-shorts/settings')
  async getShortsSettings() {
    const settings = this.shortsSettingsService
      ? await this.shortsSettingsService.getSettings()
      : { weeklyIntroEnabled: false };
    return {
      success: true,
      data: settings,
    };
  }

  @ApiOperation({
    summary: '[Admin] YouTube 숏츠 런타임 설정 변경 (편성표 인트로 On/Off)',
  })
  @Admin()
  @Put('manager/youtube-shorts/settings')
  async updateShortsSettings(
    @Body()
    body: {
      weeklyIntroEnabled?: boolean;
    },
  ) {
    if (typeof body?.weeklyIntroEnabled !== 'boolean') {
      throw new BadRequestException(
        'weeklyIntroEnabled는 boolean 값이어야 합니다.',
      );
    }
    const settings = this.shortsSettingsService
      ? await this.shortsSettingsService.updateSettings({
          weeklyIntroEnabled: body.weeklyIntroEnabled,
        })
      : { weeklyIntroEnabled: body.weeklyIntroEnabled };
    return {
      success: true,
      data: settings,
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
    const validTypes = Object.values(ShortsDayType);
    if (!body.dayType || !validTypes.includes(body.dayType)) {
      throw new BadRequestException(
        `유효한 요일 타입(${validTypes.join(', ')})을 선택해 주세요.`,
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
      ttsVoice?: string;
      regenerateTts?: boolean;
      trivia?: Record<string, any>;
      recommendation?: Record<string, any>;
      review?: Record<string, any>;
      weather?: Record<string, any>;
      thumbnail?: {
        headline?: string;
        highlightKeyword?: string;
        highlights?: Array<{
          keyword: string;
          color?: string;
        }>;
        topBadge?: string;
        subCaption?: string;
      } | null;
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

    const isReviewEditable = job.status === ShortsJobStatus.READY_FOR_REVIEW;
    const requestedVoice = body.ttsVoice?.trim();
    if (requestedVoice && !isValidShortsTtsVoice(requestedVoice)) {
      throw new BadRequestException(
        `지원하지 않는 TTS 보이스입니다: ${requestedVoice}`,
      );
    }
    const currentVoice = manifest.ttsVoice || DEFAULT_FALLBACK_TTS_VOICE;
    const voiceChanged = Boolean(
      requestedVoice && requestedVoice !== currentVoice,
    );
    const willSynthesizeTts = voiceChanged || Boolean(body.regenerateTts);

    if (willSynthesizeTts && !isReviewEditable) {
      throw new ConflictException(
        '검수 대기(READY_FOR_REVIEW) 상태에서만 TTS 음성을 재합성할 수 있습니다.',
      );
    }

    // 가드레일 3: 루트 메타데이터(trivia / recommendation / review / weather)는 검수 대기 상태에서만 수정 허용
    if (isReviewEditable) {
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
    }
    if (body.thumbnail === null) {
      delete manifest.thumbnail;
    } else if (body.thumbnail && typeof body.thumbnail === 'object') {
      const nextThumbnail: Record<string, any> = {};
      const fields = [
        'headline',
        'highlightKeyword',
        'topBadge',
        'subCaption',
      ] as const;
      for (const field of fields) {
        const val = body.thumbnail[field];
        if (typeof val === 'string' && val.trim().length > 0) {
          nextThumbnail[field] = val.trim();
        }
      }
      if (Array.isArray(body.thumbnail.highlights)) {
        const seen = new Set<string>();
        const cleanedHighlights: Array<{ keyword: string; color?: string }> =
          [];
        for (const item of body.thumbnail.highlights) {
          if (!item || typeof item.keyword !== 'string') continue;
          const kw = item.keyword.trim();
          if (!kw) continue;
          const lower = kw.toLowerCase();
          if (seen.has(lower)) continue;
          seen.add(lower);
          const color =
            typeof item.color === 'string' &&
            ALLOWED_THUMBNAIL_HIGHLIGHT_COLORS.has(item.color.trim())
              ? item.color.trim()
              : 'yellow';
          cleanedHighlights.push({ keyword: kw, color });
          if (cleanedHighlights.length >= 4) break;
        }
        if (cleanedHighlights.length > 0) {
          nextThumbnail.highlights = cleanedHighlights;
          if (!nextThumbnail.highlightKeyword) {
            nextThumbnail.highlightKeyword = cleanedHighlights[0].keyword;
          }
        }
      }
      if (Object.keys(nextThumbnail).length > 0) {
        manifest.thumbnail = nextThumbnail;
      } else {
        delete manifest.thumbnail;
      }
    }

    if (
      isReviewEditable &&
      Array.isArray(body.scenes) &&
      Array.isArray(manifest.scenes)
    ) {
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

        // 보이스 변경 시에는 루프 이후 전체 씬을 일괄 재합성하므로 개별 씬 TTS 호출 생략
        if (
          !voiceChanged &&
          body.regenerateTts &&
          (narrationChanged || !scene.audioBase64)
        ) {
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
              manifest.ttsVoice || undefined,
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

    if (voiceChanged && Array.isArray(manifest.scenes)) {
      const resynthesizedJob = await this.googleTtsService.synthesizeScenes(
        manifest.scenes,
        { voiceName: requestedVoice },
      );
      manifest.scenes = resynthesizedJob.scenes;
      manifest.totalFrames = resynthesizedJob.totalFrames;
      manifest.ttsVoice = resynthesizedJob.ttsVoice;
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

    const updateData = {
      title: cleanTitle,
      description: nextDescription,
      tags: Array.isArray(body.tags) ? JSON.stringify(body.tags) : job.tags,
      recommendedGames: manifest.recommendation?.recommendedGames
        ? JSON.stringify(manifest.recommendation.recommendedGames)
        : job.recommendedGames,
      manifestJson: JSON.stringify(manifest),
      totalFrames: manifest.totalFrames || job.totalFrames,
    };

    let updated;
    if (willSynthesizeTts) {
      // TOCTOU 방지: 외부 TTS 호출 도중 상태가 RENDERING/DISPATCHED 등으로 변경되었다면 덮어쓰기 차단
      const conditionalUpdate = await prisma.youtubeShortsJob.updateMany({
        where: { id, status: ShortsJobStatus.READY_FOR_REVIEW },
        data: updateData,
      });
      if (conditionalUpdate.count === 0) {
        throw new ConflictException(
          '음성 합성 도중 에피소드 상태가 변경되어 저장할 수 없습니다. 새로고침 후 다시 시도해 주세요.',
        );
      }
      updated = await prisma.youtubeShortsJob.findUnique({ where: { id } });
    } else {
      updated = await prisma.youtubeShortsJob.update({
        where: { id },
        data: updateData,
      });
    }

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

  @ApiOperation({
    summary:
      '[Admin] 이미 업로드된 YouTube 숏츠의 커스텀 썸네일만 단독 재렌더링·교체 실행',
  })
  @Admin()
  @Post('manager/youtube-shorts/:id/thumbnail-replace')
  async replaceShortsThumbnail(@Param('id') id: string) {
    const result = await this.dispatcherService.dispatchThumbnailReplace(id);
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
    let description = job.description;

    // 2단계 보강(워커 페이로드 시점): 금요일 07시 영상이 뒤늦게 업로드된 경우에도 최신 링크 자동 반영
    if (job.dayType === ShortsDayType.FRI_PREMIUM_ANALYSIS && job.sourceJobId) {
      const sourceJob = await prisma.youtubeShortsJob.findUnique({
        where: { id: job.sourceJobId },
        select: { youtubeVideoId: true },
      });
      if (sourceJob?.youtubeVideoId) {
        description = injectMorningShortsLink(
          description,
          sourceJob.youtubeVideoId,
        );
        if (
          manifest?.premiumAnalysis &&
          !manifest.premiumAnalysis.morningVideoId
        ) {
          manifest.premiumAnalysis.morningVideoId = sourceJob.youtubeVideoId;
          manifest.premiumAnalysis.morningShortsUrl = buildMorningShortsUrl(
            sourceJob.youtubeVideoId,
          );
        }
      }
    }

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
        description,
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

    let linkedMorningVideoId: string | null = null;
    if (
      updated.dayType === ShortsDayType.FRI_PREMIUM_ANALYSIS &&
      updated.sourceJobId
    ) {
      const sourceJob = await prisma.youtubeShortsJob.findUnique({
        where: { id: updated.sourceJobId },
        select: { youtubeVideoId: true },
      });
      linkedMorningVideoId = sourceJob?.youtubeVideoId || null;
    }

    void this.slackNotifierService?.notifyShortsUploadResult({
      jobId: updated.id,
      episode: updated.episode,
      dayType: updated.dayType,
      title: updated.title,
      success: Boolean(body.success),
      youtubeVideoId: updated.youtubeVideoId,
      scheduledUploadAt: updated.scheduledUploadAt,
      githubRunId: updated.githubRunId,
      errorMessage: updated.errorMessage,
      linkedMorningVideoId,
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

  @ApiOperation({
    summary:
      '[Worker] GitHub Actions 썸네일 단독 교체(thumbnail_only) 완료/실패 콜백 (메인 Job status 비오염 격리)',
  })
  @Post('youtube-shorts/worker/jobs/:id/thumbnail-complete')
  async completeWorkerThumbnail(
    @Param('id') id: string,
    @Headers('x-shorts-webhook-secret') secretHeader: string,
    @Body()
    body: {
      success: boolean;
      githubRunId?: string;
      status?: 'APPLIED' | 'SKIPPED' | 'FAILED';
      reason?: string;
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

    let manifest: Record<string, any> = {};
    try {
      manifest = JSON.parse(job.manifestJson);
    } catch {
      manifest = {};
    }

    const nowIso = new Date().toISOString();
    const syncStatus = body.success ? 'APPLIED' : 'FAILED';
    manifest.thumbnailSync = {
      status: syncStatus,
      requestedAt: manifest.thumbnailSync?.requestedAt || nowIso,
      updatedAt: nowIso,
      githubRunId:
        body.githubRunId || manifest.thumbnailSync?.githubRunId || null,
      error: body.success
        ? null
        : body.reason ||
          'YouTube 썸네일 교체 중 알 수 없는 오류가 발생했습니다.',
    };

    // Guardrail: 기존 UPLOADED 상태의 status, errorMessage, uploadedAt을 절대 변경하지 않음
    await prisma.youtubeShortsJob.update({
      where: { id },
      data: {
        manifestJson: JSON.stringify(manifest),
      },
    });

    return {
      success: true,
      data: {
        id: job.id,
        status: job.status,
        youtubeVideoId: job.youtubeVideoId,
        thumbnailSync: manifest.thumbnailSync,
      },
    };
  }
}
