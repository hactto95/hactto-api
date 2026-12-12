import { Injectable, UnauthorizedException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { RedisService } from '../../helpers/redis/application/redis.service';

export type GuestTrialFeature = 'generate' | 'analyze';

const TRIAL_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
const TRIAL_USED_TTL_SECONDS = 24 * 60 * 60; // 24 hours per IP per feature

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
    const usedKey = `guest-trial:used:${feature}:${normalizedIp}`;
    const alreadyUsed = Boolean(await this.redisService.get(usedKey));

    if (alreadyUsed) {
      return {
        token: null,
        alreadyUsed: true,
        expiresInSeconds: 0,
      };
    }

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
    if (!trimmed) {
      throw new UnauthorizedException(
        '1회 무료 체험 토큰이 필요합니다. 대시보드에서 체험 버튼을 통해 진입하거나 로그인해 주세요.',
      );
    }

    const tokenKey = `guest-trial:token:${trimmed}`;
    const raw = await this.redisService.get(tokenKey);
    if (!raw) {
      throw new UnauthorizedException(
        '1회 무료 체험 토큰이 만료되었거나 이미 사용되었습니다. 로그인 후 계속 이용해 주세요.',
      );
    }

    // Delete immediately to guarantee single-use semantics
    await this.redisService.del(tokenKey);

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

    const usedKey = `guest-trial:used:${expectedFeature}:${parsed.ip || '0.0.0.0'}`;
    await this.redisService.set(usedKey, '1', TRIAL_USED_TTL_SECONDS);
  }
}
