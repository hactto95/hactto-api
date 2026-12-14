import { ForbiddenException } from '@nestjs/common';
import {
  PREMIUM_SLIP_ANALYSIS_HON,
  PremiumAccessPolicy,
} from './premium-access.policy';
import { DomainAlgorithm } from '../../domain/aggregates/algorithm.entity';

describe('PremiumAccessPolicy (no monthly 10-use limit, subscriber-only ULTRA_PREMIUM)', () => {
  const mockHonService = {
    isEffectiveSubscriber: jest.fn(),
  };

  const standardAlgo = new DomainAlgorithm(
    'SUM_BALANCE',
    2,
    '총합 균형',
    'desc',
    'STANDARD',
  );
  const premiumAlgo = new DomainAlgorithm(
    'ENSEMBLE_PREMIUM',
    15,
    '마스터 앙상블',
    'desc',
    'PREMIUM',
  );
  const ultraPremiumAlgo = new DomainAlgorithm(
    'ANOMALY_REGIME_ULTRA_PREMIUM',
    0,
    '이상 감지 상태 적응형',
    'desc',
    'ULTRA_PREMIUM',
  );

  let policy: PremiumAccessPolicy;

  beforeEach(() => {
    jest.clearAllMocks();
    policy = new PremiumAccessPolicy(mockHonService as any);
  });

  it('allows non-subscribers to use STANDARD and PREMIUM with HON without any monthly limit', async () => {
    mockHonService.isEffectiveSubscriber.mockResolvedValue(false);

    await expect(policy.evaluate('u1', standardAlgo)).resolves.toEqual({
      allowed: true,
      chargeMode: 'HON',
      requiredHon: 2,
    });

    await expect(policy.evaluate('u1', premiumAlgo)).resolves.toEqual({
      allowed: true,
      chargeMode: 'HON',
      requiredHon: 15,
    });

    await expect(policy.evaluateSlipAnalysis('u1', 10)).resolves.toEqual({
      allowed: true,
      chargeMode: 'HON',
      requiredHon: 10,
    });
  });

  it('blocks non-subscribers from ULTRA_PREMIUM with ULTRA_PREMIUM_SUBSCRIPTION_REQUIRED', async () => {
    mockHonService.isEffectiveSubscriber.mockResolvedValue(false);

    await expect(policy.evaluate('u1', ultraPremiumAlgo)).rejects.toThrow(
      ForbiddenException,
    );

    try {
      await policy.evaluate('u1', ultraPremiumAlgo);
    } catch (err: any) {
      expect(err.getResponse()).toMatchObject({
        code: 'ULTRA_PREMIUM_SUBSCRIPTION_REQUIRED',
      });
    }
  });

  it('allows subscribers to use STANDARD, PREMIUM, ULTRA_PREMIUM, and slip analysis for 0 HON', async () => {
    mockHonService.isEffectiveSubscriber.mockResolvedValue(true);

    for (const algo of [standardAlgo, premiumAlgo, ultraPremiumAlgo]) {
      await expect(policy.evaluate('sub1', algo)).resolves.toEqual({
        allowed: true,
        chargeMode: 'SUBSCRIBER_EXEMPT',
        requiredHon: 0,
      });
    }

    await expect(policy.evaluateSlipAnalysis('sub1', 10)).resolves.toEqual({
      allowed: true,
      chargeMode: 'SUBSCRIBER_EXEMPT',
      requiredHon: 0,
    });
  });

  it('returns simplified status with isSubscriber and slipAnalysisHon only', async () => {
    mockHonService.isEffectiveSubscriber.mockResolvedValue(true);
    await expect(policy.getStatus('sub1')).resolves.toEqual({
      isSubscriber: true,
      slipAnalysisHon: PREMIUM_SLIP_ANALYSIS_HON,
    });
  });

  it('allows subscribers and blocks non-subscribers on evaluateUltraSlipAnalysis', async () => {
    mockHonService.isEffectiveSubscriber.mockResolvedValueOnce(true);
    await expect(policy.evaluateUltraSlipAnalysis('sub1')).resolves.toEqual({
      allowed: true,
      chargeMode: 'SUBSCRIBER_EXEMPT',
      requiredHon: 0,
    });

    mockHonService.isEffectiveSubscriber.mockResolvedValueOnce(false);
    await expect(policy.evaluateUltraSlipAnalysis('u1')).rejects.toThrow(
      ForbiddenException,
    );
  });
});
