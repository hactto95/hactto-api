import { SeededRandom } from './seeded-random';
import { CooccurrenceModel } from './cooccurrence-model';

export interface PremiumPairStrength {
  pair: [number, number];
  strength: number; // Lift ratio rounded to 2 decimals
}

export interface PremiumInsight {
  connectivityScore: number; // 0..100 integer
  topPairs: PremiumPairStrength[]; // Top 3 pairs inside the 6 numbers
  metrics: Record<string, number>; // Algorithm-specific mathematical metrics
}

export interface PremiumResult {
  numbers: number[]; // Sorted 6 numbers (1..45)
  insight: PremiumInsight;
}

export interface PremiumExecutionContext {
  rng: SeededRandom;
  model: CooccurrenceModel;
}

export type PremiumFunction = (
  data: number[][],
  ctx?: Partial<PremiumExecutionContext>,
) => Promise<PremiumResult>;
