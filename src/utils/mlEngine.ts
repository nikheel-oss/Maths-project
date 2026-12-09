import {
  AnalyticalInsight,
  Dataset,
  FeatureWeight,
  ForecastPoint,
  MLModelEvaluation,
  MLModelId,
} from '../types/analytics';
import {
  computeCorrelationMatrix,
  computeDescriptiveStats,
  extractNumericSeries,
  formatCompactNumber,
  formatPreciseNumber,
} from './statistics';
import { analyzeTrend, detectAnomalies } from './timeSeriesAndAnomalies';

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = A.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivotRow][col])) {
        pivotRow = r;
      }
    }
    [M[col], M[pivotRow]] = [M[pivotRow], M[col]];

    const pivot = M[col][col];
    if (Math.abs(pivot) < 1e-10) {
      M[col][col] = 1e-6;
    }

    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / M[col][col];
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = M[i][n];
    for (let j = i + 1; j < n; j++) {
      sum -= M[i][j] * x[j];
    }
    x[i] = sum / M[i][i];
  }
  return x;
}

function fitRidgeLinear(X: number[][], y: number[], lambda = 1e-4): number[] {
  const n = X.length;
  const p = X[0]?.length ?? 0;
  const Xb = X.map((row) => [1, ...row]);
  const cols = p + 1;

  const XtX: number[][] = Array.from({ length: cols }, () => Array(cols).fill(0));
  const XtY: number[] = Array(cols).fill(0);

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < cols; j++) {
      XtY[j] += Xb[i][j] * y[i];
      for (let k = 0; k < cols; k++) {
        XtX[j][k] += Xb[i][j] * Xb[i][k];
      }
    }
  }

  for (let j = 1; j < cols; j++) {
    XtX[j][j] += lambda;
  }

  return solveLinearSystem(XtX, XtY);
}

function predictFromWeights(weights: number[], x: number[]): number {
  let y = weights[0] ?? 0;
  for (let i = 0; i < x.length; i++) {
    y += (weights[i + 1] ?? 0) * x[i];
  }
  return y;
}

function computeMetrics(actual: number[], predicted: number[]) {
  const n = actual.length;
  if (n === 0) return { r2: 0, rmse: 0, mae: 0, mape: 0 };

  const mean = actual.reduce((a, b) => a + b, 0) / n;
  let ssTot = 0;
  let ssRes = 0;
  let absErr = 0;
  let apeSum = 0;
  let apeCount = 0;

  for (let i = 0; i < n; i++) {
    const err = actual[i] - predicted[i];
    ssTot += Math.pow(actual[i] - mean, 2);
    ssRes += err * err;
    absErr += Math.abs(err);
    if (Math.abs(actual[i]) > 1e-6) {
      apeSum += Math.abs(err / actual[i]);
      apeCount++;
    }
  }

  const r2 = ssTot === 0 ? 0 : Math.max(-1, Math.min(1, 1 - ssRes / ssTot));
  const rmse = Math.sqrt(ssRes / n);
  const mae = absErr / n;
  const mape = apeCount > 0 ? (apeSum / apeCount) * 100 : 0;

  return { r2, rmse, mae, mape };
}

function generateFutureLabels(existingLabels: string[], horizon: number): string[] {
  const last = existingLabels[existingLabels.length - 1] ?? '';
  const ymMatch = /^(\d{4})-(\d{2})$/.exec(last);
  if (ymMatch) {
    let year = Number(ymMatch[1]);
    let month = Number(ymMatch[2]);
    return Array.from({ length: horizon }, () => {
      month++;
      if (month > 12) {
        month = 1;
        year++;
      }
      return `${year}-${String(month).padStart(2, '0')}`;
    });
  }
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(last);
  if (ymdMatch) {
    const base = new Date(Date.UTC(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3])));
    return Array.from({ length: horizon }, (_, i) => {
      const d = new Date(base.getTime() + (i + 1) * 86_400_000);
      return d.toISOString().slice(0, 10);
    });
  }
  return Array.from({ length: horizon }, (_, i) => `T+${i + 1}`);
}

function projectFeatureSeries(series: number[], stepsAhead: number): number[] {
  const n = series.length;
  const recentWindow = Math.min(n, 8);
  const slice = series.slice(n - recentWindow);
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < recentWindow; i++) {
    sumX += i;
    sumY += slice[i];
  }
  const mx = sumX / recentWindow;
  const my = sumY / recentWindow;
  let num = 0;
  let den = 0;
  for (let i = 0; i < recentWindow; i++) {
    num += (i - mx) * (slice[i] - my);
    den += (i - mx) * (i - mx);
  }
  const slope = den === 0 ? 0 : num / den;
  const lastVal = series[n - 1] ?? 0;
  return Array.from({ length: stepsAhead }, (_, s) => lastVal + slope * (s + 1));
}

export function evaluateMLModels(
  dataset: Dataset,
  targetColumn: string,
  featureColumns: string[],
  trainRatio = 0.8,
  forecastHorizon = 6
): MLModelEvaluation[] {
  const rows = dataset.rows;
  const dateCol = dataset.defaultDateColumn ?? dataset.columns[0]?.name;
  const validIndices: number[] = [];

  for (let i = 0; i < rows.length; i++) {
    const yVal = rows[i][targetColumn];
    if (typeof yVal === 'number' && Number.isFinite(yVal)) {
      validIndices.push(i);
    }
  }

  const n = validIndices.length;
  if (n < 6) return [];

  const y = validIndices.map((idx) => Number(rows[idx][targetColumn]));
  const labels = validIndices.map((idx, pos) =>
    dateCol && rows[idx][dateCol] != null ? String(rows[idx][dateCol]) : `Obs ${pos + 1}`
  );
  const futureLabels = generateFutureLabels(labels, forecastHorizon);

  const activeFeatures = featureColumns.filter((f) => f !== targetColumn);
  const featureMeans: Record<string, number> = {};
  const featureStds: Record<string, number> = {};
  const rawFeatureVectors: number[][] = validIndices.map((idx) =>
    activeFeatures.map((col) => {
      const v = rows[idx][col];
      return typeof v === 'number' && Number.isFinite(v) ? v : 0;
    })
  );

  activeFeatures.forEach((col, j) => {
    const vals = rawFeatureVectors.map((r) => r[j]);
    const mean = vals.reduce((a, b) => a + b, 0) / n;
    const variance = vals.reduce((a, v) => a + Math.pow(v - mean, 2), 0) / Math.max(1, n - 1);
    featureMeans[col] = mean;
    featureStds[col] = Math.sqrt(variance) || 1;
  });

  const stdFeatures = rawFeatureVectors.map((r) =>
    r.map((v, j) => (v - featureMeans[activeFeatures[j]]) / featureStds[activeFeatures[j]])
  );

  const splitIdx = Math.max(4, Math.min(n - 2, Math.floor(n * trainRatio)));
  const yTrain = y.slice(0, splitIdx);
  const yTest = y.slice(splitIdx);

  const evaluations: MLModelEvaluation[] = [];

  const projectedFeaturesByCol = activeFeatures.map((_, j) =>
    projectFeatureSeries(
      rawFeatureVectors.map((r) => r[j]),
      forecastHorizon
    )
  );

  const buildForecasts = (futureVals: number[], baseRmse: number): ForecastPoint[] => {
    const sigma = Math.max(baseRmse, (Math.max(...y) - Math.min(...y)) * 0.02);
    return futureVals.map((pred, stepIdx) => {
      const margin = 1.96 * sigma * Math.sqrt(1 + stepIdx * 0.16);
      return {
        step: stepIdx + 1,
        label: futureLabels[stepIdx],
        predicted: pred,
        lower95: pred - margin,
        upper95: pred + margin,
      };
    });
  };

  {
    const useTimeOnly = activeFeatures.length === 0;
    const XAll = useTimeOnly
      ? y.map((_, i) => [i / n])
      : stdFeatures.map((row, i) => [...row, i / n]);
    const featureNames = useTimeOnly ? ['Time_Index'] : [...activeFeatures, 'Time_Trend'];

    const weights = fitRidgeLinear(XAll.slice(0, splitIdx), yTrain, 1e-6);
    const fitted = XAll.map((row) => predictFromWeights(weights, row));
    const trainMetrics = computeMetrics(yTrain, fitted.slice(0, splitIdx));
    const testMetrics = computeMetrics(yTest, fitted.slice(splitIdx));

    const fullWeights = fitRidgeLinear(XAll, y, 1e-6);
    const futureVals = Array.from({ length: forecastHorizon }, (_, s) => {
      const tNorm = (n + s) / n;
      if (useTimeOnly) return predictFromWeights(fullWeights, [tNorm]);
      const fVec = activeFeatures.map(
        (col, j) => (projectedFeaturesByCol[j][s] - featureMeans[col]) / featureStds[col]
      );
      return predictFromWeights(fullWeights, [...fVec, tNorm]);
    });

    const absWeights = featureNames.map((_, j) => Math.abs(fullWeights[j + 1] ?? 0));
    const sumAbs = absWeights.reduce((a, b) => a + b, 0) || 1;
    const featureWeights: FeatureWeight[] = featureNames
      .map((f, j) => ({
        feature: f,
        weight: fullWeights[j + 1] ?? 0,
        normalizedImportance: (absWeights[j] / sumAbs) * 100,
      }))
      .sort((a, b) => b.normalizedImportance - a.normalizedImportance);

    evaluations.push({
      modelId: 'linear',
      modelName: activeFeatures.length > 0 ? 'Multiple Linear Regression' : 'Ordinary Least Squares',
      family: 'Linear Parametric',
      trainR2: trainMetrics.r2,
      testR2: testMetrics.r2,
      trainRmse: trainMetrics.rmse,
      testRmse: testMetrics.rmse,
      testMae: testMetrics.mae,
      testMape: testMetrics.mape,
      actualSeries: y,
      fittedSeries: fitted,
      testStartIndex: splitIdx,
      residuals: y.map((v, i) => v - fitted[i]),
      featureWeights,
      forecasts: buildForecasts(futureVals, testMetrics.rmse),
      equationSummary: `y = ${formatCompactNumber(fullWeights[0])} + ${featureNames
        .slice(0, 2)
        .map((f, j) => `${formatCompactNumber(fullWeights[j + 1])}*z(${f})`)
        .join(' + ')}`,
      predictCustom: (vals) => {
        if (useTimeOnly) return predictFromWeights(fullWeights, [1]);
        const fVec = activeFeatures.map(
          (col) => ((vals[col] ?? featureMeans[col]) - featureMeans[col]) / featureStds[col]
        );
        return predictFromWeights(fullWeights, [...fVec, 1]);
      },
    });
  }

  if (activeFeatures.length > 0) {
    const XAll = stdFeatures.map((row, i) => [...row, i / n]);
    const featureNames = [...activeFeatures, 'Time_Trend'];
    const weights = fitRidgeLinear(XAll.slice(0, splitIdx), yTrain, 2.5);
    const fitted = XAll.map((row) => predictFromWeights(weights, row));
    const trainMetrics = computeMetrics(yTrain, fitted.slice(0, splitIdx));
    const testMetrics = computeMetrics(yTest, fitted.slice(splitIdx));

    const fullWeights = fitRidgeLinear(XAll, y, 2.5);
    const futureVals = Array.from({ length: forecastHorizon }, (_, s) => {
      const tNorm = (n + s) / n;
      const fVec = activeFeatures.map(
        (col, j) => (projectedFeaturesByCol[j][s] - featureMeans[col]) / featureStds[col]
      );
      return predictFromWeights(fullWeights, [...fVec, tNorm]);
    });

    const absWeights = featureNames.map((_, j) => Math.abs(fullWeights[j + 1] ?? 0));
    const sumAbs = absWeights.reduce((a, b) => a + b, 0) || 1;
    const featureWeights: FeatureWeight[] = featureNames
      .map((f, j) => ({
        feature: f,
        weight: fullWeights[j + 1] ?? 0,
        normalizedImportance: (absWeights[j] / sumAbs) * 100,
      }))
      .sort((a, b) => b.normalizedImportance - a.normalizedImportance);

    evaluations.push({
      modelId: 'ridge',
      modelName: 'Ridge Regression (L2)',
      family: 'Regularized Linear',
      trainR2: trainMetrics.r2,
      testR2: testMetrics.r2,
      trainRmse: trainMetrics.rmse,
      testRmse: testMetrics.rmse,
      testMae: testMetrics.mae,
      testMape: testMetrics.mape,
      actualSeries: y,
      fittedSeries: fitted,
      testStartIndex: splitIdx,
      residuals: y.map((v, i) => v - fitted[i]),
      featureWeights,
      forecasts: buildForecasts(futureVals, testMetrics.rmse),
      equationSummary: `L2 penalty λ = 2.50 across ${featureNames.length} standardized predictors`,
      predictCustom: (vals) => {
        const fVec = activeFeatures.map(
          (col) => ((vals[col] ?? featureMeans[col]) - featureMeans[col]) / featureStds[col]
        );
        return predictFromWeights(fullWeights, [...fVec, 1]);
      },
    });
  }

  {
    const topFeatureIdx = 0;
    const hasFeat = activeFeatures.length > 0;
    const makePolyFeatures = (idxNorm: number, featVal?: number) =>
      hasFeat && featVal !== undefined
        ? [idxNorm, idxNorm * idxNorm, featVal, featVal * featVal]
        : [idxNorm, idxNorm * idxNorm];

    const XAll = y.map((_, i) =>
      makePolyFeatures((i - n / 2) / n, hasFeat ? stdFeatures[i][topFeatureIdx] : undefined)
    );
    const polyNames = hasFeat
      ? ['t', 't²', activeFeatures[topFeatureIdx], `${activeFeatures[topFeatureIdx]}²`]
      : ['t', 't²'];

    const weights = fitRidgeLinear(XAll.slice(0, splitIdx), yTrain, 0.05);
    const fitted = XAll.map((row) => predictFromWeights(weights, row));
    const trainMetrics = computeMetrics(yTrain, fitted.slice(0, splitIdx));
    const testMetrics = computeMetrics(yTest, fitted.slice(splitIdx));

    const fullWeights = fitRidgeLinear(XAll, y, 0.05);
    const futureVals = Array.from({ length: forecastHorizon }, (_, s) => {
      const tNorm = (n + s - n / 2) / n;
      const featStd = hasFeat
        ? (projectedFeaturesByCol[topFeatureIdx][s] - featureMeans[activeFeatures[topFeatureIdx]]) /
          featureStds[activeFeatures[topFeatureIdx]]
        : undefined;
      return predictFromWeights(fullWeights, makePolyFeatures(tNorm, featStd));
    });

    const absWeights = polyNames.map((_, j) => Math.abs(fullWeights[j + 1] ?? 0));
    const sumAbs = absWeights.reduce((a, b) => a + b, 0) || 1;

    evaluations.push({
      modelId: 'polynomial2',
      modelName: 'Polynomial Regression (Deg 2)',
      family: 'Non-Linear Curve',
      trainR2: trainMetrics.r2,
      testR2: testMetrics.r2,
      trainRmse: trainMetrics.rmse,
      testRmse: testMetrics.rmse,
      testMae: testMetrics.mae,
      testMape: testMetrics.mape,
      actualSeries: y,
      fittedSeries: fitted,
      testStartIndex: splitIdx,
      residuals: y.map((v, i) => v - fitted[i]),
      featureWeights: polyNames.map((f, j) => ({
        feature: f,
        weight: fullWeights[j + 1] ?? 0,
        normalizedImportance: (absWeights[j] / sumAbs) * 100,
      })),
      forecasts: buildForecasts(futureVals, testMetrics.rmse),
      equationSummary: `Quadratic basis expansion (${polyNames.join(', ')})`,
      predictCustom: (vals) => {
        const fVal = hasFeat
          ? ((vals[activeFeatures[topFeatureIdx]] ?? featureMeans[activeFeatures[topFeatureIdx]]) -
              featureMeans[activeFeatures[topFeatureIdx]]) /
            featureStds[activeFeatures[topFeatureIdx]]
          : undefined;
        return predictFromWeights(fullWeights, makePolyFeatures(0.5, fVal));
      },
    });
  }

  {
    const makeCubic = (tNorm: number) => [tNorm, tNorm * tNorm, tNorm * tNorm * tNorm];
    const XAll = y.map((_, i) => makeCubic((i - n / 2) / (n / 2)));
    const names = ['t', 't²', 't³'];

    const weights = fitRidgeLinear(XAll.slice(0, splitIdx), yTrain, 0.15);
    const fitted = XAll.map((row) => predictFromWeights(weights, row));
    const trainMetrics = computeMetrics(yTrain, fitted.slice(0, splitIdx));
    const testMetrics = computeMetrics(yTest, fitted.slice(splitIdx));

    const fullWeights = fitRidgeLinear(XAll, y, 0.15);
    const futureVals = Array.from({ length: forecastHorizon }, (_, s) => {
      const tNorm = (n + s - n / 2) / (n / 2);
      return predictFromWeights(fullWeights, makeCubic(tNorm));
    });

    const absWeights = names.map((_, j) => Math.abs(fullWeights[j + 1] ?? 0));
    const sumAbs = absWeights.reduce((a, b) => a + b, 0) || 1;

    evaluations.push({
      modelId: 'polynomial3',
      modelName: 'Cubic Polynomial (Deg 3)',
      family: 'Non-Linear Curve',
      trainR2: trainMetrics.r2,
      testR2: testMetrics.r2,
      trainRmse: trainMetrics.rmse,
      testRmse: testMetrics.rmse,
      testMae: testMetrics.mae,
      testMape: testMetrics.mape,
      actualSeries: y,
      fittedSeries: fitted,
      testStartIndex: splitIdx,
      residuals: y.map((v, i) => v - fitted[i]),
      featureWeights: names.map((f, j) => ({
        feature: f,
        weight: fullWeights[j + 1] ?? 0,
        normalizedImportance: (absWeights[j] / sumAbs) * 100,
      })),
      forecasts: buildForecasts(futureVals, testMetrics.rmse),
      equationSummary: `Cubic temporal polynomial (${names.join(', ')})`,
    });
  }

  {
    const alpha = 0.45;
    const beta = 0.25;
    let level = yTrain[0];
    let trend = yTrain.length > 1 ? yTrain[1] - yTrain[0] : 0;
    const fittedTrain: number[] = [level];

    for (let i = 1; i < splitIdx; i++) {
      const prevLevel = level;
      level = alpha * yTrain[i] + (1 - alpha) * (level + trend);
      trend = beta * (level - prevLevel) + (1 - beta) * trend;
      fittedTrain.push(level);
    }

    const fittedTest: number[] = yTest.map((_, k) => level + (k + 1) * trend);
    const fitted = [...fittedTrain, ...fittedTest];
    const trainMetrics = computeMetrics(yTrain, fittedTrain);
    const testMetrics = computeMetrics(yTest, fittedTest);

    let fullLevel = y[0];
    let fullTrend = y.length > 1 ? y[1] - y[0] : 0;
    for (let i = 1; i < n; i++) {
      const prev = fullLevel;
      fullLevel = alpha * y[i] + (1 - alpha) * (fullLevel + fullTrend);
      fullTrend = beta * (fullLevel - prev) + (1 - beta) * fullTrend;
    }
    const futureVals = Array.from({ length: forecastHorizon }, (_, s) => fullLevel + (s + 1) * fullTrend);

    evaluations.push({
      modelId: 'holt',
      modelName: "Holt's Exponential Smoothing",
      family: 'State-Space Time Series',
      trainR2: trainMetrics.r2,
      testR2: testMetrics.r2,
      trainRmse: trainMetrics.rmse,
      testRmse: testMetrics.rmse,
      testMae: testMetrics.mae,
      testMape: testMetrics.mape,
      actualSeries: y,
      fittedSeries: fitted,
      testStartIndex: splitIdx,
      residuals: y.map((v, i) => v - fitted[i]),
      featureWeights: [
        { feature: 'Level Smoothing (α)', weight: alpha, normalizedImportance: (alpha / (alpha + beta)) * 100 },
        { feature: 'Trend Smoothing (β)', weight: beta, normalizedImportance: (beta / (alpha + beta)) * 100 },
      ],
      forecasts: buildForecasts(futureVals, testMetrics.rmse),
      equationSummary: `α = ${alpha.toFixed(2)}, β = ${beta.toFixed(2)} · Current slope ${formatCompactNumber(fullTrend)}/step`,
    });
  }

  if (activeFeatures.length > 0) {
    const k = Math.max(2, Math.min(5, Math.floor(splitIdx / 4)));
    const XTrain = stdFeatures.slice(0, splitIdx);

    const knnPredict = (query: number[], poolX: number[][], poolY: number[]) => {
      const dists = poolX.map((row, idx) => {
        let d2 = 0;
        for (let j = 0; j < query.length; j++) {
          d2 += Math.pow(query[j] - row[j], 2);
        }
        return { dist: Math.sqrt(d2), y: poolY[idx] };
      });
      dists.sort((a, b) => a.dist - b.dist);
      const topK = dists.slice(0, k);
      let wSum = 0;
      let valSum = 0;
      for (const item of topK) {
        const w = 1 / (item.dist + 1e-4);
        wSum += w;
        valSum += w * item.y;
      }
      return valSum / wSum;
    };

    const fitted = stdFeatures.map((row) => knnPredict(row, XTrain, yTrain));
    const trainMetrics = computeMetrics(yTrain, fitted.slice(0, splitIdx));
    const testMetrics = computeMetrics(yTest, fitted.slice(splitIdx));

    const futureVals = Array.from({ length: forecastHorizon }, (_, s) => {
      const fVec = activeFeatures.map(
        (col, j) => (projectedFeaturesByCol[j][s] - featureMeans[col]) / featureStds[col]
      );
      return knnPredict(fVec, stdFeatures, y);
    });

    evaluations.push({
      modelId: 'knn',
      modelName: `K-Nearest Neighbors (k=${k})`,
      family: 'Non-Parametric Instance',
      trainR2: trainMetrics.r2,
      testR2: testMetrics.r2,
      trainRmse: trainMetrics.rmse,
      testRmse: testMetrics.rmse,
      testMae: testMetrics.mae,
      testMape: testMetrics.mape,
      actualSeries: y,
      fittedSeries: fitted,
      testStartIndex: splitIdx,
      residuals: y.map((v, i) => v - fitted[i]),
      featureWeights: activeFeatures.map((f) => ({
        feature: f,
        weight: 1 / activeFeatures.length,
        normalizedImportance: 100 / activeFeatures.length,
      })),
      forecasts: buildForecasts(futureVals, testMetrics.rmse),
      equationSummary: `Inverse-distance weighted k=${k} neighbors in standardized feature space`,
      predictCustom: (vals) => {
        const fVec = activeFeatures.map(
          (col) => ((vals[col] ?? featureMeans[col]) - featureMeans[col]) / featureStds[col]
        );
        return knnPredict(fVec, stdFeatures, y);
      },
    });
  }

  return evaluations.sort((a, b) => b.testR2 - a.testR2);
}

export function generateAnalyticalInsights(
  dataset: Dataset,
  targetColumn: string,
  models: MLModelEvaluation[],
  bestModelId?: MLModelId
): AnalyticalInsight[] {
  const values = extractNumericSeries(dataset.rows, targetColumn);
  const dateCol = dataset.defaultDateColumn ?? dataset.columns[0]?.name;
  const labels = dataset.rows.map((r, i) =>
    dateCol && r[dateCol] != null ? String(r[dateCol]) : `Obs ${i + 1}`
  );

  const stats = computeDescriptiveStats(dataset.rows, targetColumn);
  const trend = analyzeTrend(values);
  const anomalies = detectAnomalies(values, labels, 'zscore', 2.0);
  const corrMatrix = computeCorrelationMatrix(dataset);

  const insights: AnalyticalInsight[] = [];

  insights.push({
    id: 'insight-trend',
    category: 'trend',
    title:
      trend.direction === 'upward'
        ? `Sustained Upward Trajectory in ${targetColumn}`
        : trend.direction === 'downward'
        ? `Downward Drift Detected in ${targetColumn}`
        : `Stationary Range-Bound Behavior in ${targetColumn}`,
    detail: `Across ${stats.count} records, ${targetColumn} changed by ${trend.percentChange >= 0 ? '+' : ''}${trend.percentChange.toFixed(1)}% (${formatPreciseNumber(trend.totalChange)}) with a linear trend R² of ${trend.rSquared.toFixed(2)}${trend.seasonalPeriod > 1 ? ` and recurring ${trend.seasonalPeriod}-step cyclicality` : ''}.`,
    metricLabel: 'Slope / Period',
    metricValue: `${trend.slope >= 0 ? '+' : ''}${formatCompactNumber(trend.slope)}`,
    tone: trend.direction === 'upward' ? 'positive' : trend.direction === 'downward' ? 'warning' : 'neutral',
  });

  const targetIdx = corrMatrix.columns.indexOf(targetColumn);
  if (targetIdx >= 0 && corrMatrix.columns.length > 1) {
    let bestCol = '';
    let bestCorr = 0;
    corrMatrix.columns.forEach((col, j) => {
      if (j !== targetIdx && Math.abs(corrMatrix.matrix[targetIdx][j]) > Math.abs(bestCorr)) {
        bestCorr = corrMatrix.matrix[targetIdx][j];
        bestCol = col;
      }
    });
    if (bestCol) {
      insights.push({
        id: 'insight-corr',
        category: 'correlation',
        title: `Primary Statistical Driver: ${bestCol}`,
        detail: `${bestCol} exhibits the strongest Pearson correlation with ${targetColumn} (r = ${bestCorr.toFixed(3)}), indicating a ${Math.abs(bestCorr) > 0.7 ? 'strong' : Math.abs(bestCorr) > 0.4 ? 'moderate' : 'weak'} ${bestCorr >= 0 ? 'direct' : 'inverse'} linear relationship.`,
        metricLabel: 'Pearson r',
        metricValue: bestCorr.toFixed(3),
        tone: Math.abs(bestCorr) > 0.7 ? 'positive' : 'neutral',
      });
    }
  }

  if (anomalies.anomalies.length > 0) {
    const top = anomalies.anomalies[0];
    insights.push({
      id: 'insight-anomaly',
      category: 'anomaly',
      title: `${anomalies.anomalies.length} Statistical ${anomalies.anomalies.length === 1 ? 'Outlier' : 'Outliers'} Flagged`,
      detail: `Most extreme deviation occurred at ${top.label} (${formatPreciseNumber(top.value)} vs expected ${formatPreciseNumber(top.expectedValue)}, z = ${top.score.toFixed(2)}σ).`,
      metricLabel: 'Outlier Rate',
      metricValue: `${anomalies.anomalyRate.toFixed(1)}%`,
      tone: 'alert',
    });
  } else {
    insights.push({
      id: 'insight-anomaly',
      category: 'anomaly',
      title: `No Severe Outliers Under 2.0σ Z-Score`,
      detail: `All ${stats.count} observations remain within expected trend-adjusted variance bounds, suggesting consistent process stability.`,
      metricLabel: 'Outlier Rate',
      metricValue: '0.0%',
      tone: 'positive',
    });
  }

  const chosen = models.find((m) => m.modelId === bestModelId) ?? models[0];
  if (chosen && chosen.forecasts.length > 0) {
    const finalForecast = chosen.forecasts[chosen.forecasts.length - 1];
    const lastActual = values[values.length - 1] ?? 0;
    const projDelta = lastActual !== 0 ? ((finalForecast.predicted - lastActual) / Math.abs(lastActual)) * 100 : 0;
    insights.push({
      id: 'insight-prediction',
      category: 'prediction',
      title: `${chosen.modelName} Projects ${projDelta >= 0 ? 'Growth' : 'Contraction'}`,
      detail: `Best out-of-sample model (Test R² = ${chosen.testR2.toFixed(3)}, RMSE = ${formatCompactNumber(chosen.testRmse)}) forecasts ${formatPreciseNumber(finalForecast.predicted)} by ${finalForecast.label}.`,
      metricLabel: `${chosen.forecasts.length}-Step Target`,
      metricValue: formatCompactNumber(finalForecast.predicted),
      tone: projDelta >= 0 ? 'positive' : 'warning',
    });
  }

  return insights;
}
