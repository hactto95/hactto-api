import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { LoungeRedisService } from '../infrastructure/lounge-redis.service';
import { AiModeratorService } from './ai-moderator.service';
import { ChatArchivePurgeService } from './chat-archive-purge.service';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

@Injectable()
export class ChatLoungeScheduler {
  private readonly logger = new Logger(ChatLoungeScheduler.name);

  constructor(
    private readonly aiModeratorService: AiModeratorService,
    private readonly chatArchivePurgeService: ChatArchivePurgeService,
    private readonly loungeRedis: LoungeRedisService,
  ) {}

  @Cron('0 2 23 * * *', { timeZone: 'Asia/Seoul' })
  async handleDailyRoomSummaries(): Promise<void> {
    const kst = new Date(Date.now() + KST_OFFSET_MS);
    const dateKey = `${kst.getUTCFullYear()}-${String(kst.getUTCMonth() + 1).padStart(2, '0')}-${String(kst.getUTCDate()).padStart(2, '0')}`;

    try {
      const acquired = await this.loungeRedis.acquireCronLock(
        'daily-room-summary-primary',
        dateKey,
        180_000,
      );
      if (!acquired) {
        this.logger.log(
          `Skipping primary daily room summaries for ${dateKey}: lock already held`,
        );
        return;
      }

      const result = await this.aiModeratorService.runDailyRoomSummaries(
        dateKey,
        undefined,
        false,
        { skipExistingRooms: true, notifySlackOnFailure: false },
      );
      this.logger.log(
        `Daily room summaries finished (date=${result.summaryDate}, processed=${result.processedRooms}, skippedRooms=${result.skippedRooms}, failedRooms=${result.failedRooms.length})`,
      );
    } catch (error) {
      this.logger.error(
        `Daily room summaries cron failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  @Cron('0 20,45 23 * * *', { timeZone: 'Asia/Seoul' })
  async handleDailyRoomSummariesCatchUp(): Promise<void> {
    const kst = new Date(Date.now() + KST_OFFSET_MS);
    const dateKey = `${kst.getUTCFullYear()}-${String(kst.getUTCMonth() + 1).padStart(2, '0')}-${String(kst.getUTCDate()).padStart(2, '0')}`;
    const slotKey = `${dateKey}:${String(kst.getUTCHours()).padStart(2, '0')}${String(kst.getUTCMinutes()).padStart(2, '0')}`;
    const isFinalCatchUp = kst.getUTCMinutes() >= 45;

    try {
      const acquired = await this.loungeRedis.acquireCronLock(
        'daily-room-summary-catchup',
        slotKey,
        180_000,
      );
      if (!acquired) {
        this.logger.log(
          `Skipping daily room summary catch-up for ${slotKey}: lock already held`,
        );
        return;
      }

      const result = await this.aiModeratorService.runDailyRoomSummaries(
        dateKey,
        undefined,
        true,
        { skipExistingRooms: true, notifySlackOnFailure: isFinalCatchUp },
      );
      this.logger.log(
        `Daily room summaries catch-up finished (slot=${slotKey}, final=${isFinalCatchUp}, processed=${result.processedRooms}, skippedRooms=${result.skippedRooms}, failedRooms=${result.failedRooms.length})`,
      );
    } catch (error) {
      this.logger.error(
        `Daily room summaries catch-up cron failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  @Cron('0 0 18 * * 6', { timeZone: 'Asia/Seoul' })
  async handleWeeklyGlobalBriefing(): Promise<void> {
    try {
      const saved = await this.aiModeratorService.runWeeklyGlobalBriefing();
      if (saved) {
        this.logger.log(
          `Weekly global briefing created (id=${saved.id}, round=${saved.round}, isPublished=${saved.isPublished})`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Weekly global briefing cron failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  @Cron('0 0 4 * * *', { timeZone: 'Asia/Seoul' })
  async handleDailyMessagePurge(): Promise<void> {
    const kst = new Date(Date.now() + KST_OFFSET_MS);
    const dateKey = `${kst.getUTCFullYear()}-${String(kst.getUTCMonth() + 1).padStart(2, '0')}-${String(kst.getUTCDate()).padStart(2, '0')}`;

    try {
      const acquired = await this.loungeRedis.acquireCronLock(
        'daily-message-purge',
        dateKey,
        300_000,
      );
      if (!acquired) {
        this.logger.log(
          `Skipping daily message purge for ${dateKey}: lock already held`,
        );
        return;
      }

      const result = await this.chatArchivePurgeService.purgeOldMessages();
      this.logger.log(
        `Daily message purge finished (deleted=${result.deletedCount}, cutoff=${result.cutoffDate.toISOString()})`,
      );
    } catch (error) {
      this.logger.error(
        `Daily message purge cron failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
