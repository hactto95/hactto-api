import { Injectable, Logger } from '@nestjs/common';

export interface AiPostPublishNotification {
  round: number;
  title: string;
  postId: number;
  postType?: 'WEEKLY_KNOWHOW' | 'QUANT_ANALYSIS';
}

export interface AiPostFailedMeta {
  postType?: 'WEEKLY_KNOWHOW' | 'QUANT_ANALYSIS' | string;
  model?: string;
  attempts?: number;
}

export interface AdminLoginNotification {
  ip: string;
  userId?: string;
}

export interface UserSignupNotification {
  id: string;
  email: string;
  nickname: string;
  totalMembers?: number;
}

export interface ShortsJobCreatedNotification {
  jobId: string;
  episode: number;
  dayType: string;
  title: string;
  scheduledUploadAt?: Date | string | null;
}

export interface ShortsUploadResultNotification {
  jobId: string;
  episode: number;
  dayType: string;
  title: string;
  success: boolean;
  youtubeVideoId?: string | null;
  scheduledUploadAt?: Date | string | null;
  githubRunId?: string | null;
  errorMessage?: string | null;
  linkedMorningVideoId?: string | null;
}

export interface ShortsGenerationFailedNotification {
  episode?: number;
  dayType: string;
  errorMessage: string;
}

export interface WinningNumberDrawDelayedNotification {
  expectedEpisode: number;
  lastDrawnEpisode: number;
  attempts: number;
  phase: 'PRIMARY' | 'LATE_RETRY';
}

export interface ChatLoungeSummaryFailedRoom {
  roomId: string;
  roomTitle: string;
  roomSlug: string;
  error: string;
}

export interface ChatLoungeSummaryDegradedRoom {
  roomId: string;
  roomTitle: string;
  roomSlug: string;
  usedModel: string;
}

export interface ChatLoungeSummaryFailedNotification {
  scope: 'ROOM_DAILY' | 'GLOBAL_PRE_DRAW';
  round: number;
  summaryDate: string;
  modelName: string;
  failedRooms?: ChatLoungeSummaryFailedRoom[];
  errorMessage?: string;
}

export interface ChatLoungeSummaryDegradedNotification {
  round: number;
  summaryDate: string;
  primaryModel: string;
  degradedRooms: ChatLoungeSummaryDegradedRoom[];
}

const SHORTS_DAY_TYPE_LABELS: Record<string, string> = {
  MON_TRIVIA: '월 07:00 K-로또 퀴즈',
  MON_EVENING_TREND: '월 18:00 주간 번호 시그널',
  TUE_TRIVIA: '화 07:00 숫자 비밀 퀴즈',
  TUE_EVENING_BACKTEST: '화 18:00 극한 조합 백테스트',
  WED_TRIVIA: '수 07:00 세계 복권 퀴즈',
  WED_EVENING_FACTCHECK: '수 18:00 속설 O/X 팩트체크',
  WED_EVENING_ANOMALY: '수 18:00 정량 이상 감지',
  THU_TRIVIA: '목 07:00 과학·확률 퀴즈',
  THU_EVENING_SIGNAL: '목 18:00 AI 알고리즘 예고',
  FRI_RECOMMEND: '금 07:00 AI 5조합 추천',
  FRI_PREMIUM_ANALYSIS: '금 18:00 게임 E PREMIUM 분석',
  SAT_WEATHER: '토 12:00 날씨 유사 회차',
  SAT_USER_WINNERS: '토 22:00 이용자 당첨 리포트',
  SUN_REVIEW: '일 12:00 당첨 복기',
  SUN_WINNING_PREMIUM: '일 20:00 1등 번호 PREMIUM 해부',
};

export function formatShortsDayTypeLabel(dayType: string): string {
  return SHORTS_DAY_TYPE_LABELS[dayType] || dayType;
}

@Injectable()
export class SlackNotifierService {
  private readonly logger = new Logger(SlackNotifierService.name);

  buildAdminUrl(
    tab?: string,
    extraParams?: Record<string, string | undefined>,
  ): string {
    const appUrl = (process.env.APP_URL || 'https://hactto.com').replace(
      /\/+$/,
      '',
    );
    const params = new URLSearchParams();
    if (tab) {
      params.set('tab', tab);
    }
    if (extraParams) {
      for (const [key, value] of Object.entries(extraParams)) {
        if (value) {
          params.set(key, value);
        }
      }
    }
    const qs = params.toString();
    return qs ? `${appUrl}/system?${qs}` : `${appUrl}/system`;
  }

  async notifyAiPostPublished(
    data: AiPostPublishNotification,
  ): Promise<boolean> {
    const webhookUrl = process.env.SLACK_WEBHOOK_URL;
    if (!webhookUrl) {
      this.logger.debug(
        'SLACK_WEBHOOK_URL is not set. Skipping Slack notification.',
      );
      return false;
    }

    const appUrl = (process.env.APP_URL || 'https://hactto.com').replace(
      /\/+$/,
      '',
    );
    const postUrl = `${appUrl}/dashboard/board?postId=${data.postId}`;
    const adminUrl = this.buildAdminUrl('AI_POSTS');
    const typeLabel =
      data.postType === 'QUANT_ANALYSIS'
        ? 'AI 정량 분석 리포트'
        : 'AI 분석관 노하우 글';

    const payload = {
      text: `*[핵또] 제 ${data.round}회 ${typeLabel} 자동 발행 완료*`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: `[핵또] 제 ${data.round}회 ${typeLabel} 발행 완료`,
            emoji: false,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*제목:* <${postUrl}|${data.title}>\n*게시글 ID:* #${data.postId}\n*유형:* ${typeLabel}\n*작성자:* 핵또 AI 분석관\n*발행 시간:* ${new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}`,
          },
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: '게시글 보러가기',
                emoji: false,
              },
              url: postUrl,
              style: 'primary',
            },
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: '관리자 화면 열기',
                emoji: false,
              },
              url: adminUrl,
            },
          ],
        },
      ],
    };

    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) {
        this.logger.error(`Slack webhook failed with status: ${res.status}`);
        return false;
      }
      return true;
    } catch (err) {
      this.logger.error('Failed to send Slack notification:', err);
      return false;
    }
  }

  async notifyAiPostFailed(
    round: number,
    error: string,
    meta?: AiPostFailedMeta,
  ): Promise<boolean> {
    const webhookUrl = process.env.SLACK_WEBHOOK_URL;
    if (!webhookUrl) return false;

    const adminUrl = this.buildAdminUrl('AI_POSTS');
    const typeLabel =
      meta?.postType === 'QUANT_ANALYSIS' ? 'AI 정량 분석 리포트' : 'AI 분석글';
    const detailLines = [
      meta?.model ? `*모델:* \`${meta.model}\`` : null,
      meta?.attempts ? `*재시도 횟수:* ${meta.attempts}회 모두 실패` : null,
      `*사유:* \`\`\`${error}\`\`\``,
      `*발생 시간:* ${new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}`,
    ]
      .filter(Boolean)
      .join('\n');

    const payload = {
      text: `*[핵또 경보] 제 ${round}회 ${typeLabel} 자동 발행 실패*`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: `[핵또 경보] 제 ${round}회 ${typeLabel} 발행 실패`,
            emoji: false,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: detailLines,
          },
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: '관리자 화면에서 재시도',
                emoji: false,
              },
              url: adminUrl,
              style: 'danger',
            },
          ],
        },
      ],
    };

    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      return true;
    } catch {
      return false;
    }
  }

  async notifyAdminLogin(data: AdminLoginNotification): Promise<boolean> {
    const webhookUrl = process.env.SLACK_WEBHOOK_URL;
    if (!webhookUrl) return false;

    const nowKst = new Date().toLocaleString('ko-KR', {
      timeZone: 'Asia/Seoul',
    });

    const payload = {
      text: `*[핵또 보안] 관리자(Admin) OTP 인증 로그인 발생*`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: `[핵또] 관리자(Admin) 로그인 알림`,
            emoji: false,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*접속 IP:* \`${data.ip}\`\n*방문자/유저 ID:* \`${data.userId || 'N/A'}\`\n*접속 시간:* ${nowKst}`,
          },
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: '관리자 화면 열기',
                emoji: false,
              },
              url: this.buildAdminUrl(),
            },
          ],
        },
      ],
    };

    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      return res.ok;
    } catch (err) {
      this.logger.error('Failed to send admin login Slack notification:', err);
      return false;
    }
  }

  async notifyUserSignup(data: UserSignupNotification): Promise<boolean> {
    const webhookUrl = process.env.SLACK_WEBHOOK_URL;
    if (!webhookUrl) return false;

    const nowKst = new Date().toLocaleString('ko-KR', {
      timeZone: 'Asia/Seoul',
    });

    const memberCountText =
      data.totalMembers !== undefined
        ? `\n*누적 가입 회원 수:* *${data.totalMembers.toLocaleString()}명*`
        : '';

    const payload = {
      text: `*[핵또] 신규 회원 가입 완료 (${data.nickname})*`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: `[핵또] 신규 회원가입 알림`,
            emoji: false,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*닉네임:* *${data.nickname}*\n*이메일:* \`${data.email}\`\n*회원 ID:* \`${data.id}\`${memberCountText}\n*가입 시간:* ${nowKst}`,
          },
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: '회원 관리 열기',
                emoji: false,
              },
              url: this.buildAdminUrl('users'),
            },
          ],
        },
      ],
    };

    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      return res.ok;
    } catch (err) {
      this.logger.error('Failed to send user signup Slack notification:', err);
      return false;
    }
  }

  async notifyShortsJobCreated(
    data: ShortsJobCreatedNotification,
  ): Promise<boolean> {
    const webhookUrl = process.env.SLACK_WEBHOOK_URL;
    if (!webhookUrl) {
      this.logger.debug(
        'SLACK_WEBHOOK_URL is not set. Skipping shorts created Slack notification.',
      );
      return false;
    }

    const dayLabel = formatShortsDayTypeLabel(data.dayType);
    const adminUrl = this.buildAdminUrl('YOUTUBE_SHORTS', {
      jobId: data.jobId,
    });
    const scheduledText = data.scheduledUploadAt
      ? new Date(data.scheduledUploadAt).toLocaleString('ko-KR', {
          timeZone: 'Asia/Seoul',
        })
      : '미정';

    const payload = {
      text: `🎬 [핵또 숏츠 검수 대기] 제 ${data.episode}회 · ${dayLabel}`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: `🎬 숏츠 생성 완료 (검수 대기)`,
            emoji: true,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*회차/편성:* 제 ${data.episode}회 · ${dayLabel}\n*제목:* ${data.title}\n*예약 공개:* ${scheduledText}`,
          },
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: '모바일 관리자에서 검수하기',
                emoji: false,
              },
              url: adminUrl,
              style: 'primary',
            },
          ],
        },
      ],
    };

    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      return res.ok;
    } catch (err) {
      this.logger.error(
        'Failed to send shorts created Slack notification:',
        err,
      );
      return false;
    }
  }

  async notifyShortsUploadResult(
    data: ShortsUploadResultNotification,
  ): Promise<boolean> {
    const webhookUrl = process.env.SLACK_WEBHOOK_URL;
    if (!webhookUrl) {
      this.logger.debug(
        'SLACK_WEBHOOK_URL is not set. Skipping shorts upload Slack notification.',
      );
      return false;
    }

    const dayLabel = formatShortsDayTypeLabel(data.dayType);
    const adminUrl = this.buildAdminUrl('YOUTUBE_SHORTS', {
      jobId: data.jobId,
    });
    const scheduledText = data.scheduledUploadAt
      ? new Date(data.scheduledUploadAt).toLocaleString('ko-KR', {
          timeZone: 'Asia/Seoul',
        })
      : '즉시/미정';

    if (data.success) {
      const shortsUrl = data.youtubeVideoId
        ? `https://youtube.com/shorts/${data.youtubeVideoId}`
        : null;
      const relatedVideoNote =
        data.dayType === 'FRI_PREMIUM_ANALYSIS' && data.linkedMorningVideoId
          ? `\n*🔗 YouTube Studio 관련 동영상(07시 영상):* https://youtube.com/shorts/${data.linkedMorningVideoId}`
          : '';

      const actionElements: Array<Record<string, unknown>> = [];
      if (shortsUrl) {
        actionElements.push({
          type: 'button',
          text: {
            type: 'plain_text',
            text: 'YouTube Shorts 보기',
            emoji: false,
          },
          url: shortsUrl,
          style: 'primary',
        });
      }
      actionElements.push({
        type: 'button',
        text: {
          type: 'plain_text',
          text: '관리자 숏츠 탭 열기',
          emoji: false,
        },
        url: adminUrl,
      });

      const payload = {
        text: `✅ [핵또 숏츠 업로드 완료] 제 ${data.episode}회 · ${dayLabel}`,
        blocks: [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `✅ *숏츠 업로드 완료* · 제 ${data.episode}회 (${dayLabel})\n*제목:* ${data.title}\n*예약 공개:* ${scheduledText}${relatedVideoNote}`,
            },
          },
          {
            type: 'actions',
            elements: actionElements,
          },
        ],
      };

      try {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(5000),
        });
        return res.ok;
      } catch (err) {
        this.logger.error(
          'Failed to send shorts upload success Slack notification:',
          err,
        );
        return false;
      }
    }

    const payload = {
      text: `🚨 [핵또 숏츠 업로드 실패] 제 ${data.episode}회 · ${dayLabel}`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: '🚨 YouTube 숏츠 업로드 실패',
            emoji: true,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*회차/편성:* 제 ${data.episode}회 · ${dayLabel}\n*제목:* ${data.title}\n*Run ID:* \`${data.githubRunId || 'N/A'}\`\n*오류:* \`\`\`${(data.errorMessage || '알 수 없는 오류').slice(0, 500)}\`\`\``,
          },
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: '관리자 숏츠 탭에서 확인',
                emoji: false,
              },
              url: adminUrl,
              style: 'danger',
            },
          ],
        },
      ],
    };

    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      return res.ok;
    } catch (err) {
      this.logger.error(
        'Failed to send shorts upload failure Slack notification:',
        err,
      );
      return false;
    }
  }

  async notifyShortsGenerationFailed(
    data: ShortsGenerationFailedNotification,
  ): Promise<boolean> {
    const webhookUrl = process.env.SLACK_WEBHOOK_URL;
    if (!webhookUrl) {
      return false;
    }

    const dayLabel = formatShortsDayTypeLabel(data.dayType);
    const adminUrl = this.buildAdminUrl('YOUTUBE_SHORTS');
    const episodeText = data.episode ? `제 ${data.episode}회 · ` : '';

    const payload = {
      text: `⚠️ [핵또 숏츠 생성 실패] ${episodeText}${dayLabel}`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: '⚠️ YouTube 숏츠 자동 생성 실패',
            emoji: true,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*대상:* ${episodeText}${dayLabel}\n*오류:* \`\`\`${(data.errorMessage || '알 수 없는 오류').slice(0, 500)}\`\`\``,
          },
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: '관리자 숏츠 탭 열기',
                emoji: false,
              },
              url: adminUrl,
              style: 'danger',
            },
          ],
        },
      ],
    };

    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      return res.ok;
    } catch (err) {
      this.logger.error(
        'Failed to send shorts generation failure Slack notification:',
        err,
      );
      return false;
    }
  }

  async notifyWinningNumberDrawDelayed(
    data: WinningNumberDrawDelayedNotification,
  ): Promise<boolean> {
    const webhookUrl = process.env.SLACK_WEBHOOK_URL;
    if (!webhookUrl) {
      this.logger.debug(
        'SLACK_WEBHOOK_URL is not set. Skipping draw delayed Slack notification.',
      );
      return false;
    }

    const nowKst = new Date().toLocaleString('ko-KR', {
      timeZone: 'Asia/Seoul',
    });
    const adminUrl = this.buildAdminUrl('SYSTEM');
    const isFinal = data.phase === 'LATE_RETRY';
    const headerText = isFinal
      ? '🚨 [최종 경보] 토요일 로또 추첨 미갱신 (2차 재시도 실패)'
      : '⚠️ 토요일 로또 추첨번호 갱신 지연 경보';
    const guidance = isFinal
      ? '22:00 자동 2차 재시도까지 완료했으나 동행복권 API가 아직 갱신되지 않았습니다. 국가 행사·방송 지연 여부를 확인 후 관리자 화면에서 수동 갱신해 주세요.'
      : '국가 행사·방송 지연 등으로 동행복권 API가 아직 갱신되지 않았습니다. 22:00 KST에 자동 2차 재시도가 예정되어 있으며, 필요 시 관리자 화면에서 수동 갱신할 수 있습니다.';

    const payload = {
      text: `${headerText} · 예상 제 ${data.expectedEpisode}회`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: headerText,
            emoji: true,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*예상 회차:* 제 ${data.expectedEpisode}회 (현재 DB 최신: 제 ${data.lastDrawnEpisode}회)\n*시도 횟수:* ${data.attempts}회 모두 미갱신\n*발생 시각:* ${nowKst}\n*안내:* ${guidance}`,
          },
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: '관리자 시스템 화면 열기',
                emoji: false,
              },
              url: adminUrl,
              style: 'danger',
            },
          ],
        },
      ],
    };

    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      return res.ok;
    } catch (err) {
      this.logger.error(
        'Failed to send winning number draw delayed Slack notification:',
        err,
      );
      return false;
    }
  }

  async notifyChatLoungeSummaryFailed(
    data: ChatLoungeSummaryFailedNotification,
  ): Promise<boolean> {
    const webhookUrl = process.env.SLACK_WEBHOOK_URL;
    if (!webhookUrl) {
      this.logger.debug(
        'SLACK_WEBHOOK_URL is not set. Skipping chat lounge summary failure Slack notification.',
      );
      return false;
    }

    const nowKst = new Date().toLocaleString('ko-KR', {
      timeZone: 'Asia/Seoul',
    });
    const adminUrl = this.buildAdminUrl('CHAT_LOUNGE');
    const isGlobal = data.scope === 'GLOBAL_PRE_DRAW';
    const scopeLabel = isGlobal
      ? '토요일 18시 종합 브리핑'
      : '일일 23시 채팅방 요약';
    const headerText = `🚨 로또 토론방 AI ${scopeLabel} 실패`;

    const failedDetails =
      data.failedRooms && data.failedRooms.length > 0
        ? data.failedRooms
            .map((r) => `• *${r.roomTitle}* (\`${r.roomSlug}\`): ${r.error}`)
            .join('\n')
        : `• ${data.errorMessage || '알 수 없는 오류'}`;

    const rawSectionText = `*대상 회차:* 제 ${data.round}회 (${data.summaryDate})\n*모델:* \`${data.modelName}\`\n*발생 시각:* ${nowKst}\n\n*실패 내역:*\n${failedDetails}`;
    const sectionText =
      rawSectionText.length > 2800
        ? `${rawSectionText.slice(0, 2785)}\n…(이하 생략)`
        : rawSectionText;

    const payload = {
      text: `${headerText} (제 ${data.round}회 / ${data.summaryDate})`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: headerText,
            emoji: true,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: sectionText,
          },
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: '토론방 관리에서 실패 방 수동 실행',
                emoji: false,
              },
              url: adminUrl,
              style: 'danger',
            },
          ],
        },
      ],
    };

    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      return res.ok;
    } catch (err) {
      this.logger.error(
        'Failed to send chat lounge summary failure Slack notification:',
        err,
      );
      return false;
    }
  }

  async notifyChatLoungeSummaryDegraded(
    data: ChatLoungeSummaryDegradedNotification,
  ): Promise<boolean> {
    const webhookUrl = process.env.SLACK_WEBHOOK_URL;
    if (!webhookUrl || data.degradedRooms.length === 0) {
      return false;
    }

    const nowKst = new Date().toLocaleString('ko-KR', {
      timeZone: 'Asia/Seoul',
    });
    const adminUrl = this.buildAdminUrl('CHAT_LOUNGE');
    const headerText = '⚠️ 로또 토론방 AI 요약 폴백 모델 전환 안내';
    const roomLines = data.degradedRooms
      .map(
        (r) =>
          `• *${r.roomTitle}* (\`${r.roomSlug}\`): \`${r.usedModel}\`로 요약 완료`,
      )
      .join('\n');

    const rawSectionText = `*대상 회차:* 제 ${data.round}회 (${data.summaryDate})\n*주 모델:* \`${data.primaryModel}\` (일시 장애로 보조 모델 자동 전환)\n*발생 시각:* ${nowKst}\n\n*전환 완료 방:*\n${roomLines}`;
    const sectionText =
      rawSectionText.length > 2800
        ? `${rawSectionText.slice(0, 2785)}\n…(이하 생략)`
        : rawSectionText;

    const payload = {
      text: `${headerText} (제 ${data.round}회 / ${data.summaryDate})`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: headerText,
            emoji: true,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: sectionText,
          },
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: '토론방 관리 확인',
                emoji: false,
              },
              url: adminUrl,
            },
          ],
        },
      ],
    };

    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      return res.ok;
    } catch (err) {
      this.logger.error(
        'Failed to send chat lounge summary degraded Slack notification:',
        err,
      );
      return false;
    }
  }
}
