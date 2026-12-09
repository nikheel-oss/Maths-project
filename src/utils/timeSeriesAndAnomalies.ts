import {
  AnomalyDetectionResult,
  AnomalyMethod,
  AnomalyPoint,
  TrendAnalysisResult,
} from '../types/analytics';
import { quantile } from './statistics';

export function computeSimpleMovingAverage(values: number[], windowSize: number): (number | null)[] {
  const w = Math.max(2, Math.min(windowSize, values.length));
  return values.map((_, idx) => {
    if (idx < w - 1) return null;
    let sum = 0;
    for (let k = idx - w + 1; k <= idx; k++) {
      sum += values[k];
    }
    return sum / w;
  });
}

export function computeExponentialMovingAverage(values: number[], windowSize: number): number[] {
  if (values.length === 0) return [];
  const alpha = 2 / (Math.max(2, windowSize) + 1);
  const ema: number[] = [values[0]];
  for (let i = 1; i < values.length; i++) {
    ema.push(alpha * values[i] + (1 - alpha) * ema[i - 1]);
  }
  return ema;
}

export function simpleLinearTrend(values: number[]): {
  slope: number;
  intercept: number;
  rSquared: number;
} {
  const n = values.length;
  if (n < 2) return { slope: 0, intercept: values[0] ?? 0, rSquared: 0 };

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - meanX) * (values[i] - meanY);
    den += (i - meanX) * (i - meanX);
  }
  const slope = den === 0 ? 0 : num / den;
  const intercept = meanY - slope * meanX;

  let ssTot = 0;
  let ssRes = 0;
  for (let i = 0; i < n; i++) {
    const pred = intercept + slope * i;
    ssTot += Math.pow(values[i] - meanY, 2);
    ssRes += Math.pow(values[i] - pred, 2);
  }
  const rSquared = ssTot === 0 ? 0 : Math.max(0, 1 - ssRes / ssTot);

  return { slope, intercept, rSquared };
}

function detectSeasonalPeriod(values: number[]): number {
  const n = values.length;
  if (n < 10) return 1;
  const { slope, intercept } = simpleLinearTrend(values);
  const detrended = values.map((v, i) => v - (intercept + slope * i));
  const mean = detrended.reduce((a, b) => a + b, 0) / n;
  const denom = detrended.reduce((a, v) => a + Math.pow(v - mean, 2), 0);
  if (denom === 0) return 1;

  let bestLag = 1;
  let bestCorr = 0.25;
  const maxLag = Math.min(24, Math.floor(n / 2));

  for (let lag = 3; lag <= maxLag; lag++) {
    let num = 0;
    for (let i = 0; i < n - lag; i++) {
      num += (detrended[i] - mean) * (detrended[i + lag] - mean);
    }
    const corr = num / denom;
    if (corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
    }
  }
  return bestLag;
}

export function analyzeTrend(values: number[], windowSize = 4): TrendAnalysisResult {
  const n = values.length;
  const { slope, intercept, rSquared } = simpleLinearTrend(values);
  const sma = computeSimpleMovingAverage(values, windowSize);
  const ema = computeExponentialMovingAverage(values, windowSize);

  const first = values[0] ?? 0;
  const last = values[n - 1] ?? 0;
  const totalChange = last - first;
  const percentChange = first !== 0 ? (totalChange / Math.abs(first)) * 100 : 0;

  const meanAbs = values.reduce((a, b) => a + Math.abs(b), 0) / Math.max(1, n);
  const relativeSlope = meanAbs > 0 ? Math.abs(slope) / meanAbs : 0;
  let direction: 'upward' | 'downward' | 'flat' = 'flat';
  if (relativeSlope > 0.002) {
    direction = slope > 0 ? 'upward' : 'downward';
  }

  let diffSq = 0;
  const diffs: number[] = [];
  for (let i = 1; i < n; i++) {
    diffs.push(values[i] - values[i - 1]);
  }
  const meanDiff = diffs.reduce((a, b) => a + b, 0) / Math.max(1, diffs.length);
  for (const d of diffs) diffSq += Math.pow(d - meanDiff, 2);
  const diffStd = diffs.length > 1 ? Math.sqrt(diffSq / (diffs.length - 1)) : 0;
  const volatility = meanAbs > 0 ? (diffStd / meanAbs) * 100 : 0;

  const period = detectSeasonalPeriod(values);
  const trendWindow = period > 1 ? period : Math.max(3, Math.min(7, Math.floor(n / 4)));
  const half = Math.floor(trendWindow / 2);
  const trendComponent = values.map((_, i) => {
    const start = Math.max(0, i - half);
    const end = Math.min(n - 1, i + half);
    let s = 0;
    for (let k = start; k <= end; k++) s += values[k];
    return s / (end - start + 1);
  });

  const seasonalComponent = Array(n).fill(0);
  if (period > 1) {
    const buckets: number[][] = Array.from({ length: period }, () => []);
    for (let i = 0; i < n; i++) {
      buckets[i % period].push(values[i] - trendComponent[i]);
    }
    const avgBucket = buckets.map((b) =>
      b.length > 0 ? b.reduce((a, c) => a + c, 0) / b.length : 0
    );
    const seasonalMean = avgBucket.reduce((a, b) => a + b, 0) / period;
    const centeredSeasonal = avgBucket.map((v) => v - seasonalMean);
    for (let i = 0; i < n; i++) {
      seasonalComponent[i] = centeredSeasonal[i % period];
    }
  }

  const residualComponent = values.map(
    (v, i) => v - trendComponent[i] - seasonalComponent[i]
  );

  const inflectionIndices: number[] = [];
  for (let i = 2; i < n - 1; i++) {
    const prevDelta = ema[i] - ema[i - 1];
    const nextDelta = ema[i + 1] - ema[i];
    if ((prevDelta > 0 && nextDelta < 0) || (prevDelta < 0 && nextDelta > 0)) {
      inflectionIndices.push(i);
    }
  }

  return {
    slope,
    intercept,
    direction,
    rSquared,
    totalChange,
    percentChange,
    volatility,
    sma,
    ema,
    seasonalPeriod: period,
    trendComponent,
    seasonalComponent,
    residualComponent,
    inflectionIndices,
  };
}

export function detectAnomalies(
  values: number[],
  labels: string[],
  method: AnomalyMethod,
  threshold: number
): AnomalyDetectionResult {
  const n = values.length;
  if (n < 3) {
    return {
      method,
      threshold,
      anomalies: [],
      lowerBound: 0,
      upperBound: 0,
      anomalyRate: 0,
    };
  }

  const { slope, intercept, rSquared } = simpleLinearTrend(values);
  const useTrendBaseline = rSquared > 0.35;
  const expectedSeries = values.map((_, i) =>
    useTrendBaseline ? intercept + slope * i : values.reduce((a, b) => a + b, 0) / n
  );
  const workingSeries = values.map((v, i) => v - expectedSeries[i]);

  const anomalies: AnomalyPoint[] = [];
  let lowerBound = 0;
  let upperBound = 0;

  if (method === 'zscore') {
    const mean = workingSeries.reduce((a, b) => a + b, 0) / n;
    const variance =
      workingSeries.reduce((a, v) => a + Math.pow(v - mean, 2), 0) / Math.max(1, n - 1);
    const std = Math.sqrt(variance);
    lowerBound = mean - threshold * std;
    upperBound = mean + threshold * std;

    workingSeries.forEach((res, idx) => {
      const score = std > 0 ? Math.abs(res - mean) / std : 0;
      if (score >= threshold) {
        anomalies.push({
          rowIndex: idx,
          label: labels[idx] ?? `Row ${idx + 1}`,
          value: values[idx],
          expectedValue: expectedSeries[idx] + mean,
          deviation: values[idx] - (expectedSeries[idx] + mean),
          score,
          severity: score >= threshold * 1.35 ? 'high' : 'moderate',
          direction: res >= mean ? 'spike' : 'drop',
        });
      }
    });
  } else if (method === 'mad') {
    const sorted = [...workingSeries].sort((a, b) => a - b);
    const median = quantile(sorted, 0.5);
    const absDevs = workingSeries.map((v) => Math.abs(v - median)).sort((a, b) => a - b);
    const mad = quantile(absDevs, 0.5);
    const scale = mad === 0 ? 1e-6 : mad / 0.6745;
    lowerBound = median - threshold * scale;
    upperBound = median + threshold * scale;

    workingSeries.forEach((res, idx) => {
      const score = Math.abs(res - median) / scale;
      if (score >= threshold) {
        anomalies.push({
          rowIndex: idx,
          label: labels[idx] ?? `Row ${idx + 1}`,
          value: values[idx],
          expectedValue: expectedSeries[idx] + median,
          deviation: values[idx] - (expectedSeries[idx] + median),
          score,
          severity: score >= threshold * 1.4 ? 'high' : 'moderate',
          direction: res >= median ? 'spike' : 'drop',
        });
      }
    });
  } else {
    const sorted = [...workingSeries].sort((a, b) => a - b);
    const q1 = quantile(sorted, 0.25);
    const q3 = quantile(sorted, 0.75);
    const iqr = Math.max(1e-6, q3 - q1);
    const median = quantile(sorted, 0.5);
    lowerBound = q1 - threshold * iqr;
    upperBound = q3 + threshold * iqr;

    workingSeries.forEach((res, idx) => {
      if (res < lowerBound || res > upperBound) {
        const dist = res > upperBound ? (res - q3) / iqr : (q1 - res) / iqr;
        anomalies.push({
          rowIndex: idx,
          label: labels[idx] ?? `Row ${idx + 1}`,
          value: values[idx],
          expectedValue: expectedSeries[idx] + median,
          deviation: values[idx] - (expectedSeries[idx] + median),
          score: dist,
          severity: dist >= threshold * 1.5 ? 'high' : 'moderate',
          direction: res > upperBound ? 'spike' : 'drop',
        });
      }
    });
  }

  return {
    method,
    threshold,
    anomalies: anomalies.sort((a, b) => b.score - a.score),
    lowerBound,
    upperBound,
    anomalyRate: (anomalies.length / n) * 100,
  };
}
