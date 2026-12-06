import { Injectable, Logger, BadRequestException } from '@nestjs/common';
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
}
