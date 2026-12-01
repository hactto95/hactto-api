export type AlgorithmTier = 'STANDARD' | 'PREMIUM';

export interface AlgorithmMetadata {
  complexity: number;
  tier?: AlgorithmTier;
}
