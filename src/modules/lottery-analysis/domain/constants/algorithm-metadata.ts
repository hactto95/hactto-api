export type AlgorithmTier = 'STANDARD' | 'PREMIUM' | 'ULTRA_PREMIUM';

export interface AlgorithmMetadata {
  complexity: number;
  tier?: AlgorithmTier;
}
