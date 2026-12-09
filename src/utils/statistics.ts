import {
  CorrelationMatrix,
  DataRow,
  Dataset,
  DescriptiveStats,
  HistogramBin,
} from '../types/analytics';

export function extractNumericSeries(rows: DataRow[], column: string): number[] {
  const result: number[] = [];
  for (const row of rows) {
    const val = row[column];
    if (typeof val === 'number' && Number.isFinite(val)) {
      result.push(val);
    }
  }
  return result;
}

export function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * p;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function computeDescriptiveStats(rows: DataRow[], column: string): DescriptiveStats {
  const values = extractNumericSeries(rows, column);
  const count = values.length;
  const missing = rows.length - count;

  if (count === 0) {
    return {
      column,
      count: 0,
      missing,
      mean: 0,
      median: 0,
      modes: [],
      modeFrequency: 0,
      stdDev: 0,
      variance: 0,
      min: 0,
      max: 0,
      range: 0,
      q1: 0,
      q3: 0,
      iqr: 0,
      skewness: 0,
      kurtosis: 0,
      cv: 0,
      sum: 0,
    };
  }

  const sorted = [...values].sort((a, b) => a - b);
  const sum = values.reduce((acc, v) => acc + v, 0);
  const mean = sum / count;

  const mid = Math.floor(count / 2);
  const median = count % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;

  const freq = new Map<number, number>();
  let maxFreq = 0;
  for (const v of values) {
    const key = Math.round(v * 10000) / 10000;
    const f = (freq.get(key) ?? 0) + 1;
    freq.set(key, f);
    if (f > maxFreq) maxFreq = f;
  }

  let modes: number[] = [];
  if (maxFreq > 1) {
    modes = Array.from(freq.entries())
      .filter(([, f]) => f === maxFreq)
      .map(([val]) => val)
      .sort((a, b) => a - b)
      .slice(0, 3);
  }

  const sqDiffs = values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0);
  const variance = count > 1 ? sqDiffs / (count - 1) : 0;
  const stdDev = Math.sqrt(variance);

  const min = sorted[0];
  const max = sorted[count - 1];
  const range = max - min;
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;

  let skewness = 0;
  let kurtosis = 0;
  if (stdDev > 0 && count > 2) {
    const popStd = Math.sqrt(sqDiffs / count);
    const m3 = values.reduce((acc, v) => acc + Math.pow((v - mean) / popStd, 3), 0) / count;
    const m4 = values.reduce((acc, v) => acc + Math.pow((v - mean) / popStd, 4), 0) / count;
    skewness = m3;
    kurtosis = m4 - 3;
  }

  const cv = mean !== 0 ? (stdDev / Math.abs(mean)) * 100 : 0;

  return {
    column,
    count,
    missing,
    mean,
    median,
    modes,
    modeFrequency: maxFreq,
    stdDev,
    variance,
    min,
    max,
    range,
    q1,
    q3,
    iqr,
    skewness,
    kurtosis,
    cv,
    sum,
  };
}

export function computeHistogram(values: number[], binCount = 10): HistogramBin[] {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) {
    return [
      {
        start: min,
        end: max,
        count: values.length,
        label: formatCompactNumber(min),
      },
    ];
  }

  const effectiveBins = Math.min(binCount, Math.max(4, Math.ceil(Math.sqrt(values.length))));
  const step = (max - min) / effectiveBins;
  const bins: HistogramBin[] = Array.from({ length: effectiveBins }, (_, i) => {
    const start = min + i * step;
    const end = i === effectiveBins - 1 ? max : min + (i + 1) * step;
    return {
      start,
      end,
      count: 0,
      label: `${formatCompactNumber(start)}–${formatCompactNumber(end)}`,
    };
  });

  for (const v of values) {
    let idx = Math.floor((v - min) / step);
    if (idx >= effectiveBins) idx = effectiveBins - 1;
    if (idx < 0) idx = 0;
    bins[idx].count++;
  }

  return bins;
}

export function pearsonCorrelation(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 2) return 0;

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += x[i];
    sumY += y[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }

  const den = Math.sqrt(denX * denY);
  return den === 0 ? 0 : num / den;
}

export function computeCorrelationMatrix(dataset: Dataset): CorrelationMatrix {
  const numericCols = dataset.columns.filter((c) => c.type === 'numeric').map((c) => c.name);
  const n = numericCols.length;
  const matrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));

  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      if (i === j) {
        matrix[i][j] = 1;
      } else {
        const pairsX: number[] = [];
        const pairsY: number[] = [];
        for (const row of dataset.rows) {
          const vx = row[numericCols[i]];
          const vy = row[numericCols[j]];
          if (typeof vx === 'number' && Number.isFinite(vx) && typeof vy === 'number' && Number.isFinite(vy)) {
            pairsX.push(vx);
            pairsY.push(vy);
          }
        }
        const corr = pearsonCorrelation(pairsX, pairsY);
        matrix[i][j] = corr;
        matrix[j][i] = corr;
      }
    }
  }

  return { columns: numericCols, matrix };
}

export function formatCompactNumber(n: number): string {
  if (!Number.isFinite(n)) return '—';
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${(n / 1_000).toFixed(1)}k`;
  if (abs >= 100) return n.toFixed(1);
  if (abs >= 1) return n.toFixed(2);
  if (abs === 0) return '0';
  return n.toFixed(3);
}

export function formatPreciseNumber(n: number, decimals = 2): string {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString(undefined, {
    minimumFractionDigits: Math.abs(n) < 10 && n % 1 !== 0 ? decimals : 0,
    maximumFractionDigits: Math.abs(n) < 1 ? 4 : decimals,
  });
}
