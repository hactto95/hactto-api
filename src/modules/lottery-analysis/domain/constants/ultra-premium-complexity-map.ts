import { UltraPremiumType } from '../enums/ultra-premium-type';
import { AlgorithmMetadata } from './algorithm-metadata';

export const UltraPremiumComplexityMap: Record<
  UltraPremiumType,
  AlgorithmMetadata
> = {
  [UltraPremiumType.ANOMALY_REGIME_ULTRA_PREMIUM]: {
    complexity: 0,
    tier: 'ULTRA_PREMIUM',
  },
  [UltraPremiumType.TEMPORAL_RESONANCE_ULTRA_PREMIUM]: {
    complexity: 0,
    tier: 'ULTRA_PREMIUM',
  },
};
