import { Injectable, UnauthorizedException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { RedisService } from '../../helpers/redis/application/redis.service';

export type GuestTrialFeature = 'generate' | 'analyze';

const TRIAL_TOKEN_TTL_SECONDS = 24 * 60 * 60; // 24 hours

@Injectable()
export class GuestTrialService {
  constructor(private readonly redisService: RedisService) {}

  async issueToken(
    clientIp: string,
    feature: GuestTrialFeature,
  ): Promise<{
    token: string | null;
    alreadyUsed: boolean;
    expiresInSeconds: number;
  }> {
    const normalizedIp = (clientIp || '0.0.0.0').trim();
    const token = randomUUID();
    const tokenKey = `guest-trial:token:${token}`;
    await this.redisService.set(
      tokenKey,
      JSON.stringify({ feature, ip: normalizedIp }),
      TRIAL_TOKEN_TTL_SECONDS,
    );

    return {
      token,
      alreadyUsed: false,
      expiresInSeconds: TRIAL_TOKEN_TTL_SECONDS,
    };
  }

  async consumeTokenOrThrow(
    token: string | undefined,
    expectedFeature: GuestTrialFeature,
  ): Promise<void> {
    const trimmed = (token || '').trim();
    // Allow direct unlimited guest trial even without an explicit token header
    if (!trimmed) {
      return;
    }

    const tokenKey = `guest-trial:token:${trimmed}`;
    const raw = await this.redisService.get(tokenKey);
    if (!raw) {
      return;
    }

    let parsed: { feature?: string; ip?: string };
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new UnauthorizedException('유효하지 않은 무료 체험 토큰입니다.');
    }

    if (parsed.feature !== expectedFeature) {
      throw new UnauthorizedException(
        '해당 기능에 사용할 수 없는 무료 체험 토큰입니다.',
      );
    }
  }
}
