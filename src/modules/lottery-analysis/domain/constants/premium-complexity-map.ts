import { AlgorithmMetadata } from './algorithm-metadata';
import { PremiumType } from '../enums/premium-type';

export const PremiumComplexityMap: Record<PremiumType, AlgorithmMetadata> = {
  [PremiumType.MUTUAL_INFORMATION_PREMIUM]: {
    complexity: 10,
    tier: 'PREMIUM',
  },
  [PremiumType.BAYESIAN_PREMIUM]: {
    complexity: 12,
    tier: 'PREMIUM',
  },
  [PremiumType.GRAPH_NETWORK_PREMIUM]: {
    complexity: 12,
    tier: 'PREMIUM',
  },
  [PremiumType.SPECTRAL_PREMIUM]: {
    complexity: 15,
    tier: 'PREMIUM',
  },
  [PremiumType.EVOLUTIONARY_PREMIUM]: {
    complexity: 15,
    tier: 'PREMIUM',
  },
  [PremiumType.MCMC_PREMIUM]: {
    complexity: 20,
    tier: 'PREMIUM',
  },
  [PremiumType.ENSEMBLE_PREMIUM]: {
    complexity: 30,
    tier: 'PREMIUM',
  },
};
