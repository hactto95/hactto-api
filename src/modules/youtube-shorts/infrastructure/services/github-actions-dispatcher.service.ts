import {
  Injectable,
  Logger,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { prisma } from '../../../../libs/prisma';
import {
  ShortsDayType,
  ShortsJobStatus,
} from '../../../../generated/prisma/client';
import { injectMorningShortsLink } from '../../domain/services/friday-premium-shorts.service';

@Injectable()
export class GithubActionsDispatcherService {
  private readonly logger = new Logger(GithubActionsDispatcherService.name);

  async dispatchRenderAndUpload(jobId: string): Promise<{
    dispatched: boolean;
    jobId: string;
    message: string;
  }> {
    const job = await prisma.youtubeShortsJob.findUnique({
      where: { id: jobId },
    });

    if (!job) {
      throw new BadRequestException(`Shorts job not found: ${jobId}`);
    }

    if (job.status === ShortsJobStatus.UPLOADED && job.youtubeVideoId) {
      return {
        dispatched: false,
        jobId,
        message: `이미 YouTube에 업로드 완료된 영상입니다 (Video ID: ${job.youtubeVideoId}).`,
      };
    }

    // 2단계 보강: 금요일 18:00 PREMIUM 분석 잡 디스패치 시 07:00 추천번호 링크가 누락되어 있으면 최신 youtubeVideoId로 자동 삽입
    if (job.dayType === ShortsDayType.FRI_PREMIUM_ANALYSIS && job.sourceJobId) {
      const sourceJob = await prisma.youtubeShortsJob.findUnique({
        where: { id: job.sourceJobId },
        select: { youtubeVideoId: true },
      });
      if (sourceJob?.youtubeVideoId) {
        const enrichedDescription = injectMorningShortsLink(
          job.description,
          sourceJob.youtubeVideoId,
        );
        if (enrichedDescription !== job.description) {
          await prisma.youtubeShortsJob.update({
            where: { id: job.id },
            data: { description: enrichedDescription },
          });
        }
      }
    }

    const pat = process.env.GITHUB_ACTIONS_PAT;
    const owner = process.env.GITHUB_REPO_OWNER || 'hactto95';
    const repo = process.env.GITHUB_CLIENT_REPO || 'hactto-client';
    const ref = process.env.GITHUB_WORKFLOW_REF || 'dev';
    const workflowFile = 'render-youtube-shorts.yml';

    if (!pat) {
      throw new BadRequestException(
        'GITHUB_ACTIONS_PAT 환경변수가 설정되지 않아 렌더링 워커를 호출할 수 없습니다.',
      );
    }

    const url = `https://api.github.com/repos/${owner}/${repo}/actions/workflows/${workflowFile}/dispatches`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${pat}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ref,
        inputs: {
          jobId: job.id,
          mode: 'full',
        },
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const errText = await response.text();
      await prisma.youtubeShortsJob.update({
        where: { id: job.id },
        data: {
          status: ShortsJobStatus.FAILED,
          errorMessage: `GitHub Actions workflow_dispatch 실패 (${response.status}): ${errText}`,
        },
      });
      throw new BadRequestException(
        `GitHub Actions 워커 호출 실패 (${response.status}): ${errText}`,
      );
    }

    await prisma.youtubeShortsJob.update({
      where: { id: job.id },
      data: {
        status: ShortsJobStatus.DISPATCHED,
        dispatchedAt: new Date(),
        errorMessage: null,
      },
    });

    this.logger.log(
      `Dispatched YouTube Shorts job ${job.id} (${job.dayType}, episode ${job.episode}) to ${owner}/${repo}@${ref}`,
    );

    return {
      dispatched: true,
      jobId: job.id,
      message:
        'GitHub Actions 렌더링 및 YouTube 업로드 워커가 시작되었습니다. (약 1~2분 소요)',
    };
  }

  /**
   * 이미 YouTube에 업로드된 영상의 커스텀 썸네일만 단독으로 재생성·교체합니다.
   * Guardrail: 메인 YoutubeShortsJob.status 및 errorMessage를 절대 덮어쓰지 않고,
   * manifestJson.thumbnailSync에 독립적으로 상태를 기록하며 중복 요청을 차단합니다.
   */
  async dispatchThumbnailReplace(jobId: string): Promise<{
    dispatched: boolean;
    jobId: string;
    youtubeVideoId: string;
    message: string;
  }> {
    const job = await prisma.youtubeShortsJob.findUnique({
      where: { id: jobId },
    });

    if (!job) {
      throw new BadRequestException(`Shorts job not found: ${jobId}`);
    }

    if (!job.youtubeVideoId) {
      throw new BadRequestException(
        'YouTube에 아직 업로드되지 않은 영상입니다. 먼저 영상을 업로드해 주세요.',
      );
    }

    let manifest: Record<string, any> = {};
    try {
      manifest = JSON.parse(job.manifestJson);
    } catch {
      manifest = {};
    }

    const prevSync = manifest.thumbnailSync;
    const LOCK_WINDOW_MS = 10 * 60 * 1000; // 10분
    if (prevSync?.status === 'SYNCING' && prevSync.requestedAt) {
      const elapsed = Date.now() - new Date(prevSync.requestedAt).getTime();
      if (!Number.isNaN(elapsed) && elapsed < LOCK_WINDOW_MS) {
        throw new ConflictException(
          '이미 썸네일 교체가 진행 중입니다. 완료 후 다시 시도해 주세요.',
        );
      }
    }

    const pat = process.env.GITHUB_ACTIONS_PAT;
    const owner = process.env.GITHUB_REPO_OWNER || 'hactto95';
    const repo = process.env.GITHUB_CLIENT_REPO || 'hactto-client';
    const ref = process.env.GITHUB_WORKFLOW_REF || 'dev';
    const workflowFile = 'render-youtube-shorts.yml';

    if (!pat) {
      throw new BadRequestException(
        'GITHUB_ACTIONS_PAT 환경변수가 설정되지 않아 썸네일 교체 워커를 호출할 수 없습니다.',
      );
    }

    const nowIso = new Date().toISOString();
    const url = `https://api.github.com/repos/${owner}/${repo}/actions/workflows/${workflowFile}/dispatches`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${pat}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ref,
        inputs: {
          jobId: job.id,
          mode: 'thumbnail_only',
        },
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const errText = await response.text();
      manifest.thumbnailSync = {
        status: 'FAILED',
        requestedAt: nowIso,
        updatedAt: nowIso,
        githubRunId: null,
        error: `GitHub Actions workflow_dispatch 실패 (${response.status}): ${errText.slice(0, 300)}`,
      };
      await prisma.youtubeShortsJob.update({
        where: { id: job.id },
        data: { manifestJson: JSON.stringify(manifest) },
      });
      throw new BadRequestException(
        `GitHub Actions 썸네일 교체 워커 호출 실패 (${response.status}): ${errText}`,
      );
    }

    manifest.thumbnailSync = {
      status: 'SYNCING',
      requestedAt: nowIso,
      updatedAt: nowIso,
      githubRunId: null,
      error: null,
    };

    await prisma.youtubeShortsJob.update({
      where: { id: job.id },
      data: { manifestJson: JSON.stringify(manifest) },
    });

    this.logger.log(
      `Dispatched thumbnail_only replace for job ${job.id} (videoId: ${job.youtubeVideoId}) to ${owner}/${repo}@${ref}`,
    );

    return {
      dispatched: true,
      jobId: job.id,
      youtubeVideoId: job.youtubeVideoId,
      message:
        '썸네일 전용 렌더링 및 YouTube 교체 워커가 시작되었습니다. (약 40~60초 소요)',
    };
  }
}
