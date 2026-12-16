import { Injectable, Logger } from '@nestjs/common';
import { prisma } from '../../../libs/prisma';
import { LoungeRedisService } from '../infrastructure/lounge-redis.service';

export interface ContentValidationResult {
  ok: boolean;
  reason?: string;
}

const MAX_CONTENT_LENGTH = 500;

const ZERO_WIDTH_REGEX = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;
const SEPARATOR_REGEX = /[\s._\-/\\|,·•*+~`'":;!?()[\]{}<>@#$%^&=`]+/g;

const BUILTIN_NORMALIZED_PATTERNS: readonly RegExp[] = [
  /openkakao/,
  /telegram/,
  /카카오톡/,
  /카톡/,
  /오픈채팅/,
  /리딩방/,
  /1등보장/,
  /당첨확정/,
  /유료픽/,
  /010\d{8}/,
];

const BUILTIN_RAW_PATTERNS: readonly RegExp[] = [
  /(?:^|[^a-z0-9])t\s*\.\s*m\s*e\s*\//i,
];

@Injectable()
export class ChatModerationFilterService {
  private readonly logger = new Logger(ChatModerationFilterService.name);

  constructor(private readonly loungeRedis: LoungeRedisService) {}

  normalizeText(text: string): string {
    return text
      .replace(ZERO_WIDTH_REGEX, '')
      .toLowerCase()
      .replace(SEPARATOR_REGEX, '');
  }

  async invalidateCache(): Promise<void> {
    await this.loungeRedis.deleteBannedKeywordsCache();
  }

  async validateContent(content: string): Promise<ContentValidationResult> {
    if (!content || content.trim().length === 0) {
      return {
        ok: false,
        reason: '메시지 내용을 입력해 주세요.',
      };
    }

    if (content.length > MAX_CONTENT_LENGTH) {
      return {
        ok: false,
        reason: `메시지는 최대 ${MAX_CONTENT_LENGTH}자까지 입력할 수 있습니다.`,
      };
    }

    const strippedZeroWidth = content.replace(ZERO_WIDTH_REGEX, '');
    const normalized = this.normalizeText(content);

    for (const pattern of BUILTIN_RAW_PATTERNS) {
      if (pattern.test(strippedZeroWidth)) {
        return {
          ok: false,
          reason:
            '외부 연락처 유도 또는 불법 픽 관련 표현은 사용할 수 없습니다.',
        };
      }
    }

    for (const pattern of BUILTIN_NORMALIZED_PATTERNS) {
      if (pattern.test(normalized)) {
        return {
          ok: false,
          reason:
            '외부 연락처 유도 또는 불법 픽 관련 표현은 사용할 수 없습니다.',
        };
      }
    }

    const bannedKeywords = await this.getDynamicBannedKeywords();
    for (const keyword of bannedKeywords) {
      const normalizedKeyword = this.normalizeText(keyword);
      if (normalizedKeyword && normalized.includes(normalizedKeyword)) {
        return {
          ok: false,
          reason: '금지된 키워드가 포함되어 있습니다.',
        };
      }
    }

    return { ok: true };
  }

  private async getDynamicBannedKeywords(): Promise<string[]> {
    const cached = await this.loungeRedis.getBannedKeywordsCache();
    if (cached !== null) {
      return cached;
    }

    try {
      const config = await prisma.chatLoungeConfig.findUnique({
        where: { id: 1 },
        select: { bannedKeywordsJson: true },
      });

      const rawKeywords = config?.bannedKeywordsJson;
      const keywords = Array.isArray(rawKeywords)
        ? rawKeywords.filter((item): item is string => typeof item === 'string')
        : [];

      await this.loungeRedis.setBannedKeywordsCache(keywords);
      return keywords;
    } catch (error) {
      this.logger.warn(
        `Failed to load bannedKeywordsJson from DB: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  }
}
