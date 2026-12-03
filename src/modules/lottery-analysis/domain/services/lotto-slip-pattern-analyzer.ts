export interface SlipPoint {
  num: number;
  row: number; // 0..6
  col: number; // 0..6
}

export interface DiagonalGroup {
  direction: 'DOWN_RIGHT' | 'DOWN_LEFT';
  numbers: number[];
}

export interface SlipGeometryAnalysis {
  points: SlipPoint[];
  paths: {
    sequential: [number, number][];
    mst: [number, number][];
    hull: number[];
  };
  shapeType: string;
  shapeSummary: string;
  patternScore: number; // 0..100
  totalPathLength: number;
  mstLength: number;
  hullArea: number;
  coverageRatio: number; // 0..100 (%)
  centroid: { row: number; col: number };
  centerOffset: number;
  diagonalGroups: DiagonalGroup[];
  rowDistribution: number[]; // length 7
  colDistribution: number[]; // length 7
  occupiedRows: number;
  occupiedCols: number;
  quadrants: {
    topLeft: number;
    topRight: number;
    bottomLeft: number;
    bottomRight: number;
  };
}

const SLIP_COLS = 7;
const SLIP_ROWS = 7;
const MAX_SLIP_AREA = 36; // 6 x 6 grid bounding area on 7x7 slip
const SLIP_CENTER_ROW = 2.86;
const SLIP_CENTER_COL = 3.0;

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function dist(a: SlipPoint, b: SlipPoint): number {
  return Math.hypot(a.row - b.row, a.col - b.col);
}

function cross(o: SlipPoint, a: SlipPoint, b: SlipPoint): number {
  return (a.col - o.col) * (b.row - o.row) - (a.row - o.row) * (b.col - o.col);
}

/**
 * Andrew's Monotone Chain Convex Hull on 7x7 slip grid coordinates (x=col, y=row).
 */
function computeConvexHull(points: SlipPoint[]): SlipPoint[] {
  if (points.length <= 2) return [...points];
  const sorted = [...points].sort((a, b) =>
    a.col !== b.col ? a.col - b.col : a.row - b.row,
  );

  const lower: SlipPoint[] = [];
  for (const p of sorted) {
    while (
      lower.length >= 2 &&
      cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0
    ) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper: SlipPoint[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (
      upper.length >= 2 &&
      cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0
    ) {
      upper.pop();
    }
    upper.push(p);
  }

  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

/**
 * Shoelace polygon area in grid units^2.
 */
function computePolygonArea(hull: SlipPoint[]): number {
  if (hull.length < 3) return 0;
  let area2 = 0;
  for (let i = 0; i < hull.length; i++) {
    const curr = hull[i];
    const next = hull[(i + 1) % hull.length];
    area2 += curr.col * next.row - next.col * curr.row;
  }
  return Math.abs(area2) / 2;
}

/**
 * Prim's algorithm Minimum Spanning Tree over the 6 slip points.
 */
function computeMst(points: SlipPoint[]): {
  edges: [number, number][];
  totalLength: number;
} {
  const n = points.length;
  if (n < 2) return { edges: [], totalLength: 0 };

  const inTree = new Array<boolean>(n).fill(false);
  const minDist = new Array<number>(n).fill(Infinity);
  const parent = new Array<number>(n).fill(-1);

  minDist[0] = 0;
  const edges: [number, number][] = [];
  let totalLength = 0;

  for (let step = 0; step < n; step++) {
    let u = -1;
    for (let i = 0; i < n; i++) {
      if (!inTree[i] && (u === -1 || minDist[i] < minDist[u])) {
        u = i;
      }
    }
    if (u === -1) break;
    inTree[u] = true;

    if (parent[u] !== -1) {
      edges.push([points[parent[u]].num, points[u].num]);
      totalLength += minDist[u];
    }

    for (let v = 0; v < n; v++) {
      if (!inTree[v]) {
        const d = dist(points[u], points[v]);
        if (d < minDist[v]) {
          minDist[v] = d;
          parent[v] = u;
        }
      }
    }
  }

  return { edges, totalLength };
}

export class LottoSlipPatternAnalyzer {
  static toPoint(num: number): SlipPoint {
    return {
      num,
      row: Math.floor((num - 1) / SLIP_COLS),
      col: (num - 1) % SLIP_COLS,
    };
  }

  static analyze(numbers: number[]): SlipGeometryAnalysis {
    const uniqueSorted = Array.from(
      new Set(numbers.filter((n) => Number.isInteger(n) && n >= 1 && n <= 45)),
    ).sort((a, b) => a - b);

    const points = uniqueSorted.map((n) => this.toPoint(n));

    // 1. Sequential path (ascending number order)
    const sequential: [number, number][] = [];
    let totalPathLength = 0;
    for (let i = 0; i < points.length - 1; i++) {
      sequential.push([points[i].num, points[i + 1].num]);
      totalPathLength += dist(points[i], points[i + 1]);
    }

    // 2. Minimum Spanning Tree (cluster network)
    const { edges: mst, totalLength: mstLength } = computeMst(points);

    // 3. Convex Hull (outer bounding polygon)
    const hullPoints = computeConvexHull(points);
    const hull = hullPoints.map((p) => p.num);
    const hullArea = computePolygonArea(hullPoints);
    const coverageRatio = Math.min(100, (hullArea / MAX_SLIP_AREA) * 100);

    // 4. Centroid & offset from slip center
    const centroidRow =
      points.length > 0
        ? points.reduce((acc, p) => acc + p.row, 0) / points.length
        : SLIP_CENTER_ROW;
    const centroidCol =
      points.length > 0
        ? points.reduce((acc, p) => acc + p.col, 0) / points.length
        : SLIP_CENTER_COL;
    const centerOffset = Math.hypot(
      centroidRow - SLIP_CENTER_ROW,
      centroidCol - SLIP_CENTER_COL,
    );

    // 5. Row / Column / Quadrant distributions
    const rowDistribution = new Array<number>(SLIP_ROWS).fill(0);
    const colDistribution = new Array<number>(SLIP_COLS).fill(0);
    const quadrants = {
      topLeft: 0,
      topRight: 0,
      bottomLeft: 0,
      bottomRight: 0,
    };

    for (const p of points) {
      rowDistribution[p.row]++;
      colDistribution[p.col]++;
      const isTop = p.row <= 2;
      const isLeft = p.col <= 3;
      if (isTop && isLeft) quadrants.topLeft++;
      else if (isTop && !isLeft) quadrants.topRight++;
      else if (!isTop && isLeft) quadrants.bottomLeft++;
      else quadrants.bottomRight++;
    }

    const occupiedRows = rowDistribution.filter((c) => c > 0).length;
    const occupiedCols = colDistribution.filter((c) => c > 0).length;

    // 6. Diagonal alignments (row - col = const for DOWN_RIGHT, row + col = const for DOWN_LEFT)
    const downRightMap = new Map<number, number[]>();
    const downLeftMap = new Map<number, number[]>();
    for (const p of points) {
      const drKey = p.row - p.col;
      const dlKey = p.row + p.col;
      downRightMap.set(drKey, [...(downRightMap.get(drKey) || []), p.num]);
      downLeftMap.set(dlKey, [...(downLeftMap.get(dlKey) || []), p.num]);
    }

    const diagonalGroups: DiagonalGroup[] = [];
    for (const nums of downRightMap.values()) {
      if (nums.length >= 2) {
        diagonalGroups.push({ direction: 'DOWN_RIGHT', numbers: nums });
      }
    }
    for (const nums of downLeftMap.values()) {
      if (nums.length >= 2) {
        diagonalGroups.push({ direction: 'DOWN_LEFT', numbers: nums });
      }
    }
    diagonalGroups.sort((a, b) => b.numbers.length - a.numbers.length);

    // 7. Geometric shape classification & summary
    const maxDiagLen =
      diagonalGroups.length > 0 ? diagonalGroups[0].numbers.length : 0;
    const maxRowCount = Math.max(...rowDistribution, 0);
    const maxColCount = Math.max(...colDistribution, 0);
    const topCount = quadrants.topLeft + quadrants.topRight;
    const bottomCount = quadrants.bottomLeft + quadrants.bottomRight;
    const leftCount = quadrants.topLeft + quadrants.bottomLeft;
    const rightCount = quadrants.topRight + quadrants.bottomRight;

    let shapeType = '균형 분산형';
    let shapeSummary =
      '번호들이 7×7 용지 전반에 고르게 퍼져 있어 안정적인 공간 균형을 이룹니다.';

    if (maxDiagLen >= 3) {
      shapeType = '대각선 관통형';
      shapeSummary = `대각선 축 위에 ${maxDiagLen}개 번호가 일렬로 정렬된 뚜렷한 사선 패턴입니다.`;
    } else if (maxRowCount >= 4 || maxColCount >= 4) {
      shapeType = maxRowCount >= 4 ? '가로 직선 집중형' : '세로 직선 집중형';
      shapeSummary =
        maxRowCount >= 4
          ? `특정 가로 행에 ${maxRowCount}개 번호가 집중된 일자형 배열입니다.`
          : `특정 세로 열에 ${maxColCount}개 번호가 집중된 수직형 배열입니다.`;
    } else if (mstLength <= 7.5 && coverageRatio < 20) {
      shapeType = '밀집 군집형';
      shapeSummary =
        '번호 간 격자 거리가 매우 가까워 특정 구역에 응집된 패턴을 보입니다.';
    } else if (coverageRatio >= 45 && centerOffset <= 1.2) {
      shapeType = '광역 외곽 포위형';
      shapeSummary =
        '외곽 볼록 다각형이 용지의 넓은 영역을 감싸며 중심 균형을 유지합니다.';
    } else if (topCount >= 5) {
      shapeType = '상단 편중형';
      shapeSummary =
        '번호가 용지 상단(1~21번 영역)에 집중되어 저번호 비중이 높은 형태입니다.';
    } else if (bottomCount >= 5) {
      shapeType = '하단 편중형';
      shapeSummary =
        '번호가 용지 하단(22~45번 영역)에 집중되어 고번호 비중이 높은 형태입니다.';
    } else if (leftCount >= 5) {
      shapeType = '좌측 편중형';
      shapeSummary =
        '번호가 용지 왼쪽 열(1~4열)에 치우쳐 분포하는 비대칭 패턴입니다.';
    } else if (rightCount >= 5) {
      shapeType = '우측 편중형';
      shapeSummary =
        '번호가 용지 오른쪽 열(5~7열)에 치우쳐 분포하는 비대칭 패턴입니다.';
    } else if (occupiedRows >= 4 && occupiedCols >= 4 && centerOffset <= 1.35) {
      shapeType = '균형 분산형';
      shapeSummary =
        '행·열 점유와 무게중심이 이상적 구간에 위치해 역대 당첨 용지 분포와 유사합니다.';
    } else {
      shapeType = '비대칭 복합형';
      shapeSummary =
        '부분 군집과 원거리 번호가 혼합되어 독특한 다각형 윤곽을 형성합니다.';
    }

    // 8. Pattern Balance Score (0..100)
    // Optimal historical lotto slip ranges: occupiedRows 4~5, occupiedCols 4~5,
    // coverageRatio 22~55%, centerOffset <= 1.2, maxRowCount <= 2, maxColCount <= 2
    let score = 50;
    if (occupiedRows >= 4 && occupiedRows <= 5) score += 14;
    else if (occupiedRows === 3 || occupiedRows === 6) score += 7;
    else score -= 8;

    if (occupiedCols >= 4 && occupiedCols <= 5) score += 14;
    else if (occupiedCols === 3 || occupiedCols === 6) score += 7;
    else score -= 8;

    if (coverageRatio >= 20 && coverageRatio <= 58) score += 12;
    else if (coverageRatio >= 12 && coverageRatio < 20) score += 5;
    else score -= 6;

    if (centerOffset <= 1.1) score += 10;
    else if (centerOffset <= 1.7) score += 4;
    else score -= 8;

    if (maxRowCount >= 4) score -= 12;
    if (maxColCount >= 4) score -= 12;

    const patternScore = Math.max(15, Math.min(98, Math.round(score)));

    return {
      points,
      paths: {
        sequential,
        mst,
        hull,
      },
      shapeType,
      shapeSummary,
      patternScore,
      totalPathLength: round2(totalPathLength),
      mstLength: round2(mstLength),
      hullArea: round2(hullArea),
      coverageRatio: round2(coverageRatio),
      centroid: {
        row: round2(centroidRow),
        col: round2(centroidCol),
      },
      centerOffset: round2(centerOffset),
      diagonalGroups,
      rowDistribution,
      colDistribution,
      occupiedRows,
      occupiedCols,
      quadrants,
    };
  }
}
