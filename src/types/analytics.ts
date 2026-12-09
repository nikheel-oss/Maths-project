export type ColumnType = 'numeric' | 'date' | 'categorical';

export interface ColumnSchema {
  name: string;
  type: ColumnType;
  missingCount: number;
  uniqueCount: number;
}

export type DataRow = Record<string, string | number | null>;

export interface Dataset {
  id: string;
  name: string;
  description: string;
  source: 'sample' | 'uploaded' | 'pasted';
  createdAt: string;
  columns: ColumnSchema[];
  rows: DataRow[];
  defaultTargetColumn?: string;
  defaultDateColumn?: string;
}

export interface DescriptiveStats {
  column: string;
  count: number;
  missing: number;
  mean: number;
  median: number;
  modes: number[];
  modeFrequency: number;
  stdDev: number;
  variance: number;
  min: number;
  max: number;
  range: number;
  q1: number;
  q3: number;
  iqr: number;
  skewness: number;
  kurtosis: number;
  cv: number;
  sum: number;
}

export interface HistogramBin {
  start: number;
  end: number;
  count: number;
  label: string;
}

export interface CorrelationMatrix {
  columns: string[];
  matrix: number[][];
}

export interface TrendAnalysisResult {
  slope: number;
  intercept: number;
  direction: 'upward' | 'downward' | 'flat';
  rSquared: number;
  totalChange: number;
  percentChange: number;
  volatility: number;
  sma: (number | null)[];
  ema: number[];
  seasonalPeriod: number;
  trendComponent: number[];
  seasonalComponent: number[];
  residualComponent: number[];
  inflectionIndices: number[];
}

export type AnomalyMethod = 'zscore' | 'mad' | 'iqr';

export interface AnomalyPoint {
  rowIndex: number;
  label: string;
  value: number;
  expectedValue: number;
  deviation: number;
  score: number;
  severity: 'moderate' | 'high';
  direction: 'spike' | 'drop';
}

export interface AnomalyDetectionResult {
  method: AnomalyMethod;
  threshold: number;
  anomalies: AnomalyPoint[];
  lowerBound: number;
  upperBound: number;
  anomalyRate: number;
}

export type MLModelId =
  | 'linear'
  | 'polynomial2'
  | 'polynomial3'
  | 'ridge'
  | 'holt'
  | 'knn';

export interface ForecastPoint {
  step: number;
  label: string;
  predicted: number;
  lower95: number;
  upper95: number;
}

export interface FeatureWeight {
  feature: string;
  weight: number;
  normalizedImportance: number;
}

export interface MLModelEvaluation {
  modelId: MLModelId;
  modelName: string;
  family: string;
  trainR2: number;
  testR2: number;
  trainRmse: number;
  testRmse: number;
  testMae: number;
  testMape: number;
  actualSeries: number[];
  fittedSeries: number[];
  testStartIndex: number;
  residuals: number[];
  featureWeights: FeatureWeight[];
  forecasts: ForecastPoint[];
  equationSummary: string;
  predictCustom?: (featureValues: Record<string, number>) => number;
}

export interface AnalyticalInsight {
  id: string;
  category: 'trend' | 'correlation' | 'anomaly' | 'prediction' | 'distribution';
  title: string;
  detail: string;
  metricLabel: string;
  metricValue: string;
  tone: 'positive' | 'warning' | 'alert' | 'neutral';
}
