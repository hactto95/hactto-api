import { LottoSlipPatternAnalyzer } from './lotto-slip-pattern-analyzer';

describe('LottoSlipPatternAnalyzer', () => {
  it('maps numbers 1..45 to 7x7 slip grid coordinates accurately', () => {
    expect(LottoSlipPatternAnalyzer.toPoint(1)).toEqual({
      num: 1,
      row: 0,
      col: 0,
    });
    expect(LottoSlipPatternAnalyzer.toPoint(7)).toEqual({
      num: 7,
      row: 0,
      col: 6,
    });
    expect(LottoSlipPatternAnalyzer.toPoint(8)).toEqual({
      num: 8,
      row: 1,
      col: 0,
    });
    expect(LottoSlipPatternAnalyzer.toPoint(45)).toEqual({
      num: 45,
      row: 6,
      col: 2,
    });
  });

  it('detects diagonal alignment when 3+ numbers lie on the same diagonal', () => {
    // 1=(0,0), 9=(1,1), 17=(2,2), 25=(3,3) -> all row-col = 0
    const result = LottoSlipPatternAnalyzer.analyze([1, 9, 17, 25, 36, 44]);
    expect(result.shapeType).toBe('대각선 관통형');
    expect(result.diagonalGroups[0].direction).toBe('DOWN_RIGHT');
    expect(result.diagonalGroups[0].numbers).toEqual([1, 9, 17, 25]);
    expect(result.paths.sequential).toHaveLength(5);
    expect(result.paths.mst).toHaveLength(5);
    expect(result.paths.hull.length).toBeGreaterThanOrEqual(3);
  });

  it('computes balanced distribution and quadrant sum = 6', () => {
    const result = LottoSlipPatternAnalyzer.analyze([3, 12, 19, 27, 34, 42]);
    const quadSum =
      result.quadrants.topLeft +
      result.quadrants.topRight +
      result.quadrants.bottomLeft +
      result.quadrants.bottomRight;
    expect(quadSum).toBe(6);
    expect(result.patternScore).toBeGreaterThanOrEqual(60);
    expect(result.hullArea).toBeGreaterThan(0);
    expect(result.mstLength).toBeGreaterThan(0);
    expect(result.mstLength).toBeLessThanOrEqual(result.totalPathLength + 1e-6);
  });

  it('detects horizontal line concentration', () => {
    // Row 0: 1,2,3,4,5 + 20
    const result = LottoSlipPatternAnalyzer.analyze([1, 2, 3, 4, 5, 20]);
    expect(result.shapeType).toBe('가로 직선 집중형');
    expect(result.rowDistribution[0]).toBe(5);
  });
});
