import { WinningNumber } from '../../../../generated/prisma/client';
import {
  DomainWinningNumber,
  WinningNumberPrizeInfo,
} from '../../domain/aggregates/winning-number.entity';

function toNullableNumber(
  val: bigint | number | null | undefined,
): number | null {
  if (val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function toNullableBigInt(val: number | null | undefined): bigint | null {
  if (val === null || val === undefined || !Number.isFinite(val)) return null;
  return BigInt(Math.trunc(val));
}

function hasAnyPrizeField(raw: any): boolean {
  return (
    (raw.drawDate !== null && raw.drawDate !== undefined) ||
    (raw.totalSalesAmount !== null && raw.totalSalesAmount !== undefined) ||
    (raw.rank1WinAmount !== null && raw.rank1WinAmount !== undefined) ||
    (raw.rank1WinCount !== null && raw.rank1WinCount !== undefined) ||
    (raw.rank2WinAmount !== null && raw.rank2WinAmount !== undefined) ||
    (raw.rank3WinAmount !== null && raw.rank3WinAmount !== undefined) ||
    (raw.rank4WinAmount !== null && raw.rank4WinAmount !== undefined) ||
    (raw.rank5WinAmount !== null && raw.rank5WinAmount !== undefined) ||
    (raw.autoWinCount !== null && raw.autoWinCount !== undefined) ||
    (raw.manualWinCount !== null && raw.manualWinCount !== undefined) ||
    (raw.semiAutoWinCount !== null && raw.semiAutoWinCount !== undefined)
  );
}

export class InfraWinningNumberMapper {
  static toEntity(raw: any): DomainWinningNumber {
    const numbersArray = [
      raw.lt1WnNo,
      raw.lt2WnNo,
      raw.lt3WnNo,
      raw.lt4WnNo,
      raw.lt5WnNo,
      raw.lt6WnNo,
      raw.ltBnsWnNo,
    ];
    const prizeInfo: WinningNumberPrizeInfo | null = hasAnyPrizeField(raw)
      ? {
          drawDate: raw.drawDate ?? null,
          totalSalesAmount: toNullableNumber(raw.totalSalesAmount),
          ranks: {
            1: {
              winCount: toNullableNumber(raw.rank1WinCount),
              winAmount: toNullableNumber(raw.rank1WinAmount),
            },
            2: {
              winCount: toNullableNumber(raw.rank2WinCount),
              winAmount: toNullableNumber(raw.rank2WinAmount),
            },
            3: {
              winCount: toNullableNumber(raw.rank3WinCount),
              winAmount: toNullableNumber(raw.rank3WinAmount),
            },
            4: {
              winCount: toNullableNumber(raw.rank4WinCount),
              winAmount: toNullableNumber(raw.rank4WinAmount),
            },
            5: {
              winCount: toNullableNumber(raw.rank5WinCount),
              winAmount: toNullableNumber(raw.rank5WinAmount),
            },
          },
          purchaseTypeCounts: {
            auto: toNullableNumber(raw.autoWinCount),
            manual: toNullableNumber(raw.manualWinCount),
            semiAuto: toNullableNumber(raw.semiAutoWinCount),
          },
        }
      : null;

    const entity = new DomainWinningNumber(
      raw.episode,
      numbersArray,
      raw.isDrawn,
      prizeInfo,
    );
    if (raw.winningNumberAnalysis?.analysis) {
      const a = raw.winningNumberAnalysis.analysis;
      entity.analysis = {
        id: a.id,
        reliability: a.reliability,
        sum: a.sum,
        cnt0s: a.cnt0s,
        cnt10s: a.cnt10s,
        cnt20s: a.cnt20s,
        cnt30s: a.cnt30s,
        cnt40s: a.cnt40s,
        sumLastDigits: a.sumLastDigits,
        lastDigit0: JSON.parse(a.lastDigit0),
        lastDigit1: JSON.parse(a.lastDigit1),
        lastDigit2: JSON.parse(a.lastDigit2),
        lastDigit3: JSON.parse(a.lastDigit3),
        lastDigit4: JSON.parse(a.lastDigit4),
        lastDigit5: JSON.parse(a.lastDigit5),
        lastDigit6: JSON.parse(a.lastDigit6),
        lastDigit7: JSON.parse(a.lastDigit7),
        lastDigit8: JSON.parse(a.lastDigit8),
        lastDigit9: JSON.parse(a.lastDigit9),
        even: a.even,
        odd: a.odd,
        hot: a.hot,
        warm: a.warm,
        cold: a.cold,
        low: a.low,
        high: a.high,
        ac: a.ac,
        consecutive: JSON.parse(a.consecutive),
      };
    }
    return entity;
  }

  static toPersistence(entity: DomainWinningNumber): WinningNumber {
    const rawNumbers: number[] = entity.getNumberArray();
    const p = entity.prizeInfo;
    return {
      episode: entity.episode,
      lt1WnNo: rawNumbers[0],
      lt2WnNo: rawNumbers[1],
      lt3WnNo: rawNumbers[2],
      lt4WnNo: rawNumbers[3],
      lt5WnNo: rawNumbers[4],
      lt6WnNo: rawNumbers[5],
      ltBnsWnNo: rawNumbers[6],
      isDrawn: entity.isDrawn,
      drawDate: p?.drawDate ?? null,
      totalSalesAmount: toNullableBigInt(p?.totalSalesAmount),
      rank1WinCount: p?.ranks[1].winCount ?? null,
      rank1WinAmount: toNullableBigInt(p?.ranks[1].winAmount),
      rank2WinCount: p?.ranks[2].winCount ?? null,
      rank2WinAmount: toNullableBigInt(p?.ranks[2].winAmount),
      rank3WinCount: p?.ranks[3].winCount ?? null,
      rank3WinAmount: toNullableBigInt(p?.ranks[3].winAmount),
      rank4WinCount: p?.ranks[4].winCount ?? null,
      rank4WinAmount: toNullableBigInt(p?.ranks[4].winAmount),
      rank5WinCount: p?.ranks[5].winCount ?? null,
      rank5WinAmount: toNullableBigInt(p?.ranks[5].winAmount),
      autoWinCount: p?.purchaseTypeCounts.auto ?? null,
      manualWinCount: p?.purchaseTypeCounts.manual ?? null,
      semiAutoWinCount: p?.purchaseTypeCounts.semiAuto ?? null,
    };
  }
}
