import { InfraAlgorithmMapper } from './infra-algorithm.mapper';

describe('InfraAlgorithmMapper', () => {
  it('maps ULTRA_PREMIUM tier accurately in both toEntity and toPersistence', () => {
    const entity = InfraAlgorithmMapper.toEntity({
      type: 'ANOMALY_REGIME_ULTRA_PREMIUM',
      name: 'Anomaly Regime',
      complexity: 0,
      tier: 'ULTRA_PREMIUM',
      description: 'desc',
    });

    expect(entity.tier).toBe('ULTRA_PREMIUM');
    expect(entity.isUltraPremium()).toBe(true);
    expect(entity.isPremium()).toBe(false);

    const persistence = InfraAlgorithmMapper.toPersistence(entity);
    expect(persistence.tier).toBe('ULTRA_PREMIUM');
  });

  it('maps PREMIUM and STANDARD tiers accurately', () => {
    const premium = InfraAlgorithmMapper.toEntity({
      type: 'ENSEMBLE_PREMIUM',
      name: 'Ensemble',
      complexity: 15,
      tier: 'PREMIUM',
      description: null,
    });
    expect(premium.tier).toBe('PREMIUM');
    expect(InfraAlgorithmMapper.toPersistence(premium).tier).toBe('PREMIUM');

    const standard = InfraAlgorithmMapper.toEntity({
      type: 'MIN_COUNT',
      name: 'Min Count',
      complexity: 2,
      tier: 'STANDARD',
      description: null,
    });
    expect(standard.tier).toBe('STANDARD');
    expect(InfraAlgorithmMapper.toPersistence(standard).tier).toBe('STANDARD');
  });
});
