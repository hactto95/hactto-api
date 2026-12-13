import { Injectable, Logger, Optional } from '@nestjs/common';
import { RedisService } from '../../../../helpers/redis/application/redis.service';
import { isShortsWeeklyIntroEnabled } from './google-tts.service';

export interface YoutubeShortsRuntimeSettings {
  weeklyIntroEnabled: boolean;
}

export const REDIS_SHORTS_SETTINGS_KEY = 'system:youtube-shorts:settings';

@Injectable()
export class ShortsSettingsService {
  private readonly logger = new Logger(ShortsSettingsService.name);
  private cachedSettings: YoutubeShortsRuntimeSettings | null = null;

  constructor(@Optional() private readonly redisService?: RedisService) {}

  getDefaultSettings(): YoutubeShortsRuntimeSettings {
    return {
      weeklyIntroEnabled: isShortsWeeklyIntroEnabled(),
    };
  }

  async getSettings(): Promise<YoutubeShortsRuntimeSettings> {
    const defaults = this.getDefaultSettings();
    if (!this.redisService) {
      return this.cachedSettings ?? defaults;
    }

    try {
      const raw = await this.redisService.get(REDIS_SHORTS_SETTINGS_KEY);
      if (!raw) {
        return this.cachedSettings ?? defaults;
      }
      const parsed = JSON.parse(raw) as Partial<YoutubeShortsRuntimeSettings>;
      const resolved: YoutubeShortsRuntimeSettings = {
        weeklyIntroEnabled:
          typeof parsed.weeklyIntroEnabled === 'boolean'
            ? parsed.weeklyIntroEnabled
            : defaults.weeklyIntroEnabled,
      };
      this.cachedSettings = resolved;
      return resolved;
    } catch (error: any) {
      this.logger.warn(
        `Failed to load YouTube Shorts settings from Redis; using fallback: ${error?.message || error}`,
      );
      return this.cachedSettings ?? defaults;
    }
  }

  async updateSettings(
    patch: Partial<YoutubeShortsRuntimeSettings>,
  ): Promise<YoutubeShortsRuntimeSettings> {
    const current = await this.getSettings();
    const next: YoutubeShortsRuntimeSettings = {
      weeklyIntroEnabled:
        typeof patch.weeklyIntroEnabled === 'boolean'
          ? patch.weeklyIntroEnabled
          : current.weeklyIntroEnabled,
    };
    this.cachedSettings = next;

    if (this.redisService) {
      try {
        await this.redisService.set(
          REDIS_SHORTS_SETTINGS_KEY,
          JSON.stringify(next),
        );
      } catch (error: any) {
        this.logger.warn(
          `Failed to persist YouTube Shorts settings to Redis: ${error?.message || error}`,
        );
      }
    }

    return next;
  }
}
