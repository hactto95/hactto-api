import { ForbiddenException, Injectable } from '@nestjs/common';
import { HonService } from '../../../user/application/hon.service';
import { DomainAlgorithm } from '../../domain/aggregates/algorithm.entity';

export const PREMIUM_SLIP_ANALYSIS_FEATURE_CODE = 'PREMIUM_SLIP_ANALYSIS';
export const PREMIUM_SLIP_ANALYSIS_HON = 10;
export const PREMIUM_SLIP_UPGRADE_HON = 5;

export type PremiumChargeMode = 'HON' | 'SUBSCRIBER_EXEMPT';

export interface PremiumAccessDecision {
  allowed: boolean;
  chargeMode: PremiumChargeMode;
  requiredHon: number;
}

export interface PremiumAccessStatus {
  isSubscriber: boolean;
  slipAnalysisHon: number;
}

@Injectable()
export class PremiumAccessPolicy {
  constructor(private readonly honService: HonService) {}

  async getStatus(userId: string): Promise<PremiumAccessStatus> {
    const isSubscriber = await this.honService.isEffectiveSubscriber(userId);
    return {
      isSubscriber,
      slipAnalysisHon: PREMIUM_SLIP_ANALYSIS_HON,
    };
  }

  async evaluate(
    userId: string,
    algorithm: DomainAlgorithm,
  ): Promise<PremiumAccessDecision> {
    const isSubscriber = await this.honService.isEffectiveSubscriber(userId);

    if (algorithm.isUltraPremium()) {
      if (isSubscriber) {
        return {
          allowed: true,
          chargeMode: 'SUBSCRIBER_EXEMPT',
          requiredHon: 0,
        };
      }
      throw new ForbiddenException({
        message:
          'U · PREMIUM 알고리즘은 정기 구독자 전용 기능입니다. 월간/연간 정기 구독 후 무제한으로 이용해 보세요.',
        code: 'ULTRA_PREMIUM_SUBSCRIPTION_REQUIRED',
      });
    }

    if (isSubscriber) {
      return { allowed: true, chargeMode: 'SUBSCRIBER_EXEMPT', requiredHon: 0 };
    }

    return {
      allowed: true,
      chargeMode: 'HON',
      requiredHon: algorithm.complexity,
    };
  }

  async evaluateSlipAnalysis(
    userId: string,
    requiredHon: number = PREMIUM_SLIP_ANALYSIS_HON,
  ): Promise<PremiumAccessDecision> {
    const isSubscriber = await this.honService.isEffectiveSubscriber(userId);

    if (isSubscriber) {
      return { allowed: true, chargeMode: 'SUBSCRIBER_EXEMPT', requiredHon: 0 };
    }

    return {
      allowed: true,
      chargeMode: 'HON',
      requiredHon,
    };
  }

  async evaluateUltraSlipAnalysis(
    userId: string,
  ): Promise<PremiumAccessDecision> {
    const isSubscriber = await this.honService.isEffectiveSubscriber(userId);

    if (isSubscriber) {
      return { allowed: true, chargeMode: 'SUBSCRIBER_EXEMPT', requiredHon: 0 };
    }

    throw new ForbiddenException({
      message:
        'U · PREMIUM 초고도화 분석은 정기 구독자 전용 기능입니다. 월간/연간 정기 구독 후 무제한으로 이용해 보세요.',
      code: 'ULTRA_PREMIUM_SUBSCRIPTION_REQUIRED',
    });
  }
}
