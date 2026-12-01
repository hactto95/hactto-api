import { SeededRandom } from './seeded-random';

export interface EigenResult {
  eigenvalues: number[];
  eigenvectors: number[][]; // eigenvectors[k][i] is i-th component of k-th eigenvector sorted by descending eigenvalue
}

/**
 * Classical cyclic Jacobi eigenvalue algorithm for real symmetric n x n matrix.
 */
export function jacobiEigenDecomposition(
  matrix: number[][],
  maxSweeps: number = 25,
): EigenResult {
  const n = matrix.length;
  const a: number[][] = matrix.map((row) => [...row]);
  const v: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (__, j) => (i === j ? 1 : 0)),
  );

  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let offDiagNorm = 0;
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        offDiagNorm += a[p][q] * a[p][q];
      }
    }
    if (offDiagNorm < 1e-10) break;

    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = a[p][q];
        if (Math.abs(apq) < 1e-12) continue;

        const app = a[p][p];
        const aqq = a[q][q];
        const tau = (aqq - app) / (2 * apq);
        const t =
          tau >= 0
            ? 1 / (tau + Math.sqrt(1 + tau * tau))
            : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        a[p][p] = app - t * apq;
        a[q][q] = aqq + t * apq;
        a[p][q] = a[q][p] = 0;

        for (let r = 0; r < n; r++) {
          if (r !== p && r !== q) {
            const arp = a[r][p];
            const arq = a[r][q];
            a[r][p] = a[p][r] = c * arp - s * arq;
            a[r][q] = a[q][r] = s * arp + c * arq;
          }
          const vrp = v[r][p];
          const vrq = v[r][q];
          v[r][p] = c * vrp - s * vrq;
          v[r][q] = s * vrp + c * vrq;
        }
      }
    }
  }

  const indices = Array.from({ length: n }, (_, i) => i).sort(
    (i, j) => a[j][j] - a[i][j],
  );

  const eigenvalues = indices.map((idx) => a[idx][idx]);
  const eigenvectors = indices.map((colIdx) =>
    Array.from({ length: n }, (_, rowIdx) => v[rowIdx][colIdx]),
  );

  return { eigenvalues, eigenvectors };
}

export function kMeansPlusPlus(
  points: number[][],
  k: number,
  rng: SeededRandom,
  maxIter: number = 25,
): number[] {
  const n = points.length;
  const dim = points[0]?.length || 1;
  const centroids: number[][] = [];
  centroids.push([...points[rng.nextInt(0, n - 1)]]);

  const distSq = (a: number[], b: number[]) => {
    let s = 0;
    for (let d = 0; d < dim; d++) {
      const diff = a[d] - b[d];
      s += diff * diff;
    }
    return s;
  };

  while (centroids.length < k) {
    const weights = points.map((pt) => {
      let minD = Infinity;
      for (const c of centroids) {
        const d = distSq(pt, c);
        if (d < minD) minD = d;
      }
      return Math.max(1e-8, minD);
    });
    const pickedIdx = rng.weightedSampleWithoutReplacement(
      Array.from({ length: n }, (_, i) => i),
      weights,
      1,
    )[0];
    centroids.push([...points[pickedIdx]]);
  }

  const assignments = new Array<number>(n).fill(0);

  for (let iter = 0; iter < maxIter; iter++) {
    let changed = false;
    for (let i = 0; i < n; i++) {
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < k; c++) {
        const d = distSq(points[i], centroids[c]);
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      if (assignments[i] !== bestC) {
        assignments[i] = bestC;
        changed = true;
      }
    }
    if (!changed) break;

    const counts = new Array<number>(k).fill(0);
    const sums = Array.from({ length: k }, () =>
      new Array<number>(dim).fill(0),
    );
    for (let i = 0; i < n; i++) {
      const c = assignments[i];
      counts[c]++;
      for (let d = 0; d < dim; d++) {
        sums[c][d] += points[i][d];
      }
    }
    for (let c = 0; c < k; c++) {
      if (counts[c] > 0) {
        for (let d = 0; d < dim; d++) {
          centroids[c][d] = sums[c][d] / counts[c];
        }
      }
    }
  }

  return assignments;
}
