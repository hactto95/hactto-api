import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import {
  IPredictionRepository,
  PREDICTION_REPOSITORY_TOKEN,
} from '../../domain/ports/prediction.port';
import { HonService } from '../../../user/application/hon.service';
import { DomainAlgorithm } from '../../domain/aggregates/algorithm.entity';

export type PremiumChargeMode = 'HON' | 'FREE_TRIAL' | 'SUBSCRIBER_EXEMPT';

export interface PremiumAccessDecision {
  allowed: boolean;
  chargeMode: PremiumChargeMode;
  requiredHon: number;
}

export interface PremiumAccessStatus {
  gateEnabled: boolean;
  isSubscriber: boolean;
  freeTrialUsed: number;
  freeTrialRemaining: number;
  freeTrialTotal: number;
}

@Injectable()
export class PremiumAccessPolicy {
  constructor(
    @Inject(PREDICTION_REPOSITORY_TOKEN)
    private readonly predictionRepository: IPredictionRepository,
    private readonly honService: HonService,
  ) {}

  isGateEnabled(): boolean {
    return process.env.PREMIUM_SUBSCRIPTION_GATE_ENABLED === 'true';
  }

  getFreeTrialTotal(): number {
    const parsed = Number(process.env.PREMIUM_FREE_TRIAL_COUNT || '5');
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 5;
  }

  getGateStartsAt(): Date | undefined {
    const raw = process.env.PREMIUM_GATE_STARTS_AT;
    if (!raw) return undefined;
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? undefined : d;
  }

  async getStatus(userId: string): Promise<PremiumAccessStatus> {
    const gateEnabled = this.isGateEnabled();
    const freeTrialTotal = this.getFreeTrialTotal();
    const isSubscriber = await this.honService.isEffectiveSubscriber(userId);
    const freeTrialUsed =
      await this.predictionRepository.countUserPremiumPredictions(
        userId,
        this.getGateStartsAt(),
      );
    const freeTrialRemaining = Math.max(0, freeTrialTotal - freeTrialUsed);

    return {
      gateEnabled,
      isSubscriber,
      freeTrialUsed,
      freeTrialRemaining,
      freeTrialTotal,
    };
  }

  async evaluate(
    userId: string,
    algorithm: DomainAlgorithm,
  ): Promise<PremiumAccessDecision> {
    const isSubscriber = await this.honService.isEffectiveSubscriber(userId);

    if (!algorithm.isPremium()) {
      return isSubscriber
        ? { allowed: true, chargeMode: 'SUBSCRIBER_EXEMPT', requiredHon: 0 }
        : {
            allowed: true,
            chargeMode: 'HON',
            requiredHon: algorithm.complexity,
          };
    }

    if (isSubscriber) {
      return { allowed: true, chargeMode: 'SUBSCRIBER_EXEMPT', requiredHon: 0 };
    }

    if (!this.isGateEnabled()) {
      return {
        allowed: true,
        chargeMode: 'HON',
        requiredHon: algorithm.complexity,
      };
    }

    const freeTrialTotal = this.getFreeTrialTotal();
    const used = await this.predictionRepository.countUserPremiumPredictions(
      userId,
      this.getGateStartsAt(),
    );

    if (used < freeTrialTotal) {
      return {
        allowed: true,
        chargeMode: 'FREE_TRIAL',
        requiredHon: 0,
      };
    }

    throw new ForbiddenException({
      message: `PREMIUM 알고리즘 무료 체험(${freeTrialTotal}회)을 모두 이용하셨습니다. 월간/연간 정기 구독 시 모든 PREMIUM 알고리즘을 무제한으로 이용하실 수 있습니다.`,
      code: 'PREMIUM_SUBSCRIPTION_REQUIRED',
    });
  }
}
