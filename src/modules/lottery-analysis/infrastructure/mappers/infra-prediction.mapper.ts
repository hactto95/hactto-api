import {
  Algorithm,
  Analysis,
  Prediction,
} from '../../../../generated/prisma/client';
import { DomainPrediction } from '../../domain/aggregates/prediction.entity';
import { DomainAnalysis } from '../../domain/aggregates/analysis.entity';
import { InfraAlgorithmMapper } from './infra-algorithm.mapper';
import { PremiumInsight } from '../../domain/strategies/premium/core/premium-types';

export class InfraPredictionMapper {
  static toEntity(
    raw: Prediction & {
      algorithm: Algorithm;
      analysis: Analysis;
    },
  ): DomainPrediction {
    let numbersArray = [0, 0, 0, 0, 0, 0];
    try {
      if (raw.numbers) {
        const parsed = JSON.parse(raw.numbers);
        numbersArray = [
          parsed['1st'] ?? 0,
          parsed['2nd'] ?? 0,
          parsed['3rd'] ?? 0,
          parsed['4th'] ?? 0,
          parsed['5th'] ?? 0,
          parsed['6th'] ?? 0,
        ];
      }
    } catch (e) {
      console.warn(`Failed to parse prediction numbers for id ${raw.id}:`, e);
    }

    const domainAnalysis: DomainAnalysis = new DomainAnalysis(
      raw.analysis.reliability,
      raw.analysis.sum,
      raw.analysis.cnt0s,
      raw.analysis.cnt10s,
      raw.analysis.cnt20s,
      raw.analysis.cnt30s,
      raw.analysis.cnt40s,
      raw.analysis.sumLastDigits,
      JSON.parse(raw.analysis.lastDigit0),
      JSON.parse(raw.analysis.lastDigit1),
      JSON.parse(raw.analysis.lastDigit2),
      JSON.parse(raw.analysis.lastDigit3),
      JSON.parse(raw.analysis.lastDigit4),
      JSON.parse(raw.analysis.lastDigit5),
      JSON.parse(raw.analysis.lastDigit6),
      JSON.parse(raw.analysis.lastDigit7),
      JSON.parse(raw.analysis.lastDigit8),
      JSON.parse(raw.analysis.lastDigit9),
      raw.analysis.even,
      raw.analysis.odd,
      raw.analysis.hot,
      raw.analysis.warm,
      raw.analysis.cold,
      raw.analysis.low,
      raw.analysis.high,
      raw.analysis.ac,
      JSON.parse(raw.analysis.consecutive),
      raw.analysis.id,
    );

    const insight = (raw.insight as unknown as PremiumInsight) ?? undefined;
    const chargedHon = raw.chargedHon ?? 0;
    const listPriceHon =
      raw.listPriceHon && raw.listPriceHon > 0
        ? raw.listPriceHon
        : (raw.algorithm.complexity ?? 0);

    return new DomainPrediction(
      InfraAlgorithmMapper.toEntity(raw.algorithm),
      raw.episode,
      JSON.parse(raw.weights),
      numbersArray,
      domainAnalysis,
      raw.id,
      raw.userId ?? undefined,
      insight,
      chargedHon,
      listPriceHon,
    );
  }

  static toPersistence(entity: DomainPrediction): Prediction {
    const rawNumbers: number[] = entity.getNumberArray();
    const mappedObject = {
      '1st': rawNumbers[0],
      '2nd': rawNumbers[1],
      '3rd': rawNumbers[3 - 1],
      '4th': rawNumbers[3],
      '5th': rawNumbers[4],
      '6th': rawNumbers[5],
    };
    return {
      id: entity.id as number,
      algorithmType: entity.algorithm.type,
      episode: entity.episode,
      weights: JSON.stringify(entity.weights.toValues()),
      numbers: JSON.stringify(mappedObject),
      userId: entity.userId ?? null,
      alias: null,
      insight: (entity.insight as any) ?? null,
      chargedHon: entity.chargedHon ?? 0,
      listPriceHon: entity.listPriceHon ?? entity.algorithm.complexity ?? 0,
      createdAt: new Date(),
    };
  }
}
