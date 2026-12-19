import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CommandBus } from '@nestjs/cqrs';
import { HacttoCronExpression } from './hactto-cron-expression.enum';
import { FetchRecentWinningNumberCommand } from '../../modules/number/application/commands/fetch-recent-winning-number.command';
import { FetchWinningShopsCommand } from '../../modules/number/application/commands/fetch-winning-shops.command';
import { WinningShopRankingService } from '../../modules/number/application/services/winning-shop-ranking.service';
import { AnalyzeCommand } from '../../modules/lottery-analysis/application/commands/analyze.command';
import { PublishAiWeeklyBriefingCommand } from '../../modules/lottery-analysis/application/commands/publish-ai-weekly-briefing.command';
import { PublishAiQuantAnalysisCommand } from '../../modules/lottery-analysis/application/commands/publish-ai-quant-analysis.command';
import { GenerateShortsJobCommand } from '../../modules/youtube-shorts/application/commands/generate-shorts-job.command';
import { drawDateToEpisode } from '../../modules/youtube-shorts/domain/services/weather-similarity.service';
import { KmaWeatherService } from '../../modules/youtube-shorts/infrastructure/services/kma-weather.service';
import { SlackNotifierService } from '../services/slack-notifier.service';
import { ShortsDayType, ShortsJobStatus } from '../../generated/prisma/client';
import { SystemStatusService } from '../utils/system-status/system-status.service';
import {
  IHonRepository,
  HON_REPOSITORY_TOKEN,
} from '../../modules/user/domain/ports/hon.port';
import {
  IPaymentRepository,
  PAYMENT_REPOSITORY_TOKEN,
} from '../../modules/user/domain/ports/payment.port';
import { EVENT_PAYMENT_KEY_PREFIX } from '../../modules/user/application/payment.service';
import { randomUUID } from 'crypto';
import { prisma } from '../../libs/prisma';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class TaskService {
  private readonly logger = new Logger(TaskService.name);
  private isFetchingWinningNumbers = false;
  private isRenewingSubscriptions = false;
  private isProcessingAdminHonEvents = false;

  constructor(
    private readonly commandBus: CommandBus,
    private readonly systemStatusService: SystemStatusService,
    @Inject(HON_REPOSITORY_TOKEN)
    private readonly honRepository: IHonRepository,
    @Inject(PAYMENT_REPOSITORY_TOKEN)
    private readonly paymentRepository: IPaymentRepository,
    @Optional() private readonly kmaWeatherService?: KmaWeatherService,
    @Optional() private readonly slackNotifierService?: SlackNotifierService,
    @Optional()
    private readonly winningShopRankingService?: WinningShopRankingService,
  ) {}

  @Cron(HacttoCronExpression.SATURDAY_AT_9PM, {
    name: '추첨·분석 시간 사이트 잠금 (토 21:00)',
    timeZone: 'Asia/Seoul',
  })
  async lockSiteForAnalysis() {
    this.logger.debug(
      '🔒 Locking site for winning number drawing and analysis...',
    );
    await this.systemStatusService.setAnalysisStatus(true);
    const today = new Date();
    const estTime = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
      21,
      12,
      0,
    );
    await this.systemStatusService.updateProgress(
      0,
      '당첨번호 추첨 대기 중',
      estTime.toISOString(),
    );
  }

  @Cron(HacttoCronExpression.SATURDAY_AT_9PM, {
    name: '당첨번호 자동 수집 1차 (토 21:00)',
    timeZone: 'Asia/Seoul',
  })
  async fetchRecentWinningNumbers() {
    await this.runWinningNumberFetchCycle({
      maxRetries: 15,
      retryIntervalMs: 2 * 60 * 1000,
      phase: 'PRIMARY',
      updateProgress: true,
    });
  }

  @Cron(HacttoCronExpression.SATURDAY_AT_10PM, {
    name: '당첨번호 지연 재수집 2차 (토 22:00)',
    timeZone: 'Asia/Seoul',
  })
  async retryDelayedWinningNumbers() {
    await this.runWinningNumberFetchCycle({
      maxRetries: 10,
      retryIntervalMs: 3 * 60 * 1000,
      phase: 'LATE_RETRY',
      updateProgress: false,
    });
  }

  private async runWinningNumberFetchCycle(options: {
    maxRetries: number;
    retryIntervalMs: number;
    phase: 'PRIMARY' | 'LATE_RETRY';
    updateProgress: boolean;
  }) {
    if (this.isFetchingWinningNumbers) {
      this.logger.warn(
        `fetchRecentWinningNumbers (${options.phase}) is already running. Skipping duplicate execution.`,
      );
      return;
    }
    this.isFetchingWinningNumbers = true;
    this.logger.debug(
      `🚀 Starting fetch recent winning numbers job (${options.phase})...`,
    );
    const { maxRetries, retryIntervalMs, phase, updateProgress } = options;
    let lastKnownEpisode = 0;

    try {
      const todayKstDate = this.getTodayKstDateString();
      const expectedTodayEpisode = drawDateToEpisode(todayKstDate);
      if (expectedTodayEpisode !== null) {
        try {
          const latestDrawn = await prisma.winningNumber?.findFirst({
            where: { isDrawn: true },
            orderBy: { episode: 'desc' },
            select: { episode: true },
          });
          if (latestDrawn) {
            lastKnownEpisode = latestDrawn.episode;
          }
          if (latestDrawn && latestDrawn.episode >= expectedTodayEpisode) {
            this.logger.log(
              `Episode ${expectedTodayEpisode} (${todayKstDate}) is already drawn in DB (latest: ${latestDrawn.episode}). Skipping ${phase} fetch cycle.`,
            );
            await this.systemStatusService.setAnalysisStatus(false);
            return;
          }
        } catch (checkError) {
          this.logger.warn(
            `Failed to pre-check latest drawn episode before ${phase} cycle: ${checkError instanceof Error ? checkError.message : String(checkError)}`,
          );
        }
      }

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          if (updateProgress) {
            const today = new Date();
            const estTime = new Date(
              today.getFullYear(),
              today.getMonth(),
              today.getDate(),
              21,
              12,
              0,
            );
            await this.systemStatusService.updateProgress(
              5,
              `신규 당첨번호 확인 중 (시도 ${attempt}/${maxRetries})`,
              estTime.toISOString(),
            );
          }

          this.logger.debug(
            `Executing FetchRecentWinningNumberCommand [${phase}] (Attempt ${attempt}/${maxRetries})...`,
          );
          const result = (await this.commandBus.execute(
            new FetchRecentWinningNumberCommand(),
          )) as {
            status: 'success' | 'already_drawn' | 'waiting_new_episode';
            episode: number;
          };

          if (result?.episode) {
            lastKnownEpisode = result.episode;
          }

          this.logger.debug(
            `Command execution result [${phase}]: ${JSON.stringify(result)}`,
          );

          if (result.status === 'success') {
            this.logger.debug(
              `🎉 Successfully drew episode ${result.episode}. Triggering reliability analysis...`,
            );
            await this.commandBus.execute(new AnalyzeCommand());
            this.logger.debug(
              `Reliability analysis completed for episode ${result.episode}.`,
            );

            this.logger.debug(`Triggering winning shops synchronization...`);
            await this.commandBus.execute(new FetchWinningShopsCommand());
            await this.winningShopRankingService?.invalidateCache();
            this.logger.debug(`Winning shops synchronization completed.`);

            await this.triggerSaturdayUserWinnersShorts(result.episode);
            return;
          }

          if (result.status === 'already_drawn') {
            this.logger.debug(
              `Episode ${result.episode} is already drawn. Unlocking site immediately.`,
            );
            await this.systemStatusService.setAnalysisStatus(false);
            return;
          }

          this.logger.debug(
            `Expected new episode is not published yet (returned episode ${result.episode}). Waiting for retry...`,
          );
        } catch (error) {
          this.logger.error(`Error on attempt ${attempt} [${phase}]:`, error);
        }

        if (attempt < maxRetries) {
          this.logger.debug(
            `Waiting ${retryIntervalMs / 1000}s before next retry...`,
          );
          await new Promise((resolve) => setTimeout(resolve, retryIntervalMs));
        }
      }

      this.logger.warn(
        `⚠️ Reached max retries [${phase}] without drawing new numbers. Unlocking site as fallback.`,
      );
      await this.systemStatusService.setAnalysisStatus(false);

      if (lastKnownEpisode === 0) {
        try {
          const latest = await prisma.winningNumber.findFirst({
            where: { isDrawn: true },
            orderBy: { episode: 'desc' },
            select: { episode: true },
          });
          lastKnownEpisode = latest?.episode ?? 0;
        } catch {
          // ignore fallback lookup error
        }
      }

      void this.slackNotifierService?.notifyWinningNumberDrawDelayed({
        expectedEpisode: lastKnownEpisode + 1,
        lastDrawnEpisode: lastKnownEpisode,
        attempts: maxRetries,
        phase,
      });
    } finally {
      this.isFetchingWinningNumbers = false;
    }
  }

  private getTodayKstDateString(now = new Date()): string {
    const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    const year = kst.getUTCFullYear();
    const month = String(kst.getUTCMonth() + 1).padStart(2, '0');
    const day = String(kst.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private async triggerSaturdayUserWinnersShorts(episode: number) {
    if (
      process.env.SHORTS_AUTO_GENERATE_ENABLED === 'false' ||
      process.env.SHORTS_WEEKEND_EVENING_ENABLED === 'false' ||
      process.env.SHORTS_WEEKEND_SAT_ENABLED === 'false'
    ) {
      return;
    }
    this.logger.debug(
      `🎬 Triggering chained Saturday 22:00 User Winners Shorts for episode ${episode}...`,
    );
    try {
      await this.commandBus.execute(
        new GenerateShortsJobCommand(ShortsDayType.SAT_USER_WINNERS, episode),
      );
    } catch (error: any) {
      this.logger.error(
        `Failed to generate Saturday User Winners Shorts for episode ${episode}:`,
        error,
      );
      void this.slackNotifierService?.notifyShortsGenerationFailed({
        episode,
        dayType: ShortsDayType.SAT_USER_WINNERS,
        errorMessage: error?.message || String(error),
      });
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT, {
    name: '정기 구독 자동 갱신 (매일 00:00)',
    timeZone: 'Asia/Seoul',
  })
  async renewSubscriptions() {
    if (this.isRenewingSubscriptions) {
      this.logger.warn(
        'renewSubscriptions is already running. Skipping duplicate execution.',
      );
      return;
    }
    this.isRenewingSubscriptions = true;
    this.logger.debug('🔄 Starting daily subscription renewal batch job...');
    const now = new Date();
    try {
      const expiredSubs =
        await this.honRepository.findExpiredSubscriptions(now);
      this.logger.debug(`Found ${expiredSubs.length} subscriptions to renew.`);

      for (const sub of expiredSubs) {
        try {
          this.logger.log(`Processing renewal for user: ${sub.userId}`);

          // 1. 새로운 결제 ID 및 관련 파라미터 생성
          const paymentId = randomUUID();
          const amount = sub.plan === 'MONTHLY' ? 12000 : 100000;
          const orderName =
            sub.plan === 'MONTHLY'
              ? '월간 무제한 구독 (갱신)'
              : '연간 무제한 구독 (갱신)';

          // 2. 이벤트 체험 구독은 외부 PG 청구 없이 만료 처리 (정식 PG 연동 시 어댑터 연결)
          const isEventSubscription = sub.billingKey.startsWith(
            EVENT_PAYMENT_KEY_PREFIX,
          );
          const isLiveMode =
            (process.env.PAYMENT_MODE || 'EVENT').toUpperCase() === 'LIVE';

          if (isEventSubscription && !isLiveMode) {
            // 이벤트 기간 중에는 체험 구독 갱신 흐름을 동일하게 유지
            const approvedAt = new Date();
            await this.paymentRepository.saveEvent({
              paymentId,
              version: 1,
              eventType: 'PaymentRequested',
              payload: {
                userId: sub.userId,
                amount,
                orderId: `renew-${paymentId}`,
                orderName,
              },
            });

            await this.paymentRepository.saveEvent({
              paymentId,
              version: 2,
              eventType: 'PaymentApproved',
              payload: {
                paymentKey: sub.billingKey,
                approvedAt,
              },
            });

            await this.paymentRepository.saveProjection({
              paymentId,
              userId: sub.userId,
              amount,
              orderId: `renew-${paymentId}`,
              orderName,
              status: 'PAID',
              paymentKey: sub.billingKey,
              approvedAt,
              createdAt: approvedAt,
              updatedAt: approvedAt,
            });

            const nextPaymentAt = new Date(sub.nextPaymentAt);
            const endsAt = new Date(sub.endsAt);
            if (sub.plan === 'MONTHLY') {
              nextPaymentAt.setMonth(nextPaymentAt.getMonth() + 1);
              endsAt.setMonth(endsAt.getMonth() + 1);
            } else {
              nextPaymentAt.setFullYear(nextPaymentAt.getFullYear() + 1);
              endsAt.setFullYear(endsAt.getFullYear() + 1);
            }

            await this.paymentRepository.saveEvent({
              paymentId,
              version: 3,
              eventType: 'SubscriptionRenewed',
              payload: {
                userId: sub.userId,
                plan: sub.plan,
                nextPaymentAt,
              },
            });

            await this.honRepository.saveSubscription({
              userId: sub.userId,
              plan: sub.plan,
              status: 'ACTIVE',
              billingKey: sub.billingKey,
              nextPaymentAt,
              startsAt: sub.startsAt,
              endsAt,
            });

            this.logger.log(
              `Successfully renewed event subscription for user: ${sub.userId}`,
            );
          } else {
            this.logger.warn(
              `Expiring subscription for user ${sub.userId} (no active PG billing adapter or event ended).`,
            );

            await this.paymentRepository.saveEvent({
              paymentId,
              version: 1,
              eventType: 'SubscriptionRenewalFailed',
              payload: {
                userId: sub.userId,
                reason: isEventSubscription
                  ? 'Event period ended'
                  : 'PG billing adapter not configured',
              },
            });

            await this.honRepository.saveSubscription({
              ...sub,
              status: 'EXPIRED',
              updatedAt: new Date(),
            });
          }
        } catch (subError) {
          this.logger.error(
            `Error renewing subscription for user ${sub.userId}:`,
            subError,
          );
        }
      }
    } catch (error) {
      this.logger.error(
        'Error occurred during subscription renewal job:',
        error,
      );
    } finally {
      this.isRenewingSubscriptions = false;
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT, {
    name: '관리자 HON·구독권 이벤트 처리 (매일 00:00)',
    timeZone: 'Asia/Seoul',
  })
  async processAdminHonEvents() {
    if (this.isProcessingAdminHonEvents) {
      this.logger.warn(
        'processAdminHonEvents is already running. Skipping duplicate execution.',
      );
      return;
    }
    this.isProcessingAdminHonEvents = true;
    this.logger.log('🔄 Starting daily admin HON events processing...');
    const now = new Date();
    try {
      const activeEvents = await prisma.adminHonEventSetting.findMany({
        where: {
          isActive: true,
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gte: now } }],
        },
      });

      if (activeEvents.length === 0) {
        this.logger.log('실행할 활성 HON 이벤트가 없습니다.');
        return;
      }

      for (const event of activeEvents) {
        this.logger.log(
          `Processing event ${event.id} (Type: ${event.type}, Amount: ${event.amount})`,
        );

        if (event.type === 'RESET') {
          // freeBalance < amount 인 유저만 대상
          const eligibleHons = await prisma.hon.findMany({
            where: { freeBalance: { lt: event.amount } },
            select: { userId: true, freeBalance: true, paidBalance: true },
          });

          if (eligibleHons.length === 0) continue;

          const honEventData = eligibleHons.map((hon) => ({
            userId: hon.userId,
            type: 'ADMIN_PROVISION',
            amount: event.amount - hon.freeBalance,
            freeAmount: event.amount - hon.freeBalance,
            paidAmount: 0,
            balance: event.amount + hon.paidBalance,
            description: '자동 이벤트 초기화',
          }));

          await prisma.$transaction([
            prisma.honEvent.createMany({ data: honEventData }),
            prisma.hon.updateMany({
              where: { freeBalance: { lt: event.amount } },
              data: { freeBalance: event.amount },
            }),
          ]);
          this.logger.log(
            `Reset ${eligibleHons.length} users' HON to ${event.amount}.`,
          );
        } else if (event.type === 'ADD') {
          const allHons = await prisma.hon.findMany({
            select: { userId: true, freeBalance: true, paidBalance: true },
          });

          if (allHons.length === 0) continue;

          const honEventData = allHons.map((hon) => ({
            userId: hon.userId,
            type: 'ADMIN_PROVISION',
            amount: event.amount,
            freeAmount: event.amount,
            paidAmount: 0,
            balance: hon.freeBalance + hon.paidBalance + event.amount,
            description: '자동 이벤트 지급',
          }));

          await prisma.$transaction([
            prisma.honEvent.createMany({ data: honEventData }),
            prisma.hon.updateMany({
              data: { freeBalance: { increment: event.amount } },
            }),
          ]);
          this.logger.log(
            `Added ${event.amount} HON to ${allHons.length} users.`,
          );
        } else if (event.type === 'SUBSCRIPTION') {
          const activeUsers = await prisma.user.findMany({
            where: { deletedAt: null },
            select: {
              id: true,
              subscription: {
                select: {
                  userId: true,
                  endsAt: true,
                  status: true,
                },
              },
            },
          });

          if (activeUsers.length === 0) continue;

          const addMs = event.amount * 24 * 60 * 60 * 1000;
          await Promise.all(
            activeUsers.map((u) => {
              const baseTime =
                u.subscription &&
                u.subscription.status === 'ACTIVE' &&
                new Date(u.subscription.endsAt) > now
                  ? new Date(u.subscription.endsAt).getTime()
                  : now.getTime();
              const nextEndsAt = new Date(baseTime + addMs);

              return prisma.subscription.upsert({
                where: { userId: u.id },
                update: {
                  status: 'ACTIVE',
                  endsAt: nextEndsAt,
                  nextPaymentAt: nextEndsAt,
                },
                create: {
                  userId: u.id,
                  plan: 'EVENT',
                  status: 'ACTIVE',
                  billingKey: 'EVENT_PROVISION',
                  startsAt: now,
                  endsAt: nextEndsAt,
                  nextPaymentAt: nextEndsAt,
                },
              });
            }),
          );
          this.logger.log(
            `Granted/extended ${event.amount}-day subscription to ${activeUsers.length} users.`,
          );
        }
      }
    } catch (error) {
      this.logger.error('자동 HON 이벤트 처리 중 오류 발생:', error);
    } finally {
      this.isProcessingAdminHonEvents = false;
    }
  }
  @Cron(CronExpression.EVERY_DAY_AT_3AM, {
    name: '미사용 로컬 첨부 이미지 정리 (매일 03:00)',
    timeZone: 'Asia/Seoul',
  })
  async cleanupOrphanedLocalImages() {
    this.logger.debug('🗑️ Starting orphaned local images cleanup...');
    try {
      const attachmentsDir = path.join(
        __dirname,
        '..',
        '..',
        '..',
        '..',
        'attachments',
      );

      if (!fs.existsSync(attachmentsDir)) {
        this.logger.warn(
          'Skipping local cleanup: attachments directory not found.',
        );
        return;
      }

      // 1. Fetch all imageUrls from DB
      const postsWithImages = await prisma.post.findMany({
        where: { imageUrl: { not: null } },
        select: { imageUrl: true },
      });

      // Store raw keys from the URL
      const activeKeys = new Set<string>();
      postsWithImages.forEach((post) => {
        if (post.imageUrl) {
          try {
            const url = new URL(post.imageUrl);
            activeKeys.add(path.basename(url.pathname));
          } catch (e) {
            console.error(e);
          }
        }
      });

      // Also get avatars to prevent deleting user profile pictures
      const usersWithAvatars = await prisma.user.findMany({
        where: { avatarUrl: { not: null } },
        select: { avatarUrl: true },
      });
      usersWithAvatars.forEach((user) => {
        if (user.avatarUrl) {
          try {
            const url = new URL(user.avatarUrl);
            activeKeys.add(path.basename(url.pathname));
          } catch (e) {
            console.error(e);
          }
        }
      });

      // 2. Iterate over local files
      const files = await fs.promises.readdir(attachmentsDir);
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      let totalDeleted = 0;

      for (const file of files) {
        // Skip hidden files
        if (file.startsWith('.')) continue;

        const filePath = path.join(attachmentsDir, file);
        const stats = await fs.promises.stat(filePath);

        if (stats.isFile() && stats.mtime < twentyFourHoursAgo) {
          if (!activeKeys.has(file)) {
            await fs.promises.unlink(filePath);
            totalDeleted++;
          }
        }
      }

      this.logger.debug(
        `✅ Local cleanup completed. Deleted ${totalDeleted} orphaned files.`,
      );
    } catch (err) {
      this.logger.error('Local cleanup job failed:', err);
    }
  }

  @Cron(HacttoCronExpression.SATURDAY_AT_2PM, {
    name: 'AI 주간 브리핑 게시글 발행 (토 14:00)',
    timeZone: 'Asia/Seoul',
  })
  async publishWeeklyAiBriefing() {
    if (process.env.AI_AUTO_POST_ENABLED === 'false') {
      this.logger.log(
        'AI_AUTO_POST_ENABLED is false. Skipping Saturday AI knowhow briefing.',
      );
      return;
    }

    this.logger.debug(
      '🤖 Triggering Saturday 14:00 KST AI Knowhow Briefing (AI ONE-PICK & Weather)...',
    );
    try {
      await this.commandBus.execute(new PublishAiWeeklyBriefingCommand());
    } catch (error) {
      this.logger.error('Failed to publish Saturday AI briefing:', error);
    }
  }

  @Cron(HacttoCronExpression.SUNDAY_AT_2PM, {
    name: 'AI 퀀트 심층 분석 게시글 발행 (일 14:00)',
    timeZone: 'Asia/Seoul',
  })
  async publishSundayAiQuantAnalysis() {
    if (process.env.AI_AUTO_POST_ENABLED === 'false') {
      this.logger.log(
        'AI_AUTO_POST_ENABLED is false. Skipping Sunday AI quant analysis.',
      );
      return;
    }

    this.logger.debug(
      '📊 Triggering Sunday 14:00 KST AI Quantitative Analysis Report...',
    );
    try {
      await this.commandBus.execute(new PublishAiQuantAnalysisCommand());
    } catch (error) {
      this.logger.error('Failed to publish Sunday AI quant analysis:', error);
    }
  }

  // ── 07:00 출근길 슬롯 (전날 14:00 KST 사전 생성 → 검수 후 다음 날 07:00 예약 업로드) ──

  @Cron(HacttoCronExpression.SUNDAY_AT_2PM, {
    name: '숏츠 생성: 월 07:00 국내로또 퀴즈 (일 14:00)',
    timeZone: 'Asia/Seoul',
  })
  async generateMondayTriviaShorts() {
    if (process.env.SHORTS_AUTO_GENERATE_ENABLED === 'false') return;
    this.logger.debug(
      '🎬 Triggering Sunday 14:00 KST -> Monday 07:00 Lotto Trivia Shorts (국내 로또 퀴즈) generation...',
    );
    try {
      await this.commandBus.execute(
        new GenerateShortsJobCommand(ShortsDayType.MON_TRIVIA),
      );
    } catch (error: any) {
      this.logger.error('Failed to generate Monday Trivia Shorts:', error);
      void this.slackNotifierService?.notifyShortsGenerationFailed({
        dayType: ShortsDayType.MON_TRIVIA,
        errorMessage: error?.message || String(error),
      });
    }
  }

  @Cron(HacttoCronExpression.MONDAY_AT_2PM, {
    name: '숏츠 생성: 화 07:00 수학 퀴즈 (월 14:00)',
    timeZone: 'Asia/Seoul',
  })
  async generateTuesdayTriviaShorts() {
    if (process.env.SHORTS_AUTO_GENERATE_ENABLED === 'false') return;
    this.logger.debug(
      '🎬 Triggering Monday 14:00 KST -> Tuesday 07:00 Lotto Trivia Shorts (수학·숫자 퀴즈) generation...',
    );
    try {
      await this.commandBus.execute(
        new GenerateShortsJobCommand(ShortsDayType.TUE_TRIVIA),
      );
    } catch (error: any) {
      this.logger.error('Failed to generate Tuesday Trivia Shorts:', error);
      void this.slackNotifierService?.notifyShortsGenerationFailed({
        dayType: ShortsDayType.TUE_TRIVIA,
        errorMessage: error?.message || String(error),
      });
    }
  }

  @Cron(HacttoCronExpression.TUESDAY_AT_2PM, {
    name: '숏츠 생성: 수 07:00 해외로또 퀴즈 (화 14:00)',
    timeZone: 'Asia/Seoul',
  })
  async generateWednesdayTriviaShorts() {
    if (process.env.SHORTS_AUTO_GENERATE_ENABLED === 'false') return;
    this.logger.debug(
      '🎬 Triggering Tuesday 14:00 KST -> Wednesday 07:00 Lotto Trivia Shorts (해외·세계 로또 퀴즈) generation...',
    );
    try {
      await this.commandBus.execute(
        new GenerateShortsJobCommand(ShortsDayType.WED_TRIVIA),
      );
    } catch (error: any) {
      this.logger.error('Failed to generate Wednesday Trivia Shorts:', error);
      void this.slackNotifierService?.notifyShortsGenerationFailed({
        dayType: ShortsDayType.WED_TRIVIA,
        errorMessage: error?.message || String(error),
      });
    }
  }

  @Cron(HacttoCronExpression.WEDNESDAY_AT_2PM, {
    name: '숏츠 생성: 목 07:00 과학 퀴즈 (수 14:00)',
    timeZone: 'Asia/Seoul',
  })
  async generateThursdayTriviaShorts() {
    if (process.env.SHORTS_AUTO_GENERATE_ENABLED === 'false') return;
    this.logger.debug(
      '🎬 Triggering Wednesday 14:00 KST -> Thursday 07:00 Lotto Trivia Shorts (과학·확률 퀴즈) generation...',
    );
    try {
      await this.commandBus.execute(
        new GenerateShortsJobCommand(ShortsDayType.THU_TRIVIA),
      );
    } catch (error: any) {
      this.logger.error('Failed to generate Thursday Trivia Shorts:', error);
      void this.slackNotifierService?.notifyShortsGenerationFailed({
        dayType: ShortsDayType.THU_TRIVIA,
        errorMessage: error?.message || String(error),
      });
    }
  }

  @Cron(HacttoCronExpression.THURSDAY_AT_2PM, {
    name: '숏츠 생성: 금 07:00 AI 5조합 추천 (목 14:00)',
    timeZone: 'Asia/Seoul',
  })
  async generateFridayRecommendShorts() {
    if (process.env.SHORTS_AUTO_GENERATE_ENABLED === 'false') return;
    this.logger.debug(
      '🎬 Triggering Thursday 14:00 KST -> Friday 07:00 Lotto Recommendation Shorts generation...',
    );
    try {
      await this.commandBus.execute(
        new GenerateShortsJobCommand(ShortsDayType.FRI_RECOMMEND),
      );
    } catch (error: any) {
      this.logger.error(
        'Failed to generate Friday Recommendation Shorts:',
        error,
      );
      void this.slackNotifierService?.notifyShortsGenerationFailed({
        dayType: ShortsDayType.FRI_RECOMMEND,
        errorMessage: error?.message || String(error),
      });
    }
  }

  // ── 18:00 퇴근길 슬롯 (당일 09:00 KST 생성 → 검수 후 당일 18:00 예약 업로드) ──

  @Cron(HacttoCronExpression.MONDAY_AT_9AM, {
    name: '숏츠 생성: 월 18:00 주간 번호 시그널 (월 09:00)',
    timeZone: 'Asia/Seoul',
  })
  async generateMondayEveningTrendShorts() {
    if (
      process.env.SHORTS_AUTO_GENERATE_ENABLED === 'false' ||
      process.env.SHORTS_EVENING_WEEKDAY_ENABLED === 'false'
    ) {
      return;
    }
    this.logger.debug(
      '🎬 Triggering Monday 09:00 KST -> 18:00 Weekly Trend Shorts generation...',
    );
    try {
      await this.commandBus.execute(
        new GenerateShortsJobCommand(ShortsDayType.MON_EVENING_TREND),
      );
    } catch (error: any) {
      this.logger.error(
        'Failed to generate Monday Evening Trend Shorts:',
        error,
      );
      void this.slackNotifierService?.notifyShortsGenerationFailed({
        dayType: ShortsDayType.MON_EVENING_TREND,
        errorMessage: error?.message || String(error),
      });
    }
  }

  @Cron(HacttoCronExpression.TUESDAY_AT_9AM, {
    name: '숏츠 생성: 화 18:00 극한 조합 백테스트 (화 09:00)',
    timeZone: 'Asia/Seoul',
  })
  async generateTuesdayEveningBacktestShorts() {
    if (
      process.env.SHORTS_AUTO_GENERATE_ENABLED === 'false' ||
      process.env.SHORTS_EVENING_WEEKDAY_ENABLED === 'false'
    ) {
      return;
    }
    this.logger.debug(
      '🎬 Triggering Tuesday 09:00 KST -> 18:00 Extreme Backtest Shorts generation...',
    );
    try {
      await this.commandBus.execute(
        new GenerateShortsJobCommand(ShortsDayType.TUE_EVENING_BACKTEST),
      );
    } catch (error: any) {
      this.logger.error(
        'Failed to generate Tuesday Evening Backtest Shorts:',
        error,
      );
      void this.slackNotifierService?.notifyShortsGenerationFailed({
        dayType: ShortsDayType.TUE_EVENING_BACKTEST,
        errorMessage: error?.message || String(error),
      });
    }
  }

  @Cron(HacttoCronExpression.WEDNESDAY_AT_9AM, {
    name: '숏츠 생성: 수 18:00 정량 이상 감지 (수 09:00)',
    timeZone: 'Asia/Seoul',
  })
  async generateWednesdayEveningFactcheckShorts() {
    if (
      process.env.SHORTS_AUTO_GENERATE_ENABLED === 'false' ||
      process.env.SHORTS_EVENING_WEEKDAY_ENABLED === 'false'
    ) {
      return;
    }
    this.logger.debug(
      '🎬 Triggering Wednesday 09:00 KST -> 18:00 Quantitative Anomaly Detection Shorts generation...',
    );
    try {
      await this.commandBus.execute(
        new GenerateShortsJobCommand(ShortsDayType.WED_EVENING_ANOMALY),
      );
    } catch (error: any) {
      this.logger.error(
        'Failed to generate Wednesday Evening Anomaly Shorts:',
        error,
      );
      void this.slackNotifierService?.notifyShortsGenerationFailed({
        dayType: ShortsDayType.WED_EVENING_ANOMALY,
        errorMessage: error?.message || String(error),
      });
    }
  }

  @Cron(HacttoCronExpression.THURSDAY_AT_9AM, {
    name: '숏츠 생성: 목 18:00 AI 알고리즘 예고 (목 09:00)',
    timeZone: 'Asia/Seoul',
  })
  async generateThursdayEveningSignalShorts() {
    if (
      process.env.SHORTS_AUTO_GENERATE_ENABLED === 'false' ||
      process.env.SHORTS_EVENING_WEEKDAY_ENABLED === 'false'
    ) {
      return;
    }
    this.logger.debug(
      '🎬 Triggering Thursday 09:00 KST -> 18:00 AI Signal Shorts generation...',
    );
    try {
      await this.commandBus.execute(
        new GenerateShortsJobCommand(ShortsDayType.THU_EVENING_SIGNAL),
      );
    } catch (error: any) {
      this.logger.error(
        'Failed to generate Thursday Evening Signal Shorts:',
        error,
      );
      void this.slackNotifierService?.notifyShortsGenerationFailed({
        dayType: ShortsDayType.THU_EVENING_SIGNAL,
        errorMessage: error?.message || String(error),
      });
    }
  }

  @Cron(HacttoCronExpression.FRIDAY_AT_9AM, {
    name: '숏츠 생성: 금 18:00 게임 E PREMIUM 해부 (금 09:00)',
    timeZone: 'Asia/Seoul',
  })
  async generateFridayPremiumAnalysisShorts() {
    if (
      process.env.SHORTS_AUTO_GENERATE_ENABLED === 'false' ||
      process.env.SHORTS_EVENING_FRIDAY_ENABLED === 'false'
    ) {
      return;
    }
    this.logger.debug(
      '🎬 Triggering Friday 09:00 KST -> 18:00 Game E PREMIUM Analysis Shorts generation...',
    );
    try {
      await this.commandBus.execute(
        new GenerateShortsJobCommand(ShortsDayType.FRI_PREMIUM_ANALYSIS),
      );
    } catch (error: any) {
      this.logger.error(
        'Failed to generate Friday PREMIUM Analysis Shorts:',
        error,
      );
      void this.slackNotifierService?.notifyShortsGenerationFailed({
        dayType: ShortsDayType.FRI_PREMIUM_ANALYSIS,
        errorMessage: error?.message || String(error),
      });
    }
  }

  @Cron(HacttoCronExpression.SATURDAY_AT_9_30AM, {
    name: '숏츠 생성: 토 12:00 날씨 비교 & AI 원픽 (토 09:30)',
    timeZone: 'Asia/Seoul',
  })
  async generateSaturdayWeatherShorts() {
    if (process.env.SHORTS_AUTO_GENERATE_ENABLED === 'false') return;
    this.logger.debug(
      '🎬 Triggering Saturday 09:30 AM Weather-Matched Lotto Shorts generation...',
    );
    try {
      await this.commandBus.execute(
        new GenerateShortsJobCommand(ShortsDayType.SAT_WEATHER),
      );
    } catch (error) {
      this.logger.error('Failed to generate Saturday Weather Shorts:', error);
    }
  }

  @Cron(HacttoCronExpression.SUNDAY_AT_9_30AM, {
    name: '숏츠 생성: 일 12:00 추천 적중 복기 (일 09:30)',
    timeZone: 'Asia/Seoul',
  })
  async generateSundayReviewShorts() {
    if (process.env.SHORTS_AUTO_GENERATE_ENABLED === 'false') return;
    this.logger.debug(
      '🎬 Triggering Sunday 09:30 AM Lotto Winning Review Shorts generation...',
    );
    try {
      await this.commandBus.execute(
        new GenerateShortsJobCommand(ShortsDayType.SUN_REVIEW),
      );
    } catch (error) {
      this.logger.error('Failed to generate Sunday Review Shorts:', error);
    }
  }

  @Cron(HacttoCronExpression.SUNDAY_AT_3PM, {
    name: '숏츠 생성: 일 20:00 1등 번호 PREMIUM 역해부 (일 15:00)',
    timeZone: 'Asia/Seoul',
  })
  async generateSundayWinningPremiumShorts() {
    if (
      process.env.SHORTS_AUTO_GENERATE_ENABLED === 'false' ||
      process.env.SHORTS_WEEKEND_EVENING_ENABLED === 'false' ||
      process.env.SHORTS_WEEKEND_SUN_ENABLED === 'false'
    ) {
      return;
    }
    this.logger.debug(
      '🎬 Triggering Sunday 15:00 KST -> 20:00 1st-Place PREMIUM Profiling Shorts generation...',
    );
    try {
      await this.commandBus.execute(
        new GenerateShortsJobCommand(ShortsDayType.SUN_WINNING_PREMIUM),
      );
    } catch (error: any) {
      this.logger.error(
        'Failed to generate Sunday Winning PREMIUM Shorts:',
        error,
      );
      void this.slackNotifierService?.notifyShortsGenerationFailed({
        dayType: ShortsDayType.SUN_WINNING_PREMIUM,
        errorMessage: error?.message || String(error),
      });
    }
  }

  @Cron(HacttoCronExpression.SUNDAY_AT_1PM, {
    name: '최신 회차 추첨일 기상청 날씨 동기화 (일 13:00)',
    timeZone: 'Asia/Seoul',
  })
  async syncLatestEpisodeWeather() {
    if (!this.kmaWeatherService) {
      this.logger.warn(
        'KmaWeatherService is not available. Skipping latest episode weather sync.',
      );
      return;
    }
    this.logger.debug(
      '🌤️ Triggering Sunday 01:00 PM ASOS weather sync for latest drawn episode...',
    );
    try {
      const latestWinning = await prisma.winningNumber.findFirst({
        where: { isDrawn: true },
        orderBy: { episode: 'desc' },
      });
      if (!latestWinning) {
        this.logger.warn(
          'No drawn winning number found. Skipping episode weather sync.',
        );
        return;
      }
      await this.kmaWeatherService.syncEpisodeWeather(latestWinning.episode);
      this.logger.log(
        `Synced finalized ASOS weather for episode ${latestWinning.episode}.`,
      );
    } catch (error) {
      this.logger.error('Failed to sync latest episode ASOS weather:', error);
    }
  }

  @Cron(CronExpression.EVERY_HOUR, {
    name: '예약 YouTube 숏츠 자동 업로드 디스패치 (매시 정각)',
    timeZone: 'Asia/Seoul',
  })
  async dispatchScheduledYoutubeShorts() {
    if (process.env.SHORTS_AUTO_UPLOAD_ENABLED !== 'true') return;
    const pat = process.env.GITHUB_ACTIONS_PAT;
    if (!pat) return;

    try {
      const dueJobs = await prisma.youtubeShortsJob.findMany({
        where: {
          status: ShortsJobStatus.READY_FOR_REVIEW,
          scheduledUploadAt: { lte: new Date() },
        },
        orderBy: { scheduledUploadAt: 'asc' },
        take: 2,
      });

      const owner = process.env.GITHUB_REPO_OWNER || 'hactto95';
      const repo = process.env.GITHUB_CLIENT_REPO || 'hactto-client';
      const ref = process.env.GITHUB_WORKFLOW_REF || 'dev';

      for (const job of dueJobs) {
        const res = await fetch(
          `https://api.github.com/repos/${owner}/${repo}/actions/workflows/render-youtube-shorts.yml/dispatches`,
          {
            method: 'POST',
            headers: {
              Accept: 'application/vnd.github+json',
              Authorization: `Bearer ${pat}`,
              'X-GitHub-Api-Version': '2022-11-28',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ ref, inputs: { jobId: job.id } }),
            signal: AbortSignal.timeout(15000),
          },
        );

        if (res.ok) {
          await prisma.youtubeShortsJob.update({
            where: { id: job.id },
            data: {
              status: ShortsJobStatus.DISPATCHED,
              dispatchedAt: new Date(),
            },
          });
          this.logger.log(
            `Auto-dispatched scheduled YouTube Shorts job ${job.id}`,
          );
        }
      }
    } catch (error) {
      this.logger.error(
        'Failed to auto-dispatch scheduled YouTube Shorts:',
        error,
      );
    }
  }
}
