import React from 'react';
import { Download } from 'lucide-react';
import { MLModelEvaluation, MLModelId, TrendAnalysisResult } from '../types/analytics';
import { formatCompactNumber, formatPreciseNumber } from '../utils/statistics';
import { SparklineChart, TimeSeriesForecastChart } from './Charts';

interface TrendForecastViewProps {
  targetColumn: string;
  labels: string[];
  values: number[];
  trend: TrendAnalysisResult;
  smaWindow: number;
  onChangeSmaWindow: (w: number) => void;
  forecastHorizon: number;
  onChangeHorizon: (h: number) => void;
  models: MLModelEvaluation[];
  selectedModelId: MLModelId;
  onSelectModel: (id: MLModelId) => void;
}

export const TrendForecastView: React.FC<TrendForecastViewProps> = ({
  targetColumn,
  labels,
  values,
  trend,
  smaWindow,
  onChangeSmaWindow,
  forecastHorizon,
  onChangeHorizon,
  models,
  selectedModelId,
  onSelectModel,
}) => {
  const activeModel = models.find((m) => m.modelId === selectedModelId) ?? models[0];
  const forecasts = activeModel?.forecasts ?? [];

  const handleExportForecasts = () => {
    if (forecasts.length === 0) return;
    const header = `Period,Predicted_${targetColumn},Lower_95_CI,Upper_95_CI\n`;
    const body = forecasts
      .map(
        (f) =>
          `${f.label},${f.predicted.toFixed(4)},${f.lower95.toFixed(4)},${f.upper95.toFixed(4)}`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forecast_${targetColumn.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900 dark:text-white">
            Trend Analysis & Predictive Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Moving average smoothing, additive seasonal decomposition, and multi-horizon forecasting for {targetColumn}.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportForecasts}
          disabled={forecasts.length === 0}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 dark:bg-[#7CF499] px-4 py-2 text-xs font-semibold text-white dark:text-[#0A0E0C] hover:bg-emerald-700 dark:hover:bg-[#6AE488] disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors"
        >
          <Download className="h-3.5 w-3.5" />
          Export Forecast CSV
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-5 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div>
          <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            <span>Forecast Model</span>
            <span className="font-mono text-emerald-700 dark:text-[#7CF499]">
              {activeModel ? `R² ${activeModel.testR2.toFixed(3)}` : ''}
            </span>
          </div>
          <select
            value={activeModel?.modelId ?? selectedModelId}
            onChange={(e) => onSelectModel(e.target.value as MLModelId)}
            className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0E0C] px-3 py-2 text-xs text-slate-900 dark:text-white"
          >
            {models.map((m) => (
              <option key={m.modelId} value={m.modelId}>
                {m.modelName} (Test R² {m.testR2.toFixed(3)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            <span>Forecast Horizon</span>
            <span className="font-mono tabular-nums text-emerald-700 dark:text-[#7CF499]">
              {forecastHorizon} steps ahead
            </span>
          </div>
          <input
            type="range"
            min={2}
            max={18}
            value={forecastHorizon}
            onChange={(e) => onChangeHorizon(Number(e.target.value))}
            className="w-full accent-emerald-600 dark:accent-[#7CF499] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-400 font-mono mt-1">
            <span>2</span>
            <span>10</span>
            <span>18</span>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            <span>Moving Average Window (SMA/EMA)</span>
            <span className="font-mono tabular-nums text-slate-900 dark:text-white">
              {smaWindow} periods
            </span>
          </div>
          <input
            type="range"
            min={2}
            max={Math.max(3, Math.min(12, Math.floor(values.length / 2)))}
            value={smaWindow}
            onChange={(e) => onChangeSmaWindow(Number(e.target.value))}
            className="w-full accent-emerald-600 dark:accent-[#7CF499] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-400 font-mono mt-1">
            <span>2</span>
            <span>6</span>
            <span>{Math.max(3, Math.min(12, Math.floor(values.length / 2)))}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Net Growth</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {trend.percentChange >= 0 ? '+' : ''}
            {trend.percentChange.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs font-mono text-emerald-700 dark:text-[#7CF499]">
            {trend.totalChange >= 0 ? '+' : ''}
            {formatPreciseNumber(trend.totalChange)} total
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Linear Slope</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {trend.slope >= 0 ? '+' : ''}
            {formatCompactNumber(trend.slope)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Per period · R² {trend.rSquared.toFixed(3)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Step Volatility</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {trend.volatility.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {trend.inflectionIndices.length} slope inflections
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Detected Cycle</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {trend.seasonalPeriod > 1 ? `${trend.seasonalPeriod} steps` : 'Non-seasonal'}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Autocorrelation lag test
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Smoothed Trend & Future Projections
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Actual series overlaid with {smaWindow}-period SMA, EMA, and {forecastHorizon}-step forecast
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-emerald-600 dark:bg-[#6EF296] inline-block" />
              Actual
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-amber-500 dark:bg-[#D6E865] inline-block" />
              SMA ({smaWindow})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-teal-600 dark:bg-teal-300 inline-block" />
              EMA ({smaWindow})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-lime-600 dark:bg-[#D6E865] inline-block" />
              Forecast (95% CI)
            </span>
          </div>
        </div>

        <TimeSeriesForecastChart
          labels={labels}
          values={values}
          targetName={targetColumn}
          sma={trend.sma}
          ema={trend.ema}
          forecasts={forecasts}
          height={325}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Additive Decomposition
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Series separated into secular Trend, Seasonal cycle, and Irregular Residual
            </p>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Trend Component
              </span>
              <span className="font-mono text-slate-500">
                {formatCompactNumber(trend.trendComponent[0])} →{' '}
                {formatCompactNumber(trend.trendComponent[trend.trendComponent.length - 1])}
              </span>
            </div>
            <SparklineChart
              values={trend.trendComponent}
              colorClass="stroke-emerald-600 dark:stroke-[#7CF499]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Seasonal Component
              </span>
              <span className="font-mono text-slate-500">
                {trend.seasonalPeriod > 1
                  ? `Period ${trend.seasonalPeriod}`
                  : 'Flat (no strong cycle)'}
              </span>
            </div>
            <SparklineChart
              values={trend.seasonalComponent}
              colorClass="stroke-lime-600 dark:stroke-[#D6E865]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Residual Component
              </span>
              <span className="font-mono text-slate-500">Unexplained noise</span>
            </div>
            <SparklineChart
              values={trend.residualComponent}
              colorClass="stroke-teal-500 dark:stroke-teal-300"
            />
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Future Value Projections ({forecasts.length} Steps)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Generated by {activeModel?.modelName}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[340px]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-white dark:bg-[#131916] border-b border-slate-200 dark:border-white/[0.07] text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 pr-3 font-medium">Step</th>
                  <th className="py-2.5 px-3 font-medium">Future Period</th>
                  <th className="py-2.5 px-3 font-medium text-right">Predicted</th>
                  <th className="py-2.5 px-3 font-medium text-right">Lower 95%</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Upper 95%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] font-mono tabular-nums">
                {forecasts.map((f) => (
                  <tr key={f.step} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03]">
                    <td className="py-2.5 pr-3 text-slate-500">+{f.step}</td>
                    <td className="py-2.5 px-3 text-slate-900 dark:text-slate-100">{f.label}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-emerald-700 dark:text-[#7CF499]">
                      {formatPreciseNumber(f.predicted)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-400">
                      {formatPreciseNumber(f.lower95)}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-slate-600 dark:text-slate-400">
                      {formatPreciseNumber(f.upper95)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
