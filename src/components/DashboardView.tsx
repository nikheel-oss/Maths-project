import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  BarChart2,
  CheckCircle2,
  ChevronRight,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  AnalyticalInsight,
  AnomalyDetectionResult,
  Dataset,
  DescriptiveStats,
  MLModelEvaluation,
  MLModelId,
  TrendAnalysisResult,
} from '../types/analytics';
import {
  computeDescriptiveStats,
  formatCompactNumber,
  formatPreciseNumber,
} from '../utils/statistics';
import {
  HatchedBarDatum,
  HatchedSectorBarChart,
  SegmentedDonutGauge,
  TimeSeriesForecastChart,
} from './Charts';

export type WorkspaceTab =
  | 'dashboard'
  | 'data'
  | 'statistics'
  | 'trends'
  | 'anomalies'
  | 'ml';

interface DashboardViewProps {
  dataset: Dataset;
  targetColumn: string;
  labels: string[];
  values: number[];
  stats: DescriptiveStats;
  trend: TrendAnalysisResult;
  anomalyResult: AnomalyDetectionResult;
  models: MLModelEvaluation[];
  activeModel: MLModelEvaluation | undefined;
  selectedModelId: MLModelId;
  onSelectModel: (id: MLModelId) => void;
  insights: AnalyticalInsight[];
  onNavigate: (tab: WorkspaceTab) => void;
}

type HorizonFilter = 'all' | '24' | '12';

export const DashboardView: React.FC<DashboardViewProps> = ({
  dataset,
  targetColumn,
  labels,
  values,
  stats,
  trend,
  anomalyResult,
  models,
  activeModel,
  selectedModelId,
  onSelectModel,
  insights,
  onNavigate,
}) => {
  const [windowFilter, setWindowFilter] = useState<HorizonFilter>('all');
  const [bottomTab, setBottomTab] = useState<'models' | 'outliers'>('models');

  const numericPredictors = useMemo(
    () =>
      dataset.columns
        .filter((c) => c.type === 'numeric' && c.name !== targetColumn)
        .map((c) => c.name),
    [dataset.columns, targetColumn]
  );

  const [selectedPredictor, setSelectedPredictor] = useState<string>(
    numericPredictors[0] ?? ''
  );

  useEffect(() => {
    if (!numericPredictors.includes(selectedPredictor)) {
      setSelectedPredictor(numericPredictors[0] ?? '');
    }
  }, [numericPredictors, selectedPredictor]);

  const predictorMeans = useMemo(() => {
    const map: Record<string, number> = {};
    numericPredictors.forEach((col) => {
      const s = computeDescriptiveStats(dataset.rows, col);
      map[col] = Number(s.mean.toFixed(2));
    });
    return map;
  }, [dataset.rows, numericPredictors]);

  const [predictorInputVal, setPredictorInputVal] = useState<number>(
    predictorMeans[selectedPredictor] ?? 0
  );

  useEffect(() => {
    if (selectedPredictor && predictorMeans[selectedPredictor] !== undefined) {
      setPredictorInputVal(predictorMeans[selectedPredictor]);
    }
  }, [selectedPredictor, predictorMeans]);

  // Filter chart slice for Today / 12M / All switcher
  const { slicedLabels, slicedValues, slicedFitted, sliceOffset } = useMemo(() => {
    const count =
      windowFilter === '12'
        ? Math.min(12, values.length)
        : windowFilter === '24'
        ? Math.min(24, values.length)
        : values.length;
    const offset = Math.max(0, values.length - count);
    return {
      slicedLabels: labels.slice(offset),
      slicedValues: values.slice(offset),
      slicedFitted: activeModel?.fittedSeries?.slice(offset),
      sliceOffset: offset,
    };
  }, [windowFilter, labels, values, activeModel?.fittedSeries]);

  const slicedAnomalies = useMemo(
    () =>
      anomalyResult.anomalies
        .filter((a) => a.rowIndex >= sliceOffset)
        .map((a) => ({ ...a, rowIndex: a.rowIndex - sliceOffset })),
    [anomalyResult.anomalies, sliceOffset]
  );

  const slicedTestStart =
    activeModel && activeModel.testStartIndex > sliceOffset
      ? activeModel.testStartIndex - sliceOffset
      : undefined;

  // Pick a feature-capable model for interactive What-If in the mint card
  const simModel = useMemo(() => {
    if (activeModel?.predictCustom) return activeModel;
    return models.find((m) => Boolean(m.predictCustom)) ?? activeModel;
  }, [activeModel, models]);

  const simulatedOutput = useMemo(() => {
    if (simModel?.predictCustom && selectedPredictor) {
      const inputMap = { ...predictorMeans, [selectedPredictor]: predictorInputVal };
      return simModel.predictCustom(inputMap);
    }
    return activeModel?.forecasts[0]?.predicted ?? stats.mean;
  }, [simModel, selectedPredictor, predictorMeans, predictorInputVal, activeModel, stats.mean]);

  const handleCycleModel = () => {
    if (models.length === 0) return;
    const idx = models.findIndex((m) => m.modelId === (activeModel?.modelId ?? selectedModelId));
    const next = models[(idx + 1) % models.length];
    if (next) onSelectModel(next.modelId);
  };

  // Build 9 hatched bars from recent observations
  const hatchedBars: HatchedBarDatum[] = useMemo(() => {
    const recentCount = Math.min(9, values.length);
    const start = Math.max(0, values.length - recentCount);
    return values.slice(start).map((val, idx) => {
      const lbl = labels[start + idx] ?? `#${start + idx + 1}`;
      const shortLbl = lbl.length >= 7 ? lbl.slice(2, 7) : lbl;
      const spread = Math.max(stats.stdDev * 0.25, Math.abs(val) * 0.14);
      return {
        label: shortLbl,
        baseValue: Math.max(0, val),
        midValue: spread * 0.55,
        capValue: spread * 0.85,
      };
    });
  }, [values, labels, stats.stdDev]);

  const latestVal = values[values.length - 1] ?? stats.mean;
  const nextForecast = activeModel?.forecasts[0];
  const r2Pct = Math.max(0, Math.min(100, (activeModel?.testR2 ?? 0) * 100));

  const donutSegments = useMemo(() => {
    const accuracyShare = Math.max(15, r2Pct * 0.55);
    const stabilityShare = Math.max(12, (100 - Math.min(80, trend.volatility)) * 0.22);
    const anomalyReserve = Math.max(8, (100 - anomalyResult.anomalyRate) * 0.12);
    const residualHeadroom = Math.max(8, 100 - accuracyShare - stabilityShare - anomalyReserve);
    return [
      { label: 'Model Fit', value: accuracyShare, color: '#6EF296' },
      { label: 'Headroom', value: residualHeadroom, color: '#334155', hatched: true },
      { label: 'Stability', value: stabilityShare, color: '#E2E8F0' },
      { label: 'Nominal', value: anomalyReserve, color: '#242D28' },
    ];
  }, [r2Pct, trend.volatility, anomalyResult.anomalyRate]);

  const toneBadgeClass = (tone: AnalyticalInsight['tone']) => {
    if (tone === 'positive')
      return 'text-emerald-700 dark:text-[#7CF499] bg-emerald-500/10 dark:bg-[#7CF499]/10';
    if (tone === 'warning')
      return 'text-amber-700 dark:text-[#D6E865] bg-amber-500/10 dark:bg-[#D6E865]/10';
    if (tone === 'alert')
      return 'text-red-700 dark:text-red-400 bg-red-500/10 dark:bg-red-500/15';
    return 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/[0.06]';
  };

  return (
    <div className="space-y-5">
      {/* Top Overview header + unboxed inline statistical ticker strip */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900 dark:text-white">
            Overview
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
          <div className="flex items-center gap-2 font-mono tabular-nums">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-[#D6E865] text-[10px] font-bold">
              μ
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatCompactNumber(stats.mean)}
            </span>
            <span className="text-slate-400 font-sans">Mean</span>
            <span
              className={`inline-flex items-center gap-0.5 ${
                trend.percentChange >= 0
                  ? 'text-emerald-600 dark:text-[#7CF499]'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {trend.percentChange >= 0 ? '↑' : '↓'} {Math.abs(trend.percentChange).toFixed(1)}%
            </span>
          </div>

          <div className="flex items-center gap-2 font-mono tabular-nums">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-[#7CF499] text-[10px] font-bold">
              R²
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {activeModel ? activeModel.testR2.toFixed(3) : '—'}
            </span>
            <span className="text-slate-400 font-sans">Best Fit</span>
          </div>

          <div className="flex items-center gap-2 font-mono tabular-nums">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-red-500/15 text-red-600 dark:text-red-400 text-[10px] font-bold">
              σ
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {anomalyResult.anomalies.length}
            </span>
            <span className="text-slate-400 font-sans">Outliers</span>
            <span className="text-slate-500 dark:text-slate-400">
              ({anomalyResult.anomalyRate.toFixed(1)}%)
            </span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('statistics')}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-[#7CF499] transition-colors whitespace-nowrap shrink-0"
          >
            All {dataset.columns.length} columns
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Row 1: 8-Col Spline Trajectory & 4-Col Signature Mint Scenario Forecaster */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-2">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {targetColumn} · Trajectory & Forecast
              </div>
              <div className="mt-1.5 flex items-center gap-3 flex-wrap">
                <span className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white font-mono tabular-nums">
                  {formatPreciseNumber(latestVal)}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-mono font-medium ${
                    trend.percentChange >= 0
                      ? 'bg-emerald-500/10 text-emerald-700 dark:bg-white/[0.06] dark:text-[#7CF499]'
                      : 'bg-red-500/10 text-red-700 dark:bg-white/[0.06] dark:text-red-400'
                  }`}
                >
                  {trend.percentChange >= 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {trend.percentChange >= 0 ? '+' : ''}
                  {trend.percentChange.toFixed(2)}%
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-white/[0.04] p-1 self-start">
              {(
                [
                  { id: '12', label: '12 Periods' },
                  { id: '24', label: '24 Periods' },
                  { id: 'all', label: 'All History' },
                ] as { id: HorizonFilter; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setWindowFilter(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    windowFilter === opt.id
                      ? 'bg-white dark:bg-[#1D2621] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <TimeSeriesForecastChart
            labels={slicedLabels}
            values={slicedValues}
            targetName={targetColumn}
            fitted={slicedFitted}
            testStartIndex={slicedTestStart}
            forecasts={activeModel?.forecasts}
            anomalies={slicedAnomalies}
            height={295}
          />
        </div>

        {/* Signature Mint Action Card: Quick Scenario Forecaster */}
        <div className="lg:col-span-4 rounded-2xl bg-gradient-to-br from-[#A5F9AE] via-[#7CF499] to-[#56DE82] text-[#0A0E0C] p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold tracking-tight text-[#0A0E0C]">
                Predict
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('trends')}
                title="Open Forecast Horizon Controls"
                className="p-1.5 rounded-lg hover:bg-black/10 transition-colors text-[#0A0E0C]"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {/* Top Input Box */}
            <div className="rounded-xl bg-white/35 backdrop-blur-xs p-4">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#0A0E0C]/70 mb-2">
                <span>Input Driver</span>
                <span className="font-mono tabular-nums">
                  {selectedPredictor
                    ? `Avg: ${formatCompactNumber(predictorMeans[selectedPredictor] ?? 0)}`
                    : `${values.length} obs`}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                {numericPredictors.length > 0 ? (
                  <select
                    value={selectedPredictor}
                    onChange={(e) => setSelectedPredictor(e.target.value)}
                    aria-label="Select predictor variable for simulation"
                    className="rounded-xl bg-[#0A0E0C] text-white px-3 py-1.5 text-xs font-semibold focus:outline-none max-w-[140px] truncate cursor-pointer"
                  >
                    {numericPredictors.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="rounded-xl bg-[#0A0E0C] text-white px-3 py-1.5 text-xs font-semibold">
                    Step +1
                  </span>
                )}

                <input
                  type="number"
                  step="any"
                  value={predictorInputVal}
                  onChange={(e) => setPredictorInputVal(Number(e.target.value) || 0)}
                  aria-label="Predictor input value"
                  className="w-28 bg-transparent text-right font-mono text-2xl font-bold text-[#0A0E0C] focus:outline-none border-b border-black/15 focus:border-[#0A0E0C] pb-0.5 tabular-nums"
                />
              </div>
            </div>

            {/* Center Dark Swap / Cycle Model Button */}
            <div className="relative flex justify-center -my-3 z-10">
              <button
                type="button"
                onClick={handleCycleModel}
                title="Cycle ML Prediction Model"
                className="h-9 w-9 rounded-full bg-[#0A0E0C] text-[#7CF499] flex items-center justify-center shadow-md hover:scale-105 transition-transform cursor-pointer"
              >
                <ArrowUpDown className="h-4 w-4" />
              </button>
            </div>

            {/* Bottom Predicted Output Box */}
            <div className="rounded-xl bg-white/35 backdrop-blur-xs p-4">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#0A0E0C]/70 mb-2">
                <span>Estimated Output</span>
                <span className="font-mono tabular-nums">
                  {nextForecast ? `Next: ${formatCompactNumber(nextForecast.predicted)}` : 'Live'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A0E0C] text-white px-3 py-1.5 text-xs font-semibold max-w-[140px] truncate">
                  {targetColumn}
                </span>
                <div className="text-right font-mono text-2xl font-bold text-[#0A0E0C] tabular-nums truncate">
                  {formatPreciseNumber(simulatedOutput)}
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs font-medium text-[#0A0E0C]/80">
              <span className="truncate pr-2">
                Engine: {simModel?.modelName ?? 'Linear Regression'}
              </span>
              <span className="font-mono font-semibold shrink-0 tabular-nums">
                ±{activeModel ? formatCompactNumber(activeModel.testRmse) : '0'} RMSE
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('ml')}
            className="mt-5 w-full rounded-xl bg-[#0A0E0C] py-3 text-sm font-semibold text-white hover:bg-[#17211B] transition-colors cursor-pointer"
          >
            Open ML Workbench
          </button>
        </div>
      </div>

      {/* Row 2: 7-Col Hatched Bar Chart & 5-Col Segmented Donut Gauge */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Periodic Volume & Upper Bounds
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Recent {hatchedBars.length} periods with variance headroom
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('trends')}
              title="Inspect Trend Decomposition"
              className="h-9 w-9 rounded-full border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-emerald-500 dark:hover:border-[#7CF499] transition-colors"
            >
              <BarChart2 className="h-4 w-4" />
            </button>
          </div>

          <HatchedSectorBarChart items={hatchedBars} height={195} />

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/[0.06] grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="h-2 w-2 rounded-full bg-lime-500 dark:bg-[#D6E865]" />
                Mean
              </div>
              <div className="mt-1 flex items-center gap-2 font-mono tabular-nums">
                <span className="text-base font-bold text-slate-900 dark:text-white">
                  {formatCompactNumber(stats.mean)}
                </span>
                <span className="rounded bg-emerald-500/15 dark:bg-[#7CF499]/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-[#7CF499]">
                  N={stats.count}
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-[#6EF296]" />
                Median
              </div>
              <div className="mt-1 flex items-center gap-2 font-mono tabular-nums">
                <span className="text-base font-bold text-slate-900 dark:text-white">
                  {formatCompactNumber(stats.median)}
                </span>
                <span className="rounded bg-slate-100 dark:bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                  Q2
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="h-2 w-2 rounded-full bg-slate-400" />
                Std Dev
              </div>
              <div className="mt-1 flex items-center gap-2 font-mono tabular-nums">
                <span className="text-base font-bold text-slate-900 dark:text-white">
                  {formatCompactNumber(stats.stdDev)}
                </span>
                <span className="rounded bg-amber-500/15 dark:bg-[#D6E865]/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-[#D6E865]">
                  {stats.cv.toFixed(0)}% CV
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="h-2 w-2 rounded-full bg-emerald-700 dark:bg-emerald-300" />
                Peak Max
              </div>
              <div className="mt-1 flex items-center gap-2 font-mono tabular-nums">
                <span className="text-base font-bold text-slate-900 dark:text-white">
                  {formatCompactNumber(stats.max)}
                </span>
                <span className="rounded bg-emerald-500/15 dark:bg-[#7CF499]/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-[#7CF499]">
                  +{trend.rSquared.toFixed(2)} R²
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Segmented Model Telemetry Gauge Card */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Active Model Fit
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-[#7CF499]">
              Validated
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6 my-auto">
            <SegmentedDonutGauge
              centerValue={`${r2Pct.toFixed(1)}%`}
              centerSubtitle="Test R² Score"
              segments={donutSegments}
              size={182}
            />

            <div className="flex-1 w-full space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-[#D6E865]" />
                  Algorithm
                </span>
                <span className="font-medium text-slate-900 dark:text-white truncate max-w-[140px]">
                  {activeModel?.modelName ?? '—'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-slate-400" />
                  Test RMSE
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                  {activeModel ? formatCompactNumber(activeModel.testRmse) : '—'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-slate-200 dark:bg-slate-200" />
                  Test MAPE
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                  {activeModel ? `${activeModel.testMape.toFixed(1)}%` : '—'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-sky-400" />
                  Next Horizon
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                  {nextForecast ? formatCompactNumber(nextForecast.predicted) : '—'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-[#7CF499]" />
                  Valid Rows
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                  {stats.count} / {dataset.rows.length}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Automated Insights & Switchable ML Benchmark / Outlier Watchlist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Intelligence Insights
            </h2>
            <span className="text-xs font-mono text-slate-400">{insights.length} findings</span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {insights.map((ins) => (
              <div key={ins.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ${toneBadgeClass(
                      ins.tone
                    )}`}
                  >
                    {ins.category}
                  </span>
                  <span className="text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {ins.metricLabel}: {ins.metricValue}
                  </span>
                </div>
                <h3 className="mt-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                  {ins.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {ins.detail}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-white/[0.04] p-1 self-start">
              <button
                type="button"
                onClick={() => setBottomTab('models')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  bottomTab === 'models'
                    ? 'bg-white dark:bg-[#1D2621] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                ML Benchmark ({models.length})
              </button>
              <button
                type="button"
                onClick={() => setBottomTab('outliers')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  bottomTab === 'outliers'
                    ? 'bg-white dark:bg-[#1D2621] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Outlier Watchlist ({anomalyResult.anomalies.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigate(bottomTab === 'models' ? 'ml' : 'anomalies')}
              className="text-xs font-medium text-emerald-700 dark:text-[#7CF499] hover:underline whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              {bottomTab === 'models' ? 'Full ML Workbench →' : 'Tune Threshold →'}
            </button>
          </div>

          {bottomTab === 'models' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/[0.07] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-4 font-medium">Model</th>
                    <th className="py-2.5 px-3 font-medium">Family</th>
                    <th className="py-2.5 px-3 font-medium text-right">Test R²</th>
                    <th className="py-2.5 px-3 font-medium text-right">RMSE</th>
                    <th className="py-2.5 pl-3 font-medium text-right">MAPE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {models.map((m, i) => {
                    const isSelected = activeModel?.modelId === m.modelId;
                    return (
                      <tr
                        key={m.modelId}
                        onClick={() => onSelectModel(m.modelId)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-emerald-500/10 dark:bg-[#7CF499]/[0.08]'
                            : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">
                          {m.modelName}
                          {i === 0 && (
                            <span className="ml-2 text-[10px] font-mono text-emerald-700 dark:text-[#7CF499]">
                              TOP
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">
                          {m.family}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                          {m.testR2.toFixed(3)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {formatCompactNumber(m.testRmse)}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {m.testMape.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : anomalyResult.anomalies.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              No anomalies exceeded the current 2.0σ Z-Score threshold.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/[0.07] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-3 font-medium">Period</th>
                    <th className="py-2.5 px-3 font-medium text-right">Observed</th>
                    <th className="py-2.5 px-3 font-medium text-right">Expected</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Z-Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {anomalyResult.anomalies.slice(0, 6).map((a) => (
                    <tr
                      key={a.rowIndex}
                      className="hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                    >
                      <td className="py-2.5 pr-3 font-mono text-slate-900 dark:text-slate-100">
                        {a.label}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-red-600 dark:text-red-400">
                        {formatPreciseNumber(a.value)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {formatPreciseNumber(a.expectedValue)}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {a.score.toFixed(2)}σ
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
