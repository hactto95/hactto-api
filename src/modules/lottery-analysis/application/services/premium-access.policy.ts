import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import {
  IPredictionRepository,
  PREDICTION_REPOSITORY_TOKEN,
} from '../../domain/ports/prediction.port';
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
  gateEnabled: boolean;
  isSubscriber: boolean;
  monthlyUsed: number;
  monthlyRemaining: number;
  monthlyLimit: number;
  slipAnalysisHon: number;
  // Backward-compatible aliases for existing clients
  freeTrialUsed: number;
  freeTrialRemaining: number;
  freeTrialTotal: number;
}

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

export function getKstMonthStart(now: Date = new Date()): Date {
  const kstNow = new Date(now.getTime() + KST_OFFSET_MS);
  const kstMonthStartUtcMs =
    Date.UTC(kstNow.getUTCFullYear(), kstNow.getUTCMonth(), 1, 0, 0, 0, 0) -
    KST_OFFSET_MS;
  return new Date(kstMonthStartUtcMs);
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

  getMonthlyLimit(): number {
    const raw =
      process.env.PREMIUM_MONTHLY_LIMIT ??
      process.env.PREMIUM_FREE_TRIAL_COUNT ??
      '10';
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 10;
  }

  getGateStartsAt(): Date | undefined {
    const raw = process.env.PREMIUM_GATE_STARTS_AT;
    if (!raw) return undefined;
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? undefined : d;
  }

  getCountingWindowStart(now: Date = new Date()): Date {
    const monthStart = getKstMonthStart(now);
    const gateStartsAt = this.getGateStartsAt();
    if (gateStartsAt && gateStartsAt.getTime() > monthStart.getTime()) {
      return gateStartsAt;
    }
    return monthStart;
  }

  async getMonthlyUsedCount(
    userId: string,
    now: Date = new Date(),
  ): Promise<number> {
    const since = this.getCountingWindowStart(now);
    const [predictionUsed, slipUsed] = await Promise.all([
      this.predictionRepository.countUserPremiumPredictions(userId, since),
      this.honService.countFeatureUsageSince(
        userId,
        PREMIUM_SLIP_ANALYSIS_FEATURE_CODE,
        since,
      ),
    ]);
    return predictionUsed + slipUsed;
  }

  async getStatus(
    userId: string,
    now: Date = new Date(),
  ): Promise<PremiumAccessStatus> {
    const gateEnabled = this.isGateEnabled();
    const monthlyLimit = this.getMonthlyLimit();
    const isSubscriber = await this.honService.isEffectiveSubscriber(userId);
    const monthlyUsed = await this.getMonthlyUsedCount(userId, now);
    const monthlyRemaining = Math.max(0, monthlyLimit - monthlyUsed);

    return {
      gateEnabled,
      isSubscriber,
      monthlyUsed,
      monthlyRemaining,
      monthlyLimit,
      slipAnalysisHon: PREMIUM_SLIP_ANALYSIS_HON,
      freeTrialUsed: monthlyUsed,
      freeTrialRemaining: monthlyRemaining,
      freeTrialTotal: monthlyLimit,
    };
  }

  async evaluate(
    userId: string,
    algorithm: DomainAlgorithm,
    now: Date = new Date(),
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

    return this.evaluatePremiumFeature(userId, algorithm.complexity, now);
  }

  async evaluateSlipAnalysis(
    userId: string,
    requiredHon: number = PREMIUM_SLIP_ANALYSIS_HON,
    now: Date = new Date(),
  ): Promise<PremiumAccessDecision> {
    return this.evaluatePremiumFeature(userId, requiredHon, now);
  }

  private async evaluatePremiumFeature(
    userId: string,
    requiredHon: number,
    now: Date = new Date(),
  ): Promise<PremiumAccessDecision> {
    const isSubscriber = await this.honService.isEffectiveSubscriber(userId);

    if (isSubscriber) {
      return { allowed: true, chargeMode: 'SUBSCRIBER_EXEMPT', requiredHon: 0 };
    }

    if (!this.isGateEnabled()) {
      return {
        allowed: true,
        chargeMode: 'HON',
        requiredHon,
      };
    }

    const monthlyLimit = this.getMonthlyLimit();
    const used = await this.getMonthlyUsedCount(userId, now);

    if (used < monthlyLimit) {
      return {
        allowed: true,
        chargeMode: 'HON',
        requiredHon,
      };
    }

    throw new ForbiddenException({
      message: `이번 달 비구독자 PREMIUM 이용 한도(월 ${monthlyLimit}회)를 모두 사용하셨습니다. 매월 1일에 초기화되며, 월간/연간 정기 구독 시 모든 PREMIUM 기능을 무제한 무료로 이용하실 수 있습니다.`,
      code: 'PREMIUM_SUBSCRIPTION_REQUIRED',
    });
  }
}
