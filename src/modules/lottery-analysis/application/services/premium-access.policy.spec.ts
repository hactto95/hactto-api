import { ForbiddenException } from '@nestjs/common';
import { PremiumAccessPolicy } from './premium-access.policy';
import { DomainAlgorithm } from '../../domain/aggregates/algorithm.entity';

describe('PremiumAccessPolicy', () => {
  const mockPredictionRepo = {
    countUserPremiumPredictions: jest.fn(),
  };
  const mockHonService = {
    isEffectiveSubscriber: jest.fn(),
  };

  let policy: PremiumAccessPolicy;
  const premiumAlgo = new DomainAlgorithm(
    'MCMC_PREMIUM',
    20,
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
    delete process.env.PREMIUM_FREE_TRIAL_COUNT;
    policy = new PremiumAccessPolicy(
      mockPredictionRepo as any,
      mockHonService as any,
    );
  });

  it('charges complexity HON when gate is OFF and user is non-subscriber', async () => {
    mockHonService.isEffectiveSubscriber.mockResolvedValue(false);
    const decision = await policy.evaluate('user-1', premiumAlgo);
    expect(decision).toEqual({
      allowed: true,
      chargeMode: 'HON',
      requiredHon: 20,
    });
  });

  it('exempts subscriber when gate is OFF', async () => {
    mockHonService.isEffectiveSubscriber.mockResolvedValue(true);
    const decision = await policy.evaluate('user-1', premiumAlgo);
    expect(decision.chargeMode).toBe('SUBSCRIBER_EXEMPT');
    expect(decision.requiredHon).toBe(0);
  });

  it('grants FREE_TRIAL (0 HON) when gate is ON and non-subscriber has < 5 uses', async () => {
    process.env.PREMIUM_SUBSCRIPTION_GATE_ENABLED = 'true';
    mockHonService.isEffectiveSubscriber.mockResolvedValue(false);
    mockPredictionRepo.countUserPremiumPredictions.mockResolvedValue(3);

    const decision = await policy.evaluate('user-1', premiumAlgo);
    expect(decision).toEqual({
      allowed: true,
      chargeMode: 'FREE_TRIAL',
      requiredHon: 0,
    });
  });

  it('throws 403 PREMIUM_SUBSCRIPTION_REQUIRED when gate is ON and non-subscriber used 5 trials', async () => {
    process.env.PREMIUM_SUBSCRIPTION_GATE_ENABLED = 'true';
    mockHonService.isEffectiveSubscriber.mockResolvedValue(false);
    mockPredictionRepo.countUserPremiumPredictions.mockResolvedValue(5);

    await expect(policy.evaluate('user-1', premiumAlgo)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('always charges normal HON for STANDARD algorithms even when gate is ON', async () => {
    process.env.PREMIUM_SUBSCRIPTION_GATE_ENABLED = 'true';
    mockHonService.isEffectiveSubscriber.mockResolvedValue(false);
    const decision = await policy.evaluate('user-1', standardAlgo);
    expect(decision.chargeMode).toBe('HON');
    expect(decision.requiredHon).toBe(2);
  });
});
