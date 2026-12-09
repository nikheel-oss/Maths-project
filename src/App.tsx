import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  Database,
  Download,
  Home,
  Menu,
  Moon,
  PieChart,
  Plus,
  SlidersHorizontal,
  Sun,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { SAMPLE_DATASETS } from './data/sampleDatasets';
import { AnomalyMethod, DataRow, Dataset, MLModelId } from './types/analytics';
import { datasetToCsv } from './utils/csvParser';
import { computeDescriptiveStats } from './utils/statistics';
import { analyzeTrend, detectAnomalies } from './utils/timeSeriesAndAnomalies';
import { evaluateMLModels, generateAnalyticalInsights } from './utils/mlEngine';
import { BrandLogo } from './components/BrandLogo';
import { DashboardView, WorkspaceTab } from './components/DashboardView';
import { DataCollectionView } from './components/DataCollectionView';
import { StatisticalAnalysisView } from './components/StatisticalAnalysisView';
import { TrendForecastView } from './components/TrendForecastView';
import { AnomalyDetectionView } from './components/AnomalyDetectionView';
import { MachineLearningView } from './components/MachineLearningView';

const STORAGE_KEY_DATASETS = 'market_analysis_custom_datasets_v1';
const STORAGE_KEY_THEME = 'market_analysis_theme_v1';

const NAV_ITEMS: { id: WorkspaceTab; label: string; shortLabel: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'Overview Dashboard', shortLabel: 'Overview', icon: Home },
  { id: 'statistics', label: 'Statistical Analysis', shortLabel: 'Statistics', icon: PieChart },
  { id: 'trends', label: 'Trend & Forecasting', shortLabel: 'Trends', icon: TrendingUp },
  { id: 'ml', label: 'ML Prediction Models', shortLabel: 'ML Models', icon: BrainCircuit },
  { id: 'anomalies', label: 'Anomaly Detection', shortLabel: 'Anomalies', icon: AlertTriangle },
  { id: 'data', label: 'Data Collection', shortLabel: 'Data', icon: Database },
];

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_THEME);
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(STORAGE_KEY_THEME, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const [customDatasets, setCustomDatasets] = useState<Dataset[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_DATASETS);
      return saved ? (JSON.parse(saved) as Dataset[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DATASETS, JSON.stringify(customDatasets));
    } catch {
      // ignore storage quota
    }
  }, [customDatasets]);

  const allDatasets = useMemo(
    () => [...customDatasets, ...SAMPLE_DATASETS],
    [customDatasets]
  );

  const [activeDatasetId, setActiveDatasetId] = useState<string>(SAMPLE_DATASETS[0].id);
  const activeDataset = useMemo(
    () => allDatasets.find((d) => d.id === activeDatasetId) ?? allDatasets[0],
    [allDatasets, activeDatasetId]
  );

  const numericColumns = useMemo(
    () => activeDataset.columns.filter((c) => c.type === 'numeric').map((c) => c.name),
    [activeDataset]
  );

  const [targetColumn, setTargetColumn] = useState<string>(
    activeDataset.defaultTargetColumn ?? numericColumns[0] ?? ''
  );
  const [featureColumns, setFeatureColumns] = useState<string[]>(() =>
    numericColumns.filter((c) => c !== (activeDataset.defaultTargetColumn ?? numericColumns[0]))
  );

  useEffect(() => {
    const nextTarget =
      activeDataset.defaultTargetColumn && numericColumns.includes(activeDataset.defaultTargetColumn)
        ? activeDataset.defaultTargetColumn
        : numericColumns[0] ?? '';
    setTargetColumn(nextTarget);
    setFeatureColumns(numericColumns.filter((c) => c !== nextTarget));
  }, [activeDataset.id, numericColumns]);

  const effectiveTarget = numericColumns.includes(targetColumn)
    ? targetColumn
    : numericColumns[0] ?? '';

  const effectiveFeatures = useMemo(
    () => featureColumns.filter((c) => numericColumns.includes(c) && c !== effectiveTarget),
    [featureColumns, numericColumns, effectiveTarget]
  );

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [smaWindow, setSmaWindow] = useState<number>(4);
  const [forecastHorizon, setForecastHorizon] = useState<number>(6);
  const [trainRatio, setTrainRatio] = useState<number>(0.8);
  const [selectedModelId, setSelectedModelId] = useState<MLModelId>('linear');
  const [anomalyMethod, setAnomalyMethod] = useState<AnomalyMethod>('zscore');
  const [anomalyThreshold, setAnomalyThreshold] = useState<number>(2.0);

  const { labels, values } = useMemo(() => {
    const dateCol = activeDataset.defaultDateColumn ?? activeDataset.columns[0]?.name;
    const lbls: string[] = [];
    const vals: number[] = [];
    activeDataset.rows.forEach((row, i) => {
      const v = row[effectiveTarget];
      if (typeof v === 'number' && Number.isFinite(v)) {
        vals.push(v);
        lbls.push(dateCol && row[dateCol] != null ? String(row[dateCol]) : `Obs ${i + 1}`);
      }
    });
    return { labels: lbls, values: vals };
  }, [activeDataset, effectiveTarget]);

  const targetStats = useMemo(
    () => computeDescriptiveStats(activeDataset.rows, effectiveTarget),
    [activeDataset.rows, effectiveTarget]
  );

  const trendResult = useMemo(
    () => analyzeTrend(values, smaWindow),
    [values, smaWindow]
  );

  const dashboardAnomalies = useMemo(
    () => detectAnomalies(values, labels, 'zscore', 2.0),
    [values, labels]
  );

  const mlModels = useMemo(
    () =>
      evaluateMLModels(
        activeDataset,
        effectiveTarget,
        effectiveFeatures,
        trainRatio,
        forecastHorizon
      ),
    [activeDataset, effectiveTarget, effectiveFeatures, trainRatio, forecastHorizon]
  );

  useEffect(() => {
    if (mlModels.length > 0 && !mlModels.some((m) => m.modelId === selectedModelId)) {
      setSelectedModelId(mlModels[0].modelId);
    }
  }, [mlModels, selectedModelId]);

  const activeModel = useMemo(
    () => mlModels.find((m) => m.modelId === selectedModelId) ?? mlModels[0],
    [mlModels, selectedModelId]
  );

  const insights = useMemo(
    () => generateAnalyticalInsights(activeDataset, effectiveTarget, mlModels, activeModel?.modelId),
    [activeDataset, effectiveTarget, mlModels, activeModel?.modelId]
  );

  const handleImportDataset = (ds: Dataset) => {
    setCustomDatasets((prev) => [ds, ...prev]);
    setActiveDatasetId(ds.id);
    setActiveTab('dashboard');
  };

  const handleDeleteDataset = (id: string) => {
    setCustomDatasets((prev) => prev.filter((d) => d.id !== id));
    if (activeDatasetId === id) {
      setActiveDatasetId(SAMPLE_DATASETS[0].id);
    }
  };

  const handleAddRow = (row: DataRow) => {
    const isSample = SAMPLE_DATASETS.some((s) => s.id === activeDataset.id);
    if (isSample) {
      const cloned: Dataset = {
        ...activeDataset,
        id: `custom-${Date.now()}`,
        name: `${activeDataset.name} (Edited)`,
        source: 'uploaded',
        rows: [...activeDataset.rows, row],
      };
      setCustomDatasets((prev) => [cloned, ...prev]);
      setActiveDatasetId(cloned.id);
    } else {
      setCustomDatasets((prev) =>
        prev.map((d) =>
          d.id === activeDataset.id ? { ...d, rows: [...d.rows, row] } : d
        )
      );
    }
  };

  const handleToggleFeature = (col: string) => {
    setFeatureColumns((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const handleExportActiveCsv = () => {
    const csv = datasetToCsv(activeDataset);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeDataset.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0A0E0C] text-slate-900 dark:text-slate-100">
      {/* Slim Desktop Icon Rail */}
      <aside className="hidden lg:flex lg:w-[78px] lg:flex-col lg:items-center lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#0D120F] py-5 z-40">
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          title="Market Analysis — Overview"
          className="group flex flex-col items-center gap-1 focus:outline-none mb-7 cursor-pointer"
        >
          <BrandLogo size={36} className="transition-transform group-hover:scale-105" />
        </button>

        <nav className="flex-1 flex flex-col items-center gap-3 w-full px-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                title={item.label}
                aria-label={item.label}
                className={`h-11 w-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-600 dark:bg-[#7CF499] text-white dark:text-[#0A0E0C] shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </button>
            );
          })}
        </nav>

        <div className="flex flex-col items-center gap-3 pt-4 border-t border-slate-200 dark:border-white/[0.06] w-10">
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="h-10 w-10 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('data')}
            title="Import CSV / JSON Dataset"
            aria-label="Import CSV or JSON Dataset"
            className="h-10 w-10 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-emerald-600 dark:hover:text-[#7CF499] transition-colors cursor-pointer"
          >
            <Upload className="h-[18px] w-[18px]" />
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-68 max-w-[82vw] bg-white dark:bg-[#0D120F] border-r border-slate-200 dark:border-white/[0.08] flex flex-col">
            <div className="h-16 flex items-center justify-between px-5 border-b border-slate-200 dark:border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <BrandLogo size={28} />
                <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Market Analysis
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-emerald-600 dark:bg-[#7CF499] text-white dark:text-[#0A0E0C] font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-[78px] flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-[72px] bg-slate-50/90 dark:bg-[#0A0E0C]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-white/[0.05] px-4 sm:px-8 flex items-center justify-between gap-3">
          {/* Left: Mobile Menu + Brand + Dataset Pill + Quick Add */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-1 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/[0.06]"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="hidden sm:flex items-center gap-2 pr-2 border-r border-slate-200 dark:border-white/10 shrink-0">
              <span className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                Market Analysis
              </span>
            </div>

            <div className="flex items-center gap-2 min-w-0">
              <div className="flex items-center gap-2.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131916] pl-1.5 pr-3 py-1 min-w-0 max-w-[270px] sm:max-w-[330px]">
                <span className="h-7 w-7 rounded-full bg-emerald-600 dark:bg-[#7CF499] text-white dark:text-[#0A0E0C] flex items-center justify-center text-[11px] font-bold shrink-0">
                  MA
                </span>
                <div className="min-w-0 flex-1">
                  <select
                    value={activeDataset.id}
                    onChange={(e) => setActiveDatasetId(e.target.value)}
                    aria-label="Select active dataset"
                    className="w-full bg-transparent text-xs font-semibold text-slate-900 dark:text-white focus:outline-none truncate cursor-pointer"
                  >
                    {allDatasets.map((ds) => (
                      <option
                        key={ds.id}
                        value={ds.id}
                        className="bg-white dark:bg-[#131916] text-slate-900 dark:text-white"
                      >
                        {ds.name}
                      </option>
                    ))}
                  </select>
                  <div className="text-[10px] font-mono text-slate-400 truncate">
                    {activeDataset.rows.length} rows · {numericColumns.length} numeric
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('data')}
                title="Upload or Paste Dataset"
                aria-label="Upload or Paste Dataset"
                className="h-9 w-9 rounded-full border border-emerald-500/40 dark:border-[#7CF499]/40 bg-emerald-500/5 dark:bg-[#7CF499]/10 text-emerald-700 dark:text-[#7CF499] flex items-center justify-center hover:bg-emerald-500/15 dark:hover:bg-[#7CF499]/20 transition-colors shrink-0 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {/* Quick Icon Action Pills matching reference top bar */}
            <div className="hidden md:flex items-center gap-2 ml-2">
              <button
                type="button"
                onClick={() => setActiveTab('ml')}
                title="ML Workbench & Feature Selection"
                className={`h-9 w-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  activeTab === 'ml'
                    ? 'bg-emerald-600 dark:bg-[#7CF499] text-white dark:text-[#0A0E0C]'
                    : 'bg-slate-200/70 dark:bg-[#161D19] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('trends')}
                title="Trend Analysis & Forecasting"
                className={`h-9 w-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  activeTab === 'trends'
                    ? 'bg-emerald-600 dark:bg-[#7CF499] text-white dark:text-[#0A0E0C]'
                    : 'bg-slate-200/70 dark:bg-[#161D19] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <TrendingUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('anomalies')}
                title="Anomaly & Outlier Detection"
                className={`h-9 w-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  activeTab === 'anomalies'
                    ? 'bg-emerald-600 dark:bg-[#7CF499] text-white dark:text-[#0A0E0C]'
                    : 'bg-slate-200/70 dark:bg-[#161D19] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <AlertTriangle className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Right: Target Variable Selector, CSV Export, Theme Toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131916] px-3 py-1.5">
              <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                Target
              </span>
              <select
                value={effectiveTarget}
                onChange={(e) => setTargetColumn(e.target.value)}
                aria-label="Select target prediction variable"
                className="bg-transparent text-xs font-semibold text-slate-900 dark:text-[#7CF499] focus:outline-none cursor-pointer"
              >
                {numericColumns.map((col) => (
                  <option
                    key={col}
                    value={col}
                    className="bg-white dark:bg-[#131916] text-slate-900 dark:text-white"
                  >
                    {col}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleExportActiveCsv}
              title="Export Active Dataset CSV"
              aria-label="Export Active Dataset CSV"
              className="h-9 w-9 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131916] text-slate-600 dark:text-slate-300 flex items-center justify-center hover:border-emerald-500 dark:hover:border-[#7CF499] transition-colors shrink-0 cursor-pointer"
            >
              <Download className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131916] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-emerald-500 dark:hover:border-[#7CF499] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {darkMode ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[#D6E865]" />
                  <span className="hidden md:inline">Dark</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-slate-700" />
                  <span className="hidden md:inline">Light</span>
                </>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-7 max-w-[1400px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              dataset={activeDataset}
              targetColumn={effectiveTarget}
              labels={labels}
              values={values}
              stats={targetStats}
              trend={trendResult}
              anomalyResult={dashboardAnomalies}
              models={mlModels}
              activeModel={activeModel}
              selectedModelId={selectedModelId}
              onSelectModel={setSelectedModelId}
              insights={insights}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'data' && (
            <DataCollectionView
              datasets={allDatasets}
              activeDataset={activeDataset}
              onSelectDataset={setActiveDatasetId}
              onImportDataset={handleImportDataset}
              onDeleteDataset={handleDeleteDataset}
              onAddRow={handleAddRow}
            />
          )}

          {activeTab === 'statistics' && (
            <StatisticalAnalysisView
              dataset={activeDataset}
              targetColumn={effectiveTarget}
              onSelectTarget={setTargetColumn}
            />
          )}

          {activeTab === 'trends' && (
            <TrendForecastView
              targetColumn={effectiveTarget}
              labels={labels}
              values={values}
              trend={trendResult}
              smaWindow={smaWindow}
              onChangeSmaWindow={setSmaWindow}
              forecastHorizon={forecastHorizon}
              onChangeHorizon={setForecastHorizon}
              models={mlModels}
              selectedModelId={selectedModelId}
              onSelectModel={setSelectedModelId}
            />
          )}

          {activeTab === 'anomalies' && (
            <AnomalyDetectionView
              dataset={activeDataset}
              targetColumn={effectiveTarget}
              labels={labels}
              values={values}
              method={anomalyMethod}
              onChangeMethod={setAnomalyMethod}
              threshold={anomalyThreshold}
              onChangeThreshold={setAnomalyThreshold}
            />
          )}

          {activeTab === 'ml' && (
            <MachineLearningView
              dataset={activeDataset}
              targetColumn={effectiveTarget}
              onSelectTarget={setTargetColumn}
              featureColumns={effectiveFeatures}
              onToggleFeature={handleToggleFeature}
              trainRatio={trainRatio}
              onChangeTrainRatio={setTrainRatio}
              models={mlModels}
              selectedModelId={selectedModelId}
              onSelectModel={setSelectedModelId}
              labels={labels}
            />
          )}
        </main>
      </div>
    </div>
  );
}
