import React, { useEffect, useMemo, useState } from 'react';
import { Dataset, MLModelEvaluation, MLModelId } from '../types/analytics';
import { computeDescriptiveStats, formatCompactNumber, formatPreciseNumber } from '../utils/statistics';
import { ResidualsChart, TimeSeriesForecastChart } from './Charts';

interface MachineLearningViewProps {
  dataset: Dataset;
  targetColumn: string;
  onSelectTarget: (col: string) => void;
  featureColumns: string[];
  onToggleFeature: (col: string) => void;
  trainRatio: number;
  onChangeTrainRatio: (r: number) => void;
  models: MLModelEvaluation[];
  selectedModelId: MLModelId;
  onSelectModel: (id: MLModelId) => void;
  labels: string[];
}

export const MachineLearningView: React.FC<MachineLearningViewProps> = ({
  dataset,
  targetColumn,
  onSelectTarget,
  featureColumns,
  onToggleFeature,
  trainRatio,
  onChangeTrainRatio,
  models,
  selectedModelId,
  onSelectModel,
  labels,
}) => {
  const numericCols = useMemo(
    () => dataset.columns.filter((c) => c.type === 'numeric').map((c) => c.name),
    [dataset]
  );

  const activeModel = models.find((m) => m.modelId === selectedModelId) ?? models[0];

  const defaultFeatureInputs = useMemo(() => {
    const map: Record<string, number> = {};
    featureColumns.forEach((col) => {
      const s = computeDescriptiveStats(dataset.rows, col);
      map[col] = Number(s.mean.toFixed(2));
    });
    return map;
  }, [dataset.rows, featureColumns]);

  const [simInputs, setSimInputs] = useState<Record<string, number>>(defaultFeatureInputs);

  useEffect(() => {
    setSimInputs(defaultFeatureInputs);
  }, [defaultFeatureInputs]);

  const simulatedPrediction = useMemo(() => {
    if (!activeModel?.predictCustom) return null;
    return activeModel.predictCustom(simInputs);
  }, [activeModel, simInputs]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900 dark:text-white">
          Machine Learning Prediction Models
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Train, benchmark, and inspect parametric, regularized, polynomial, state-space, and instance-based models.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-3">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            Target Variable (Y)
          </label>
          <select
            value={targetColumn}
            onChange={(e) => onSelectTarget(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0E0C] px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
          >
            {numericCols.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-6">
          <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            Predictor Features (X)
          </div>
          <div className="flex flex-wrap gap-2">
            {numericCols
              .filter((c) => c !== targetColumn)
              .map((col) => {
                const active = featureColumns.includes(col);
                return (
                  <button
                    key={col}
                    type="button"
                    onClick={() => onToggleFeature(col)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-emerald-600 bg-emerald-500/10 text-emerald-700 dark:bg-[#7CF499]/15 dark:text-[#7CF499] dark:border-[#7CF499]/60'
                        : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    {col}
                  </button>
                );
              })}
            {numericCols.length <= 1 && (
              <span className="text-xs text-slate-500">
                Single-variable time-indexed modeling active
              </span>
            )}
          </div>
        </div>

        <div className="lg:col-span-3">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            <span>Train / Test Split</span>
            <span className="font-mono tabular-nums text-emerald-700 dark:text-[#7CF499]">
              {Math.round(trainRatio * 100)}% / {Math.round((1 - trainRatio) * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.6}
            max={0.9}
            step={0.05}
            value={trainRatio}
            onChange={(e) => onChangeTrainRatio(Number(e.target.value))}
            className="w-full accent-emerald-600 dark:accent-[#7CF499] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-400 font-mono mt-1">
            <span>60%</span>
            <span>75%</span>
            <span>90%</span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Trained Model Benchmark ({models.length} Algorithms)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select any row to inspect fit curve, residual errors, feature weights, and forecast output.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/[0.07] text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Model</th>
                <th className="py-2.5 px-3 font-medium">Family</th>
                <th className="py-2.5 px-3 font-medium text-right">Train R²</th>
                <th className="py-2.5 px-3 font-medium text-right">Test R²</th>
                <th className="py-2.5 px-3 font-medium text-right">Test RMSE</th>
                <th className="py-2.5 px-3 font-medium text-right">Test MAE</th>
                <th className="py-2.5 pl-3 font-medium text-right">Test MAPE</th>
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
                        : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">
                      {m.modelName}
                      {i === 0 && (
                        <span className="ml-2 text-[10px] font-mono text-emerald-700 dark:text-[#7CF499]">
                          TOP R²
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-500 dark:text-slate-400">{m.family}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {m.trainR2.toFixed(3)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {m.testR2.toFixed(3)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {formatCompactNumber(m.testRmse)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {formatCompactNumber(m.testMae)}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {m.testMape.toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {activeModel && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6 space-y-6">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Actual vs. Predicted Fit · {activeModel.modelName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                {activeModel.equationSummary}
              </p>
            </div>

            <TimeSeriesForecastChart
              labels={labels}
              values={activeModel.actualSeries}
              targetName={targetColumn}
              fitted={activeModel.fittedSeries}
              testStartIndex={activeModel.testStartIndex}
              forecasts={activeModel.forecasts}
              height={290}
            />

            <div className="pt-4 border-t border-slate-100 dark:border-white/[0.06]">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Residual Error Distribution (Actual − Predicted)
                </h3>
                <span className="text-xs font-mono text-slate-500">
                  RMSE {formatCompactNumber(activeModel.testRmse)}
                </span>
              </div>
              <ResidualsChart labels={labels} residuals={activeModel.residuals} height={175} />
            </div>
          </div>

          <div className="lg:col-span-4 space-y-5">
            <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
                Feature Weights
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Relative predictor contribution to {targetColumn}
              </p>

              <div className="space-y-3">
                {activeModel.featureWeights.map((fw) => (
                  <div key={fw.feature}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate pr-2">
                        {fw.feature}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                        {fw.normalizedImportance.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 dark:bg-[#7CF499]"
                        style={{ width: `${Math.min(100, Math.max(2, fw.normalizedImportance))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-[#A5F9AE] via-[#7CF499] to-[#56DE82] text-[#0A0E0C] p-6">
              <h2 className="font-display text-base font-bold text-[#0A0E0C] mb-1">
                What-If Scenario Predictor
              </h2>
              <p className="text-xs text-[#0A0E0C]/75 mb-4">
                Adjust predictor inputs to simulate {targetColumn} output.
              </p>

              {activeModel.predictCustom && featureColumns.length > 0 ? (
                <div className="space-y-3">
                  {featureColumns.map((col) => (
                    <div key={col} className="rounded-xl bg-white/35 backdrop-blur-xs px-3 py-2">
                      <label className="block text-[11px] font-semibold text-[#0A0E0C]/80 mb-1">
                        {col}
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={simInputs[col] ?? 0}
                        onChange={(e) =>
                          setSimInputs((prev) => ({
                            ...prev,
                            [col]: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full bg-transparent text-sm font-mono font-bold tabular-nums text-[#0A0E0C] focus:outline-none border-b border-black/15 focus:border-[#0A0E0C]"
                      />
                    </div>
                  ))}

                  <div className="rounded-xl bg-[#0A0E0C] text-white p-4 mt-3">
                    <div className="text-[11px] text-slate-400">
                      Predicted {targetColumn}
                    </div>
                    <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#7CF499]">
                      {simulatedPrediction !== null
                        ? formatPreciseNumber(simulatedPrediction)
                        : '—'}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-white/35 p-3 text-xs text-[#0A0E0C]/85">
                  Select a feature-based model (Multiple Linear, Ridge, Polynomial Deg 2, or KNN) with at least one active predictor feature to run scenario inference.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
