import {
  buildComboKey,
  computeNearMissNumbers,
  evaluatePortfolioBalance,
  HistoricalDraw,
  isSaturdayDrawPendingWindow,
  normalizeLottoNumbers,
  simulateBacktest,
} from './workspace-calculator';

describe('workspace-calculator', () => {
  it('normalizes and sorts 6 valid unique lotto numbers', () => {
    expect(normalizeLottoNumbers([45, 3, 12, 1, 27, 19])).toEqual([
      1, 3, 12, 19, 27, 45,
    ]);
    expect(buildComboKey([10, 2, 30, 4, 20, 40])).toBe('2-4-10-20-30-40');
  });

  it('rejects duplicate or out-of-range lotto numbers', () => {
    expect(() => normalizeLottoNumbers([1, 2, 3, 4, 5, 5])).toThrow();
    expect(() => normalizeLottoNumbers([0, 2, 3, 4, 5, 6])).toThrow();
    expect(() => normalizeLottoNumbers([1, 2, 3, 4, 5, 46])).toThrow();
  });

  it('evaluates portfolio coverage, overheated numbers, and balance score', () => {
    const balanced = evaluatePortfolioBalance([
      [1, 12, 23, 34, 41, 44],
      [4, 15, 26, 37, 42, 45],
      [7, 18, 29, 31, 38, 43],
    ]);
    expect(balanced.totalGames).toBe(3);
    expect(balanced.uniqueCoverageCount).toBe(18);
    expect(balanced.overheatedNumbers).toEqual([]);
    expect(balanced.balanceScore).toBeGreaterThanOrEqual(80);
    expect(balanced.balanceGrade).toBe('EXCELLENT');

    const overheated = evaluatePortfolioBalance([
      [1, 2, 3, 4, 5, 6],
      [1, 2, 3, 7, 8, 9],
      [1, 2, 3, 10, 11, 12],
    ]);
    expect(overheated.overheatedNumbers).toEqual([1, 2, 3]);
    expect(overheated.balanceScore).toBeLessThan(balanced.balanceScore);
  });

  it('simulates historical backtest accurately across ranks and ROI', () => {
    const draws: HistoricalDraw[] = [
      {
        episode: 100,
        drawDate: '20260101',
        numbers: [1, 2, 3, 4, 5, 6],
        bonus: 7,
        rank1WinAmount: 2_000_000_000,
        rank2WinAmount: 50_000_000,
        rank3WinAmount: 1_500_000,
        rank4WinAmount: 50_000,
        rank5WinAmount: 5_000,
      },
      {
        episode: 99,
        drawDate: '20251225',
        numbers: [1, 2, 3, 20, 30, 40],
        bonus: 45,
        rank1WinAmount: 2_000_000_000,
        rank2WinAmount: 50_000_000,
        rank3WinAmount: 1_500_000,
        rank4WinAmount: 50_000,
        rank5WinAmount: 5_000,
      },
      {
        episode: 98,
        drawDate: '20251218',
        numbers: [10, 11, 12, 13, 14, 15],
        bonus: 16,
        rank1WinAmount: 2_000_000_000,
        rank2WinAmount: 50_000_000,
        rank3WinAmount: 1_500_000,
        rank4WinAmount: 50_000,
        rank5WinAmount: 5_000,
      },
    ];

    const res = simulateBacktest([1, 2, 3, 4, 5, 7], draws);
    expect(res.totalDraws).toBe(3);
    expect(res.totalCost).toBe(3_000);
    expect(res.rankCounts[2]).toBe(1);
    expect(res.rankCounts[5]).toBe(1);
    expect(res.bestRank).toBe(2);
    expect(res.bestEpisode).toBe(100);
    expect(res.totalPrize).toBe(50_005_000);
    expect(res.nearMissTop3[0].episode).toBe(100);
  });

  it('detects +/-1 near-miss numbers excluding exact matches', () => {
    expect(
      computeNearMissNumbers([1, 11, 20, 30, 40, 45], [2, 11, 21, 35, 42, 44]),
    ).toEqual([1, 20, 45]);
  });

  it('identifies Saturday 20:00~20:50 KST draw pending window', () => {
    // 2026-12-19 is Saturday; 20:15 KST == 11:15 UTC
    expect(isSaturdayDrawPendingWindow(new Date('2026-12-19T11:15:00Z'))).toBe(
      true,
    );
    // 20:55 KST == 11:55 UTC
    expect(isSaturdayDrawPendingWindow(new Date('2026-12-19T11:55:00Z'))).toBe(
      false,
    );
  });
});
