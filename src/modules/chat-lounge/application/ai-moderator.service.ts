import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma } from '../../../generated/prisma/client';
import {
  ChatLoungeSummaryDegradedRoom,
  ChatLoungeSummaryFailedRoom,
  SlackNotifierService,
} from '../../../common/services/slack-notifier.service';
import { prisma } from '../../../libs/prisma';
import {
  DailySummaryReference,
  ILlmSummarizerPort,
  LLM_SUMMARIZER_PORT,
  MentionedNumberSummaryItem,
  StructuredAiSummaryContent,
} from '../infrastructure/llm-summarizer.port';
import {
  DailySummaryJobState,
  LoungeRedisService,
} from '../infrastructure/lounge-redis.service';
import { LoungeGateway } from '../presentation/lounge.gateway';
import { NumberMentionAggregatorService } from './number-mention-aggregator.service';

export const AI_MODERATOR_THROTTLE_MS = Symbol('AI_MODERATOR_THROTTLE_MS');

export interface SummarySafetyResult {
  safe: boolean;
  reason?: string;
}

export interface RetrospectiveComparison {
  winningNumbers: number[];
  bonusNumber: number;
  matchedMentionedNumbers: number[];
}

export interface GlobalBriefingWithComparison {
  id: string;
  scope: string;
  roomId: string | null;
  round: number;
  summaryDate: string;
  title: string;
  content: unknown;
  mentionedNumbers: unknown;
  sourceMessageCount: number;
  modelName: string;
  promptTokens: number;
  completionTokens: number;
  isPublished: boolean;
  createdAt: Date;
  retrospectiveComparison: RetrospectiveComparison | null;
}

export interface DailyRoomSummariesRunResult {
  summaryDate: string;
  round: number;
  skipped: boolean;
  reason?: string;
  processedRooms: number;
  skippedRooms: number;
  summaryIds: string[];
  failedRooms: ChatLoungeSummaryFailedRoom[];
}

export interface DailySummaryProgressUpdate {
  totalRooms: number;
  completedRooms: number;
  processedRooms: number;
  skippedRooms: number;
  summaryIds: string[];
  failedRooms: ChatLoungeSummaryFailedRoom[];
  round: number;
}

export interface RunDailyRoomSummariesOptions {
  skipExistingRooms?: boolean;
  notifySlackOnFailure?: boolean;
  onProgress?: (progress: DailySummaryProgressUpdate) => Promise<void> | void;
}

export interface TriggerDailySummaryAsyncResult extends DailySummaryJobState {
  alreadyRunning: boolean;
}

const DAILY_JOB_LOCK_TTL_MS = 35 * 60 * 1000; // 35 minutes (30m room cap + 5m buffer)
const DAILY_JOB_STALLED_MS = 35 * 60 * 1000;
const DAILY_JOB_STATE_TTL_SEC = 3 * 60 * 60; // 3 hours

const SAFETY_PROHIBITED_PATTERNS: ReadonlyArray<{
  pattern: RegExp;
  label: string;
}> = [
  { pattern: /당첨\s*확정/, label: '당첨 확정' },
  { pattern: /무조건/, label: '무조건' },
  { pattern: /1등\s*보장/, label: '1등 보장' },
  { pattern: /필수\s*구매/, label: '필수 구매' },
  { pattern: /open\.kakao/i, label: 'open.kakao' },
  { pattern: /t\.me\//i, label: 't.me/' },
  { pattern: /010[-\s]?\d{4}[-\s]?\d{4}/, label: 'phone number' },
  { pattern: /010\d{8}/, label: 'phone number' },
  { pattern: /https?:\/\/\S+/i, label: 'URL' },
  { pattern: /www\.\S+/i, label: 'URL' },
];

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

@Injectable()
export class AiModeratorService {
  private readonly logger = new Logger(AiModeratorService.name);
  private readonly throttleMs: number;

  constructor(
    @Inject(LLM_SUMMARIZER_PORT)
    private readonly summarizer: ILlmSummarizerPort,
    private readonly numberAggregator: NumberMentionAggregatorService,
    private readonly loungeRedis: LoungeRedisService,
    private readonly loungeGateway: LoungeGateway,
    @Optional()
    @Inject(AI_MODERATOR_THROTTLE_MS)
    throttleMs?: number,
    @Optional()
    private readonly slackNotifier?: SlackNotifierService,
  ) {
    this.throttleMs = throttleMs ?? 3500;
  }

  validateSummarySafety(
    title: string,
    content: StructuredAiSummaryContent,
  ): SummarySafetyResult {
    const combined = [
      title,
      content.headline,
      ...(Array.isArray(content.keyPoints) ? content.keyPoints : []),
      content.sentimentNote,
      content.disclaimer,
    ].join('\n');

    for (const { pattern, label } of SAFETY_PROHIBITED_PATTERNS) {
      if (pattern.test(combined)) {
        return {
          safe: false,
          reason: `Prohibited pattern detected in AI summary: ${label}`,
        };
      }
    }

    return { safe: true };
  }

  async triggerManualDailySummaryAsync(
    targetDate?: string,
    roomId?: string,
  ): Promise<TriggerDailySummaryAsyncResult> {
    const summaryDate =
      targetDate?.trim() || this.getKstYesterdayDateString(new Date());
    const normalizedRoomId = roomId?.trim() || null;
    const lockScope = `${summaryDate}:${normalizedRoomId ?? 'all'}`;
    const jobId = randomUUID();

    let lockResult = await this.loungeRedis.acquireAiJobLock(
      lockScope,
      jobId,
      DAILY_JOB_LOCK_TTL_MS,
    );

    if (!lockResult.acquired && lockResult.existingJobId) {
      const existing = await this.getDailySummaryJob(lockResult.existingJobId);
      if (existing && existing.status === 'RUNNING') {
        return {
          ...existing,
          alreadyRunning: true,
        };
      }
      // Existing job is finished, missing, or stalled -> reclaim lock
      lockResult = await this.loungeRedis.acquireAiJobLock(
        lockScope,
        jobId,
        DAILY_JOB_LOCK_TTL_MS,
        true,
      );
    }

    const nowIso = new Date().toISOString();
    const initialState: DailySummaryJobState = {
      jobId,
      summaryDate,
      roomId: normalizedRoomId,
      round: null,
      status: 'RUNNING',
      totalRooms: 0,
      completedRooms: 0,
      processedRooms: 0,
      skippedRooms: 0,
      summaryIds: [],
      failedRooms: [],
      startedAt: nowIso,
      updatedAt: nowIso,
    };

    await this.loungeRedis.setAiJobState(initialState, DAILY_JOB_STATE_TTL_SEC);

    void this.executeDailySummaryJob(initialState, lockScope);

    return {
      ...initialState,
      alreadyRunning: false,
    };
  }

  async getDailySummaryJob(
    jobId: string,
  ): Promise<DailySummaryJobState | null> {
    const job = await this.loungeRedis.getAiJobState(jobId);
    if (!job) {
      return null;
    }
    return this.resolveStalledJobIfNeeded(job);
  }

  async getLatestDailySummaryJob(): Promise<DailySummaryJobState | null> {
    const job = await this.loungeRedis.getLatestAiJobState();
    if (!job) {
      return null;
    }
    return this.resolveStalledJobIfNeeded(job);
  }

  private async resolveStalledJobIfNeeded(
    job: DailySummaryJobState,
  ): Promise<DailySummaryJobState> {
    if (job.status !== 'RUNNING') {
      return job;
    }
    const updatedMs = Date.parse(job.updatedAt);
    if (
      Number.isFinite(updatedMs) &&
      Date.now() - updatedMs > DAILY_JOB_STALLED_MS
    ) {
      const nowIso = new Date().toISOString();
      const stalled: DailySummaryJobState = {
        ...job,
        status: 'FAILED',
        error:
          '작업 상태가 35분 이상 갱신되지 않아 중단된 것으로 처리되었습니다 (서버 재시작 또는 타임아웃).',
        updatedAt: nowIso,
        finishedAt: nowIso,
      };
      await this.loungeRedis.setAiJobState(stalled, DAILY_JOB_STATE_TTL_SEC);
      return stalled;
    }
    return job;
  }

  private async executeDailySummaryJob(
    initialState: DailySummaryJobState,
    lockScope: string,
  ): Promise<void> {
    let latestState: DailySummaryJobState = { ...initialState };
    try {
      const result = await this.runDailyRoomSummaries(
        initialState.summaryDate,
        initialState.roomId ?? undefined,
        true,
        {
          skipExistingRooms: !initialState.roomId,
          onProgress: async (progress) => {
            latestState = {
              ...latestState,
              round: progress.round,
              totalRooms: progress.totalRooms,
              completedRooms: progress.completedRooms,
              processedRooms: progress.processedRooms,
              skippedRooms: progress.skippedRooms,
              summaryIds: [...progress.summaryIds],
              failedRooms: [...progress.failedRooms],
              updatedAt: new Date().toISOString(),
            };
            await Promise.all([
              this.loungeRedis.setAiJobState(
                latestState,
                DAILY_JOB_STATE_TTL_SEC,
              ),
              this.loungeRedis.refreshAiJobLock(
                lockScope,
                initialState.jobId,
                DAILY_JOB_LOCK_TTL_MS,
              ),
            ]);
          },
        },
      );

      const finishedIso = new Date().toISOString();
      latestState = {
        ...latestState,
        round: result.round,
        processedRooms: result.processedRooms,
        skippedRooms: result.skippedRooms,
        summaryIds: result.summaryIds,
        failedRooms: result.failedRooms,
        status: 'COMPLETED',
        updatedAt: finishedIso,
        finishedAt: finishedIso,
      };
      await this.loungeRedis.setAiJobState(
        latestState,
        DAILY_JOB_STATE_TTL_SEC,
      );
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Manual daily summary background job ${initialState.jobId} failed: ${errMsg}`,
      );
      const finishedIso = new Date().toISOString();
      latestState = {
        ...latestState,
        status: 'FAILED',
        error: errMsg.slice(0, 240),
        updatedAt: finishedIso,
        finishedAt: finishedIso,
      };
      await this.loungeRedis.setAiJobState(
        latestState,
        DAILY_JOB_STATE_TTL_SEC,
      );
    } finally {
      await this.loungeRedis.releaseAiJobLock(lockScope, initialState.jobId);
    }
  }

  async runDailyRoomSummaries(
    targetDate?: string,
    forceRoomId?: string,
    skipLock = false,
    options?: RunDailyRoomSummariesOptions,
  ): Promise<DailyRoomSummariesRunResult> {
    const summaryDate = targetDate ?? this.getKstDateString(new Date());
    const round = await this.getCurrentRound();

    if (!forceRoomId && !skipLock) {
      const acquired = await this.loungeRedis.acquireCronLock(
        'daily-room-summary',
        summaryDate,
        300_000,
      );
      if (!acquired) {
        this.logger.log(
          `Skipping daily room summaries for ${summaryDate}: lock already held`,
        );
        return {
          summaryDate,
          round,
          skipped: true,
          reason: 'lock_not_acquired',
          processedRooms: 0,
          skippedRooms: 0,
          summaryIds: [],
          failedRooms: [],
        };
      }
    }

    const config = await this.loadConfig();
    const { windowStart, windowEnd } = this.getKstDayWindow(summaryDate);

    const rooms = forceRoomId
      ? await prisma.chatRoom.findMany({
          where: { id: forceRoomId },
        })
      : await prisma.chatRoom.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
        });

    let processedRooms = 0;
    let skippedRooms = 0;
    const summaryIds: string[] = [];
    const failedRooms: ChatLoungeSummaryFailedRoom[] = [];
    const degradedRooms: ChatLoungeSummaryDegradedRoom[] = [];
    const skipExistingRooms = Boolean(
      options?.skipExistingRooms && !forceRoomId,
    );

    const notifyProgress = async (completedRooms: number) => {
      if (!options?.onProgress) return;
      await options.onProgress({
        totalRooms: rooms.length,
        completedRooms,
        processedRooms,
        skippedRooms,
        summaryIds,
        failedRooms,
        round,
      });
    };

    await notifyProgress(0);

    for (let i = 0; i < rooms.length; i++) {
      const room = rooms[i];

      if (skipExistingRooms) {
        const existingSummary = await prisma.chatAiSummary.findFirst({
          where: {
            scope: 'ROOM_DAILY',
            roomId: room.id,
            summaryDate,
          },
          select: { id: true, title: true },
        });

        if (existingSummary && existingSummary.title.trim().length > 0) {
          skippedRooms += 1;
          this.logger.log(
            `Skipping room ${room.id} (${room.title}) for ${summaryDate}: existing ROOM_DAILY summary (${existingSummary.id}) already present`,
          );
          await notifyProgress(i + 1);
          continue;
        }

        const alreadySkipped = await this.loungeRedis.isRoomSummarySkipped(
          room.id,
          summaryDate,
        );
        if (alreadySkipped) {
          skippedRooms += 1;
          this.logger.log(
            `Skipping room ${room.id} (${room.title}) for ${summaryDate}: previously marked SKIPPED in Redis`,
          );
          await notifyProgress(i + 1);
          continue;
        }
      }

      const roomLockToken = randomUUID();
      const roomLockAcquired = await this.loungeRedis.acquireRoomSummaryLock(
        room.id,
        summaryDate,
        roomLockToken,
      );
      if (!roomLockAcquired) {
        skippedRooms += 1;
        this.logger.log(
          `Skipping room ${room.id} (${room.title}) for ${summaryDate}: per-room summary lock already held`,
        );
        await notifyProgress(i + 1);
        continue;
      }

      try {
        const messages = await prisma.chatMessage.findMany({
          where: {
            roomId: room.id,
            senderType: 'USER',
            isBlinded: false,
            deletedAt: null,
            createdAt: {
              gte: windowStart,
              lte: windowEnd,
            },
          },
          orderBy: { createdAt: 'asc' },
          select: {
            userId: true,
            content: true,
            messageType: true,
            metadata: true,
            createdAt: true,
          },
        });

        if (messages.length < config.minSummaryMessages) {
          skippedRooms += 1;
          this.logger.debug(
            `Skipping room ${room.id} (${room.title}): ${messages.length} < minSummaryMessages(${config.minSummaryMessages})`,
          );
          if (!forceRoomId) {
            await this.loungeRedis.markRoomSummarySkipped(
              room.id,
              summaryDate,
              'min_messages_not_met',
            );
          }
          await notifyProgress(i + 1);
          continue;
        }

        const mentionedNumbers = this.numberAggregator.aggregateTopNumbers(
          messages,
          5,
        );

        try {
          const summaryOutput = await this.summarizer.summarize({
            scope: 'ROOM_DAILY',
            round,
            summaryDate,
            roomSlug: room.slug,
            roomTitle: room.title,
            topicTag: room.topicTag,
            roomDescription: room.description,
            messages: messages.map((m) => ({
              content: m.content,
              createdAt: m.createdAt.toISOString(),
              messageType: m.messageType,
            })),
            topMentionedNumbers: mentionedNumbers,
            modelOverride: config.geminiModel,
            thinkingLevel: config.thinkingLevel,
            systemPromptOverride: config.systemPromptOverride,
          });

          if (
            !summaryOutput.hasRelevantDiscussion ||
            summaryOutput.content.keyPoints.length === 0
          ) {
            skippedRooms += 1;
            this.logger.log(
              `Skipping room ${room.id} (${room.title}) for ${summaryDate}: no topic-relevant discussion (${summaryOutput.relevanceReason ?? 'gate=false'})`,
            );
            if (!forceRoomId) {
              await this.loungeRedis.markRoomSummarySkipped(
                room.id,
                summaryDate,
                summaryOutput.relevanceReason ?? 'gate=false',
              );
            }
            await notifyProgress(i + 1);
            if (i < rooms.length - 1 && this.throttleMs > 0) {
              await this.sleep(this.throttleMs);
            }
            continue;
          }

          const safety = this.validateSummarySafety(
            summaryOutput.title,
            summaryOutput.content,
          );

          const savedSummary = await prisma.chatAiSummary.create({
            data: {
              scope: 'ROOM_DAILY',
              roomId: room.id,
              round,
              summaryDate,
              title: summaryOutput.title,
              content:
                summaryOutput.content as unknown as Prisma.InputJsonValue,
              mentionedNumbers:
                mentionedNumbers as unknown as Prisma.InputJsonValue,
              sourceMessageCount: messages.length,
              modelName: summaryOutput.modelName,
              promptTokens: summaryOutput.promptTokens,
              completionTokens: summaryOutput.completionTokens,
              isPublished: safety.safe,
            },
          });

          summaryIds.push(savedSummary.id);
          processedRooms += 1;

          if (
            summaryOutput.modelName &&
            summaryOutput.modelName !== config.geminiModel &&
            summaryOutput.modelName !== 'pre-filter:skipped'
          ) {
            degradedRooms.push({
              roomId: room.id,
              roomTitle: room.title,
              roomSlug: room.slug ?? '',
              usedModel: summaryOutput.modelName,
            });
          }

          if (safety.safe) {
            const aiMessage = await prisma.chatMessage.create({
              data: {
                roomId: room.id,
                userId: null,
                senderType: 'AI_MODERATOR',
                messageType: 'AI_DAILY_SUMMARY',
                content: summaryOutput.content.headline,
                metadata: {
                  summaryId: savedSummary.id,
                  title: summaryOutput.title,
                  content: summaryOutput.content,
                  mentionedNumbers,
                } as unknown as Prisma.InputJsonValue,
                round,
              },
            });

            this.loungeGateway.emitAiSummary(room.id, {
              summary: savedSummary,
              message: aiMessage,
            });
          } else {
            this.logger.warn(
              `Daily summary ${savedSummary.id} for room ${room.id} held for review: ${safety.reason}`,
            );
          }
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : String(error);
          this.logger.error(
            `Daily AI summary failed for room ${room.id} (${room.title}): ${errMsg}`,
          );
          failedRooms.push({
            roomId: room.id,
            roomTitle: room.title,
            roomSlug: room.slug ?? '',
            error: errMsg.slice(0, 900),
          });
        }

        await notifyProgress(i + 1);
      } finally {
        await this.loungeRedis.releaseRoomSummaryLock(
          room.id,
          summaryDate,
          roomLockToken,
        );
      }

      if (i < rooms.length - 1 && this.throttleMs > 0) {
        await this.sleep(this.throttleMs);
      }
    }

    const shouldNotifyFailure = options?.notifySlackOnFailure ?? true;
    if (failedRooms.length > 0 && shouldNotifyFailure) {
      await this.slackNotifier?.notifyChatLoungeSummaryFailed({
        scope: 'ROOM_DAILY',
        round,
        summaryDate,
        modelName: config.geminiModel,
        failedRooms,
      });
    } else if (failedRooms.length > 0) {
      this.logger.warn(
        `Daily room summaries had ${failedRooms.length} failed room(s) for ${summaryDate}; Slack failure alert deferred to final catch-up`,
      );
    }

    if (degradedRooms.length > 0) {
      await this.slackNotifier?.notifyChatLoungeSummaryDegraded({
        round,
        summaryDate,
        primaryModel: config.geminiModel,
        degradedRooms,
      });
    }

    return {
      summaryDate,
      round,
      skipped: false,
      processedRooms,
      skippedRooms,
      summaryIds,
      failedRooms,
    };
  }

  async runWeeklyGlobalBriefing(targetRound?: number, skipLock = false) {
    const round = targetRound ?? (await this.getCurrentRound());
    const now = new Date();
    const summaryDate = this.getKstDateString(now);

    if (targetRound === undefined && !skipLock) {
      const acquired = await this.loungeRedis.acquireCronLock(
        'weekly-global-briefing',
        String(round),
        300_000,
      );
      if (!acquired) {
        this.logger.log(
          `Skipping weekly global briefing for round ${round}: lock already held`,
        );
        return null;
      }
    }

    const config = await this.loadConfig();
    const activeRooms = await prisma.chatRoom.findMany({
      where: { isActive: true },
      select: { id: true, title: true },
    });
    const activeRoomIds = activeRooms.map((r) => r.id);
    const roomTitleById = new Map(activeRooms.map((r) => [r.id, r.title]));

    const sinceLastSaturday = this.getSinceLastSaturday(now);

    const dailySummariesRaw = await prisma.chatAiSummary.findMany({
      where: {
        scope: 'ROOM_DAILY',
        round,
        isPublished: true,
        roomId: { in: activeRoomIds },
        createdAt: { gte: sinceLastSaturday },
      },
      orderBy: { createdAt: 'asc' },
    });

    if (dailySummariesRaw.length === 0) {
      this.logger.log(
        `Skipping weekly global briefing for round ${round}: no published ROOM_DAILY summaries found`,
      );
      return null;
    }

    const dailySummaries: DailySummaryReference[] = dailySummariesRaw.map(
      (s) => ({
        roomTitle: (s.roomId && roomTitleById.get(s.roomId)) || '채팅 라운지',
        summaryDate: s.summaryDate,
        title: s.title,
        content: s.content as unknown as StructuredAiSummaryContent,
      }),
    );

    const summarizedRoomIds = Array.from(
      new Set(
        dailySummariesRaw
          .map((s) => s.roomId)
          .filter(
            (id): id is string => typeof id === 'string' && id.length > 0,
          ),
      ),
    );

    const weeklyMessages =
      summarizedRoomIds.length > 0
        ? await prisma.chatMessage.findMany({
            where: {
              roomId: { in: summarizedRoomIds },
              senderType: 'USER',
              isBlinded: false,
              deletedAt: null,
              createdAt: { gte: sinceLastSaturday },
            },
            orderBy: { createdAt: 'asc' },
            select: {
              userId: true,
              content: true,
              messageType: true,
              metadata: true,
              createdAt: true,
            },
          })
        : [];

    const mentionedNumbers = this.numberAggregator.aggregateTopNumbers(
      weeklyMessages,
      5,
    );

    let summaryOutput;
    try {
      summaryOutput = await this.summarizer.summarize({
        scope: 'GLOBAL_PRE_DRAW',
        round,
        summaryDate,
        dailySummaries,
        messages: [],
        topMentionedNumbers: mentionedNumbers,
        modelOverride: config.geminiModel,
        thinkingLevel: config.thinkingLevel,
        systemPromptOverride: config.systemPromptOverride,
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Weekly global briefing failed for round ${round}: ${errMsg}`,
      );
      await this.slackNotifier?.notifyChatLoungeSummaryFailed({
        scope: 'GLOBAL_PRE_DRAW',
        round,
        summaryDate,
        modelName: config.geminiModel,
        errorMessage: errMsg.slice(0, 240),
      });
      throw error;
    }

    const safety = this.validateSummarySafety(
      summaryOutput.title,
      summaryOutput.content,
    );

    const totalDailySourceMessages = dailySummariesRaw.reduce(
      (sum, s) =>
        sum +
        (typeof s.sourceMessageCount === 'number' ? s.sourceMessageCount : 0),
      0,
    );

    const saved = await prisma.chatAiSummary.create({
      data: {
        scope: 'GLOBAL_PRE_DRAW',
        roomId: null,
        round,
        summaryDate,
        title: summaryOutput.title,
        content: summaryOutput.content as unknown as Prisma.InputJsonValue,
        mentionedNumbers: mentionedNumbers as unknown as Prisma.InputJsonValue,
        sourceMessageCount: totalDailySourceMessages || weeklyMessages.length,
        modelName: summaryOutput.modelName,
        promptTokens: summaryOutput.promptTokens,
        completionTokens: summaryOutput.completionTokens,
        isPublished: safety.safe,
      },
    });

    if (safety.safe) {
      this.loungeGateway.emitGlobalBriefing(saved);
    } else {
      this.logger.warn(
        `Weekly global briefing ${saved.id} for round ${round} held for admin review: ${safety.reason}`,
      );
    }

    return saved;
  }

  async getLatestGlobalBriefing(): Promise<GlobalBriefingWithComparison | null> {
    const latest = await prisma.chatAiSummary.findFirst({
      where: {
        scope: 'GLOBAL_PRE_DRAW',
        isPublished: true,
      },
      orderBy: [{ round: 'desc' }, { createdAt: 'desc' }],
    });

    if (!latest) {
      return null;
    }

    return this.attachRetrospectiveComparison(latest);
  }

  async listGlobalBriefings(page = 1, limit = 10) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(Math.max(1, limit), 50);
    const skip = (safePage - 1) * safeLimit;

    const where = {
      scope: 'GLOBAL_PRE_DRAW' as const,
      isPublished: true,
    };

    const [items, total] = await Promise.all([
      prisma.chatAiSummary.findMany({
        where,
        orderBy: [{ round: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: safeLimit,
      }),
      prisma.chatAiSummary.count({ where }),
    ]);

    return {
      items,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.ceil(total / safeLimit),
    };
  }

  async getGlobalBriefingByRound(
    round: number,
  ): Promise<GlobalBriefingWithComparison | null> {
    const summary = await prisma.chatAiSummary.findFirst({
      where: {
        scope: 'GLOBAL_PRE_DRAW',
        round,
        isPublished: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!summary) {
      return null;
    }

    return this.attachRetrospectiveComparison(summary);
  }

  private async attachRetrospectiveComparison(
    summary: Omit<GlobalBriefingWithComparison, 'retrospectiveComparison'>,
  ): Promise<GlobalBriefingWithComparison> {
    const winning = await prisma.winningNumber.findUnique({
      where: { episode: summary.round },
    });

    if (!winning || !winning.isDrawn) {
      return {
        ...summary,
        retrospectiveComparison: null,
      };
    }

    const winningNumbers = [
      winning.lt1WnNo,
      winning.lt2WnNo,
      winning.lt3WnNo,
      winning.lt4WnNo,
      winning.lt5WnNo,
      winning.lt6WnNo,
    ];
    const bonusNumber = winning.ltBnsWnNo;
    const winningSet = new Set(winningNumbers);

    const mentionedList = this.parseMentionedNumbers(summary.mentionedNumbers);
    const matchedMentionedNumbers = mentionedList
      .map((item) => item.number)
      .filter((num) => winningSet.has(num));

    return {
      ...summary,
      retrospectiveComparison: {
        winningNumbers,
        bonusNumber,
        matchedMentionedNumbers,
      },
    };
  }

  private parseMentionedNumbers(raw: unknown): MentionedNumberSummaryItem[] {
    if (!Array.isArray(raw)) {
      return [];
    }
    return raw.filter(
      (item): item is MentionedNumberSummaryItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as Record<string, unknown>).number === 'number' &&
        typeof (item as Record<string, unknown>).uniqueUsers === 'number',
    );
  }

  private async getCurrentRound(): Promise<number> {
    const latest = await prisma.winningNumber.findFirst({
      orderBy: { episode: 'desc' },
      select: { episode: true },
    });
    return (latest?.episode ?? 0) + 1;
  }

  private async loadConfig() {
    const config = await prisma.chatLoungeConfig.findUnique({
      where: { id: 1 },
    });

    return {
      minSummaryMessages: config?.minSummaryMessages ?? 5,
      geminiModel:
        config?.geminiModel ?? process.env.GEMINI_MODEL ?? 'gemini-4-hydrogen',
      thinkingLevel: config?.thinkingLevel ?? 'low',
      systemPromptOverride: config?.systemPromptOverride ?? null,
    };
  }

  getKstYesterdayDateString(now = new Date()): string {
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    return this.getKstDateString(yesterday);
  }

  private getKstDateString(date: Date): string {
    const kst = new Date(date.getTime() + KST_OFFSET_MS);
    const year = kst.getUTCFullYear();
    const month = String(kst.getUTCMonth() + 1).padStart(2, '0');
    const day = String(kst.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private getKstDayWindow(dateStr: string): {
    windowStart: Date;
    windowEnd: Date;
  } {
    const [year, month, day] = dateStr.split('-').map(Number);
    const startUtcMs =
      Date.UTC(year, month - 1, day, 0, 0, 0, 0) - KST_OFFSET_MS;
    const endUtcMs =
      Date.UTC(year, month - 1, day, 23, 59, 59, 999) - KST_OFFSET_MS;
    return {
      windowStart: new Date(startUtcMs),
      windowEnd: new Date(endUtcMs),
    };
  }

  private getSinceLastSaturday(now: Date): Date {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  }

  private sleep(ms: number): Promise<void> {
    if (ms <= 0) return Promise.resolve();
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
