import { ForbiddenException } from '@nestjs/common';
import {
  getKstMonthStart,
  PREMIUM_SLIP_ANALYSIS_FEATURE_CODE,
  PREMIUM_SLIP_ANALYSIS_HON,
  PremiumAccessPolicy,
} from './premium-access.policy';
import { DomainAlgorithm } from '../../domain/aggregates/algorithm.entity';

describe('PremiumAccessPolicy', () => {
  const mockPredictionRepo = {
    countUserPremiumPredictions: jest.fn(),
  };
  const mockHonService = {
    isEffectiveSubscriber: jest.fn(),
    countFeatureUsageSince: jest.fn(),
  };

  let policy: PremiumAccessPolicy;
  const premiumAlgo = new DomainAlgorithm(
    'MCMC_PREMIUM',
    13,
    'MCMC',
    'desc',
    'PREMIUM',
  );
  const standardAlgo = new DomainAlgorithm(
    'PAIR_FREQUENCY',
    2,
    'PAIR',
    'desc',
    'STANDARD',
  );

  beforeEach(() => {
    jest.resetAllMocks();
    delete process.env.PREMIUM_SUBSCRIPTION_GATE_ENABLED;
    delete process.env.PREMIUM_MONTHLY_LIMIT;
    delete process.env.PREMIUM_FREE_TRIAL_COUNT;
    delete process.env.PREMIUM_GATE_STARTS_AT;
    mockPredictionRepo.countUserPremiumPredictions.mockResolvedValue(0);
    mockHonService.countFeatureUsageSince.mockResolvedValue(0);
    policy = new PremiumAccessPolicy(
      mockPredictionRepo as any,
      mockHonService as any,
    );
  });

  it('computes KST 1st-of-month boundary accurately across UTC rollover', () => {
    // 2026-11-30 15:30:00Z is 2026-12-01 00:30:00 KST -> KST month start is 2026-11-30 15:00:00Z
    const kstDec1 = new Date('2026-11-30T15:30:00.000Z');
    expect(getKstMonthStart(kstDec1).toISOString()).toBe(
      '2026-11-30T15:00:00.000Z',
    );

    // 2026-11-30 14:59:59Z is 2026-11-30 23:59:59 KST -> KST month start is 2026-10-31 15:00:00Z
    const kstNov30 = new Date('2026-11-30T14:59:59.000Z');
    expect(getKstMonthStart(kstNov30).toISOString()).toBe(
      '2026-10-31T15:00:00.000Z',
    );
  });

  it('charges complexity HON when gate is OFF and user is non-subscriber', async () => {
    mockHonService.isEffectiveSubscriber.mockResolvedValue(false);
    const decision = await policy.evaluate('user-1', premiumAlgo);
    expect(decision).toEqual({
      allowed: true,
      chargeMode: 'HON',
      requiredHon: 13,
    });
  });

  it('exempts subscriber when gate is OFF or ON', async () => {
    process.env.PREMIUM_SUBSCRIPTION_GATE_ENABLED = 'true';
    mockHonService.isEffectiveSubscriber.mockResolvedValue(true);
    const decision = await policy.evaluate('user-1', premiumAlgo);
    expect(decision).toEqual({
      allowed: true,
      chargeMode: 'SUBSCRIBER_EXEMPT',
      requiredHon: 0,
    });
  });

  it('charges normal HON when gate is ON and non-subscriber has < 10 monthly combined uses', async () => {
    process.env.PREMIUM_SUBSCRIPTION_GATE_ENABLED = 'true';
    mockHonService.isEffectiveSubscriber.mockResolvedValue(false);
    mockPredictionRepo.countUserPremiumPredictions.mockResolvedValue(6);
    mockHonService.countFeatureUsageSince.mockResolvedValue(3);

    const decision = await policy.evaluate('user-1', premiumAlgo);
    expect(decision).toEqual({
      allowed: true,
      chargeMode: 'HON',
      requiredHon: 13,
    });
    expect(mockHonService.countFeatureUsageSince).toHaveBeenCalledWith(
      'user-1',
      PREMIUM_SLIP_ANALYSIS_FEATURE_CODE,
      expect.any(Date),
    );
  });

  it('throws 403 PREMIUM_SUBSCRIPTION_REQUIRED when gate is ON and monthly combined uses reach 10', async () => {
    process.env.PREMIUM_SUBSCRIPTION_GATE_ENABLED = 'true';
    mockHonService.isEffectiveSubscriber.mockResolvedValue(false);
    mockPredictionRepo.countUserPremiumPredictions.mockResolvedValue(7);
    mockHonService.countFeatureUsageSince.mockResolvedValue(3);

    await expect(policy.evaluate('user-1', premiumAlgo)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('evaluates slip analysis with 10 HON for non-subscriber and 0 HON for subscriber', async () => {
    process.env.PREMIUM_SUBSCRIPTION_GATE_ENABLED = 'true';
    mockHonService.isEffectiveSubscriber.mockResolvedValue(false);
    mockPredictionRepo.countUserPremiumPredictions.mockResolvedValue(4);
    mockHonService.countFeatureUsageSince.mockResolvedValue(2);

    const nonSubDecision = await policy.evaluateSlipAnalysis('user-1');
    expect(nonSubDecision).toEqual({
      allowed: true,
      chargeMode: 'HON',
      requiredHon: PREMIUM_SLIP_ANALYSIS_HON,
    });

    mockHonService.isEffectiveSubscriber.mockResolvedValue(true);
    const subDecision = await policy.evaluateSlipAnalysis('user-1');
    expect(subDecision).toEqual({
      allowed: true,
      chargeMode: 'SUBSCRIBER_EXEMPT',
      requiredHon: 0,
    });
  });

  it('always charges normal HON for STANDARD algorithms even when gate is ON and monthly limit reached', async () => {
    process.env.PREMIUM_SUBSCRIPTION_GATE_ENABLED = 'true';
    mockHonService.isEffectiveSubscriber.mockResolvedValue(false);
    mockPredictionRepo.countUserPremiumPredictions.mockResolvedValue(10);

    const decision = await policy.evaluate('user-1', standardAlgo);
    expect(decision.chargeMode).toBe('HON');
    expect(decision.requiredHon).toBe(2);
  });
});
