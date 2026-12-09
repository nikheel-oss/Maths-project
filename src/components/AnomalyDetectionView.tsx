import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { AnomalyMethod, Dataset } from '../types/analytics';
import { formatPreciseNumber } from '../utils/statistics';
import { detectAnomalies } from '../utils/timeSeriesAndAnomalies';
import { TimeSeriesForecastChart } from './Charts';

interface AnomalyDetectionViewProps {
  dataset: Dataset;
  targetColumn: string;
  labels: string[];
  values: number[];
  method: AnomalyMethod;
  onChangeMethod: (m: AnomalyMethod) => void;
  threshold: number;
  onChangeThreshold: (t: number) => void;
}

export const AnomalyDetectionView: React.FC<AnomalyDetectionViewProps> = ({
  dataset,
  targetColumn,
  labels,
  values,
  method,
  onChangeMethod,
  threshold,
  onChangeThreshold,
}) => {
  const result = useMemo(
    () => detectAnomalies(values, labels, method, threshold),
    [values, labels, method, threshold]
  );

  const methodDetails: Record<
    AnomalyMethod,
    { label: string; min: number; max: number; step: number; unit: string; desc: string }
  > = {
    zscore: {
      label: 'Standard Z-Score',
      min: 1.2,
      max: 3.5,
      step: 0.1,
      unit: 'σ',
      desc: 'Flags points whose trend-adjusted residual exceeds k standard deviations from the mean.',
    },
    mad: {
      label: 'Modified Z-Score (MAD)',
      min: 1.5,
      max: 4.0,
      step: 0.1,
      unit: 'MAD',
      desc: 'Median Absolute Deviation estimator — resistant to extreme spikes skewing the baseline.',
    },
    iqr: {
      label: 'Interquartile Fence (IQR)',
      min: 1.0,
      max: 3.0,
      step: 0.1,
      unit: '× IQR',
      desc: 'Tukey fence outside [Q1 − k·IQR, Q3 + k·IQR] for non-parametric outlier isolation.',
    },
  };

  const activeMeta = methodDetails[method];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900 dark:text-white">
          Anomaly Detection
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Identify unexpected spikes, drops, and structural outliers in {targetColumn} using statistical estimators.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-6">
          <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            Detection Algorithm
          </div>
          <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.04]">
            {(['zscore', 'mad', 'iqr'] as AnomalyMethod[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  onChangeMethod(m);
                  if (m === 'iqr') onChangeThreshold(1.5);
                  else if (m === 'mad') onChangeThreshold(2.5);
                  else onChangeThreshold(2.0);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  method === m
                    ? 'bg-white dark:bg-[#7CF499] text-slate-900 dark:text-[#0A0E0C] shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {methodDetails[m].label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{activeMeta.desc}</p>
        </div>

        <div className="lg:col-span-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            <span>Sensitivity Threshold</span>
            <span className="font-mono tabular-nums text-emerald-700 dark:text-[#7CF499]">
              {threshold.toFixed(1)} {activeMeta.unit}
            </span>
          </div>
          <input
            type="range"
            min={activeMeta.min}
            max={activeMeta.max}
            step={activeMeta.step}
            value={Math.min(activeMeta.max, Math.max(activeMeta.min, threshold))}
            onChange={(e) => onChangeThreshold(Number(e.target.value))}
            className="w-full accent-emerald-600 dark:accent-[#7CF499] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-400 font-mono mt-1">
            <span>Strict ({activeMeta.min})</span>
            <span>Balanced</span>
            <span>Conservative ({activeMeta.max})</span>
          </div>
        </div>

        <div className="lg:col-span-2 lg:text-right">
          <div className="text-xs text-slate-500 dark:text-slate-400">Flagged Points</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {result.anomalies.length}{' '}
            <span className="text-xs font-normal text-slate-500">
              ({result.anomalyRate.toFixed(1)}%)
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Outlier Distribution Along Series · {targetColumn}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Red markers indicate observations breaching {threshold.toFixed(1)} {activeMeta.unit}
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500 inline-block" />
              Flagged Anomaly
            </span>
          </div>
        </div>

        <TimeSeriesForecastChart
          labels={labels}
          values={values}
          targetName={targetColumn}
          anomalies={result.anomalies}
          height={310}
        />
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Anomaly Inspection Log
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            Residual fences [{formatPreciseNumber(result.lowerBound)},{' '}
            {formatPreciseNumber(result.upperBound)}]
          </span>
        </div>

        {result.anomalies.length === 0 ? (
          <div className="py-10 flex flex-col items-center justify-center text-center">
            <CheckCircle2 className="h-7 w-7 text-emerald-600 dark:text-[#7CF499] mb-2" />
            <div className="text-sm font-medium text-slate-900 dark:text-white">
              No statistical anomalies detected
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md">
              Every observation in {dataset.name} falls within the {threshold.toFixed(1)}{' '}
              {activeMeta.unit} boundary. Lower the sensitivity threshold above to inspect milder fluctuations.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/[0.07] text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Row / Period</th>
                  <th className="py-2.5 px-3 font-medium">Type</th>
                  <th className="py-2.5 px-3 font-medium text-right">Observed</th>
                  <th className="py-2.5 px-3 font-medium text-right">Expected Baseline</th>
                  <th className="py-2.5 px-3 font-medium text-right">Deviation</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] font-mono tabular-nums">
                {result.anomalies.map((a) => (
                  <tr key={a.rowIndex} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03]">
                    <td className="py-2.5 pr-4 text-slate-900 dark:text-white">
                      {a.label}{' '}
                      <span className="text-slate-400">(#{a.rowIndex + 1})</span>
                    </td>
                    <td className="py-2.5 px-3 font-sans">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          a.severity === 'high'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-amber-600 dark:text-[#D6E865]'
                        }`}
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {a.severity === 'high' ? 'High' : 'Moderate'} {a.direction}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-900 dark:text-white">
                      {formatPreciseNumber(a.value)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-400">
                      {formatPreciseNumber(a.expectedValue)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right ${
                        a.deviation >= 0
                          ? 'text-emerald-600 dark:text-[#7CF499]'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {a.deviation >= 0 ? '+' : ''}
                      {formatPreciseNumber(a.deviation)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-semibold text-slate-900 dark:text-slate-100">
                      {a.score.toFixed(2)} {activeMeta.unit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
