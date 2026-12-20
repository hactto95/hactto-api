import { AggregateRoot } from '@nestjs/cqrs';
import { LottoNumberSet } from '../vos/lotto-number-set.vo';
import { WinningNumberDrawnEvent } from '../events/winning-number-drawn.event';

export interface RankPrizeInfo {
  winCount: number | null;
  winAmount: number | null;
}

export interface WinningNumberPrizeInfo {
  drawDate: string | null;
  totalSalesAmount: number | null;
  ranks: {
    1: RankPrizeInfo;
    2: RankPrizeInfo;
    3: RankPrizeInfo;
    4: RankPrizeInfo;
    5: RankPrizeInfo;
  };
  purchaseTypeCounts: {
    auto: number | null;
    manual: number | null;
    semiAuto: number | null;
  };
}

export class DomainWinningNumber extends AggregateRoot {
  public readonly episode: number;
  public numberSet: LottoNumberSet;
  public isDrawn: boolean;
  public prizeInfo: WinningNumberPrizeInfo | null;
  public analysis?: any;

  constructor(
    episode: number,
    numbers: number[],
    isDrawn: boolean,
    prizeInfo: WinningNumberPrizeInfo | null = null,
  ) {
    super();
    this.episode = episode;
    this.numberSet = new LottoNumberSet(numbers);
    this.isDrawn = isDrawn;
    this.prizeInfo = prizeInfo;
  }

  draw(
    numbers: number[],
    prizeInfo: WinningNumberPrizeInfo | null = null,
  ): void {
    if (this.isDrawn) throw new Error('Already drawn episode');
    this.numberSet = new LottoNumberSet(numbers);
    this.isDrawn = true;
    if (prizeInfo) {
      this.prizeInfo = prizeInfo;
    }
    this.apply(new WinningNumberDrawnEvent(this.episode, numbers));
  }

  updatePrizeInfo(prizeInfo: WinningNumberPrizeInfo | null): void {
    this.prizeInfo = prizeInfo;
  }

  getNumberArray(): number[] {
    return this.numberSet.toValues();
  }

  isContain(number: number): boolean {
    return this.getNumberArray().includes(number);
  }
}
