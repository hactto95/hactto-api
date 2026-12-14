import { DomainAlgorithm } from './algorithm.entity';

describe('DomainAlgorithm 3-Tier classification', () => {
  it('classifies ULTRA_PREMIUM without leaking into isPremium()', () => {
    const ultra = new DomainAlgorithm(
      'ANOMALY_REGIME_ULTRA_PREMIUM',
      0,
      '이상 감지 상태 적응형',
      'desc',
      'ULTRA_PREMIUM',
    );
    expect(ultra.isUltraPremium()).toBe(true);
    expect(ultra.isPremium()).toBe(false);
    expect(ultra.isAnyPremium()).toBe(true);
  });

  it('classifies ULTRA_PREMIUM by suffix even if tier defaults to STANDARD', () => {
    const ultraBySuffix = new DomainAlgorithm(
      'TEMPORAL_RESONANCE_ULTRA_PREMIUM',
      0,
    );
    expect(ultraBySuffix.isUltraPremium()).toBe(true);
    expect(ultraBySuffix.isPremium()).toBe(false);
    expect(ultraBySuffix.isAnyPremium()).toBe(true);
  });

  it('classifies PREMIUM accurately', () => {
    const prem = new DomainAlgorithm(
      'ENSEMBLE_PREMIUM',
      15,
      '앙상블',
      'desc',
      'PREMIUM',
    );
    expect(prem.isUltraPremium()).toBe(false);
    expect(prem.isPremium()).toBe(true);
    expect(prem.isAnyPremium()).toBe(true);
  });

  it('classifies STANDARD accurately', () => {
    const std = new DomainAlgorithm(
      'SUM_BALANCE',
      2,
      '합계',
      'desc',
      'STANDARD',
    );
    expect(std.isUltraPremium()).toBe(false);
    expect(std.isPremium()).toBe(false);
    expect(std.isAnyPremium()).toBe(false);
  });
});
