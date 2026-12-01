import { AggregateRoot } from '@nestjs/cqrs';
import { LottoNumberSet } from '../../../number/domain/vos/lotto-number-set.vo';
import { DomainAnalysis } from './analysis.entity';
import { AnalysisWinningNumber } from './winning-number.entity';
import { Weights } from '../vos/weights.vo';
import { PredictionAnalyzedEvent } from '../events/prediction-analyzed.event';
import { DomainAlgorithm } from './algorithm.entity';
import { PremiumInsight } from '../strategies/premium/core/premium-types';

export class DomainPrediction extends AggregateRoot {
  public id?: number;
  public readonly algorithm: DomainAlgorithm;
  public readonly episode: number;
  public readonly weights: Weights;
  public readonly numberSet: LottoNumberSet;
  public readonly userId?: string;
  public analysis: DomainAnalysis;
  public insight?: PremiumInsight;
  public chargedHon: number;
  public listPriceHon: number;

  constructor(
    algorithm: DomainAlgorithm,
    episode: number,
    weights: number[],
    numbers: number[],
    analysis: DomainAnalysis,
    id?: number,
    userId?: string,
    insight?: PremiumInsight,
    chargedHon: number = 0,
    listPriceHon?: number,
  ) {
    super();
    this.algorithm = algorithm;
    this.episode = episode;
    this.weights = new Weights(weights);
    this.numberSet = new LottoNumberSet(numbers);
    this.id = id;
    this.userId = userId;
    this.analysis = analysis;
    this.insight = insight;
    this.chargedHon = chargedHon;
    this.listPriceHon = listPriceHon ?? algorithm.complexity ?? 0;
  }

  isNonZero(): boolean {
    return this.numberSet.isNonZero();
  }

  getNumberArray(): number[] {
    return this.numberSet.toValues();
  }

  getWeights(): number[] {
    return this.weights.toValues();
  }

  calculateReliability(
    winningNumber: AnalysisWinningNumber,
    customWeights?: number[],
  ): void {
    if (!this.isNonZero()) {
      this.analysis.setReliability(-1);
      this.apply(new PredictionAnalyzedEvent(this.userId, this.analysis));
      return;
    }

    const WEIGHTS = customWeights || Array(6).fill(100 / 6);
    let score = 0;

    const winningNumbers = winningNumber.numbers;
    const predictedNumbers = this.getNumberArray();

    for (let i = 0; i < 6; i++) {
      if (winningNumbers[i] === 0) continue;
      const distance = Math.abs(winningNumbers[i] - predictedNumbers[i]);
      score += WEIGHTS[i] / (1 + distance);
    }

    const finalScore = Math.round(score * 10) / 10;

    this.analysis.setReliability(finalScore);
    this.apply(new PredictionAnalyzedEvent(this.userId, this.analysis));
  }
}
