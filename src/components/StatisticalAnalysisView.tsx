import React, { useMemo, useState } from 'react';
import { Dataset } from '../types/analytics';
import {
  computeCorrelationMatrix,
  computeDescriptiveStats,
  computeHistogram,
  extractNumericSeries,
  formatPreciseNumber,
  pearsonCorrelation,
} from '../utils/statistics';
import { CorrelationHeatmap, HistogramChart, ScatterRegressionChart } from './Charts';

interface StatisticalAnalysisViewProps {
  dataset: Dataset;
  targetColumn: string;
  onSelectTarget: (col: string) => void;
}

export const StatisticalAnalysisView: React.FC<StatisticalAnalysisViewProps> = ({
  dataset,
  targetColumn,
  onSelectTarget,
}) => {
  const numericColumns = useMemo(
    () => dataset.columns.filter((c) => c.type === 'numeric').map((c) => c.name),
    [dataset]
  );

  const allStats = useMemo(
    () => numericColumns.map((col) => computeDescriptiveStats(dataset.rows, col)),
    [dataset.rows, numericColumns]
  );

  const activeStats =
    allStats.find((s) => s.column === targetColumn) ?? allStats[0];

  const activeSeries = useMemo(
    () => (activeStats ? extractNumericSeries(dataset.rows, activeStats.column) : []),
    [dataset.rows, activeStats]
  );

  const histogramBins = useMemo(() => computeHistogram(activeSeries, 10), [activeSeries]);
  const correlation = useMemo(() => computeCorrelationMatrix(dataset), [dataset]);

  const [scatterPair, setScatterPair] = useState<[string, string]>(() => [
    numericColumns[1] ?? numericColumns[0] ?? '',
    targetColumn,
  ]);

  const effectiveX = numericColumns.includes(scatterPair[0])
    ? scatterPair[0]
    : numericColumns[1] ?? numericColumns[0] ?? '';
  const effectiveY = numericColumns.includes(scatterPair[1])
    ? scatterPair[1]
    : targetColumn;

  const { xVals, yVals, pairCorr } = useMemo(() => {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const r of dataset.rows) {
      const vx = r[effectiveX];
      const vy = r[effectiveY];
      if (typeof vx === 'number' && typeof vy === 'number') {
        xs.push(vx);
        ys.push(vy);
      }
    }
    return { xVals: xs, yVals: ys, pairCorr: pearsonCorrelation(xs, ys) };
  }, [dataset.rows, effectiveX, effectiveY]);

  if (!activeStats) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-8 text-center text-sm text-slate-500">
        No numeric columns available in this dataset.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900 dark:text-white">
            Statistical Analysis
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Central tendency (Mean, Median, Mode), dispersion, quartile distribution, and multivariate correlation.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Focus Variable
          </label>
          <select
            value={activeStats.column}
            onChange={(e) => onSelectTarget(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131916] px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7CF499]"
          >
            {numericColumns.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Mean (μ)', val: formatPreciseNumber(activeStats.mean) },
          { label: 'Median (Q2)', val: formatPreciseNumber(activeStats.median) },
          {
            label: 'Mode',
            val:
              activeStats.modes.length > 0
                ? activeStats.modes.map((m) => formatPreciseNumber(m)).join(', ')
                : 'Unique (no repeats)',
          },
          { label: 'Std. Deviation (s)', val: formatPreciseNumber(activeStats.stdDev) },
          { label: 'Variance (s²)', val: formatPreciseNumber(activeStats.variance) },
          { label: 'IQR (Q3 − Q1)', val: formatPreciseNumber(activeStats.iqr) },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-4"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{item.label}</div>
            <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white truncate">
              {item.val}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Frequency Distribution · {activeStats.column}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                Skewness {activeStats.skewness.toFixed(2)} · Excess Kurtosis{' '}
                {activeStats.kurtosis.toFixed(2)} · CV {activeStats.cv.toFixed(1)}%
              </p>
            </div>
          </div>

          <HistogramChart
            bins={histogramBins}
            mean={activeStats.mean}
            median={activeStats.median}
            columnName={activeStats.column}
          />

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/[0.06] grid grid-cols-5 gap-2 text-center font-mono tabular-nums">
            {[
              { label: 'Min', val: activeStats.min },
              { label: 'Q1 (25%)', val: activeStats.q1 },
              { label: 'Median', val: activeStats.median },
              { label: 'Q3 (75%)', val: activeStats.q3 },
              { label: 'Max', val: activeStats.max },
            ].map((q) => (
              <div key={q.label}>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-sans">
                  {q.label}
                </div>
                <div className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-white">
                  {formatPreciseNumber(q.val)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Bivariate Regression
                </h2>
                <p className="text-xs text-emerald-700 dark:text-[#7CF499] mt-0.5 font-mono tabular-nums">
                  Pearson r = {pairCorr.toFixed(3)} · R² = {(pairCorr * pairCorr).toFixed(3)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-4">
              <select
                value={effectiveX}
                onChange={(e) => setScatterPair([e.target.value, effectiveY])}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0E0C] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
              >
                {numericColumns.map((c) => (
                  <option key={c} value={c}>
                    X: {c}
                  </option>
                ))}
              </select>
              <select
                value={effectiveY}
                onChange={(e) => setScatterPair([effectiveX, e.target.value])}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0E0C] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
              >
                {numericColumns.map((c) => (
                  <option key={c} value={c}>
                    Y: {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <ScatterRegressionChart
            xValues={xVals}
            yValues={yVals}
            xName={effectiveX}
            yName={effectiveY}
          />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
          All Numeric Variables — Descriptive Summary
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/[0.07] text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Variable</th>
                <th className="py-2.5 px-3 font-medium text-right">N</th>
                <th className="py-2.5 px-3 font-medium text-right">Mean</th>
                <th className="py-2.5 px-3 font-medium text-right">Median</th>
                <th className="py-2.5 px-3 font-medium text-right">Mode</th>
                <th className="py-2.5 px-3 font-medium text-right">Std Dev</th>
                <th className="py-2.5 px-3 font-medium text-right">Min</th>
                <th className="py-2.5 px-3 font-medium text-right">Max</th>
                <th className="py-2.5 pl-3 font-medium text-right">Skewness</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] font-mono tabular-nums">
              {allStats.map((s) => (
                <tr
                  key={s.column}
                  onClick={() => onSelectTarget(s.column)}
                  className={`cursor-pointer transition-colors ${
                    s.column === activeStats.column
                      ? 'bg-emerald-500/10 dark:bg-[#7CF499]/[0.08]'
                      : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  <td className="py-2.5 pr-4 font-sans font-medium text-slate-900 dark:text-white">
                    {s.column}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-400">
                    {s.count}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-900 dark:text-slate-100">
                    {formatPreciseNumber(s.mean)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-900 dark:text-slate-100">
                    {formatPreciseNumber(s.median)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300">
                    {s.modes.length > 0 ? formatPreciseNumber(s.modes[0]) : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-300">
                    {formatPreciseNumber(s.stdDev)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-400">
                    {formatPreciseNumber(s.min)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-400">
                    {formatPreciseNumber(s.max)}
                  </td>
                  <td className="py-2.5 pl-3 text-right text-slate-600 dark:text-slate-400">
                    {s.skewness.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {correlation.columns.length > 1 && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Pearson Correlation Matrix
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any off-diagonal cell to inspect its scatter plot and regression fit above.
            </p>
          </div>
          <CorrelationHeatmap
            correlation={correlation}
            selectedPair={[effectiveX, effectiveY]}
            onSelectPair={(xCol, yCol) => setScatterPair([xCol, yCol])}
          />
        </div>
      )}
    </div>
  );
};
