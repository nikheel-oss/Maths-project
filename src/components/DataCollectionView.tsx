import React, { useMemo, useRef, useState } from 'react';
import { Download, FileSpreadsheet, Plus, Search, Trash2, Upload } from 'lucide-react';
import { DataRow, Dataset } from '../types/analytics';
import { datasetToCsv, parseDatasetText } from '../utils/csvParser';

interface DataCollectionViewProps {
  datasets: Dataset[];
  activeDataset: Dataset;
  onSelectDataset: (id: string) => void;
  onImportDataset: (ds: Dataset) => void;
  onDeleteDataset: (id: string) => void;
  onAddRow: (row: DataRow) => void;
}

const SAMPLE_PASTE_TEMPLATE = `Period,Market_Index,Volume_M,Volatility
2026-01,1240,320,14.2
2026-02,1310,340,15.8
2026-03,1490,390,18.4
2026-04,1620,410,21.1
2026-05,1780,455,24.5
2026-06,2450,470,28.9
2026-07,1890,480,30.2
2026-08,1950,510,29.4`;

export const DataCollectionView: React.FC<DataCollectionViewProps> = ({
  datasets,
  activeDataset,
  onSelectDataset,
  onImportDataset,
  onDeleteDataset,
  onAddRow,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [pasteMode, setPasteMode] = useState(false);
  const [rawName, setRawName] = useState('Custom Market Series');
  const [rawText, setRawText] = useState(SAMPLE_PASTE_TEMPLATE);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddRow, setShowAddRow] = useState(false);
  const [newRowDraft, setNewRowDraft] = useState<Record<string, string>>({});

  const handleFile = async (file: File) => {
    setError(null);
    try {
      const content = await file.text();
      const baseName = file.name.replace(/\.(csv|tsv|json|txt)$/i, '');
      const parsed = parseDatasetText(content, baseName, 'uploaded');
      onImportDataset(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse the selected file.');
    }
  };

  const handlePasteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const parsed = parseDatasetText(rawText, rawName.trim() || 'Pasted Dataset', 'pasted');
      onImportDataset(parsed);
      setPasteMode(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse pasted data.');
    }
  };

  const handleDownloadCsv = () => {
    const csv = datasetToCsv(activeDataset);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeDataset.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveNewRow = (e: React.FormEvent) => {
    e.preventDefault();
    const row: DataRow = {};
    for (const col of activeDataset.columns) {
      const raw = (newRowDraft[col.name] ?? '').trim();
      if (col.type === 'numeric') {
        const num = Number(raw);
        row[col.name] = raw !== '' && Number.isFinite(num) ? num : 0;
      } else {
        row[col.name] = raw || `Entry ${activeDataset.rows.length + 1}`;
      }
    }
    onAddRow(row);
    setNewRowDraft({});
    setShowAddRow(false);
  };

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return activeDataset.rows;
    return activeDataset.rows.filter((row) =>
      Object.values(row).some((val) => String(val ?? '').toLowerCase().includes(q))
    );
  }, [activeDataset.rows, searchTerm]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900 dark:text-white">
            Data Collection & Schema
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Upload CSV, TSV, or JSON datasets, inspect inferred types, or append new observations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setPasteMode((v) => !v)}
            className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131916] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
          >
            {pasteMode ? 'Close Text Import' : 'Paste CSV / JSON'}
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131916] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 dark:bg-[#7CF499] px-4 py-2 text-xs font-semibold text-white dark:text-[#0A0E0C] hover:bg-emerald-700 dark:hover:bg-[#6AE488] transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload File
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.tsv,.json,.txt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFile(f);
        }}
        className={`rounded-2xl border border-dashed p-6 transition-colors ${
          dragActive
            ? 'border-emerald-500 dark:border-[#7CF499] bg-emerald-500/10 dark:bg-[#7CF499]/10'
            : 'border-slate-300 dark:border-white/15 bg-white dark:bg-[#131916]'
        }`}
      >
        {!pasteMode ? (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 dark:bg-[#7CF499]/15 text-emerald-700 dark:text-[#7CF499] shrink-0">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Drop a CSV, TSV, or JSON dataset here
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Automatic schema inference detects numeric predictors, timestamps, and categorical fields locally in your browser.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-xl border border-slate-200 dark:border-white/10 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] whitespace-nowrap shrink-0"
            >
              Browse Computer
            </button>
          </div>
        ) : (
          <form onSubmit={handlePasteSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Dataset Name
                </label>
                <input
                  type="text"
                  value={rawName}
                  onChange={(e) => setRawName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0E0C] px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7CF499]"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Raw CSV or JSON Array
              </label>
              <textarea
                rows={7}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0E0C] p-3 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#7CF499]"
                required
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPasteMode(false)}
                className="rounded-xl border border-slate-200 dark:border-white/10 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.05]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 dark:bg-[#7CF499] px-4 py-2 text-xs font-semibold text-white dark:text-[#0A0E0C] hover:bg-emerald-700 dark:hover:bg-[#6AE488]"
              >
                Import & Analyze
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
          Available Datasets ({datasets.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {datasets.map((ds) => {
            const isActive = ds.id === activeDataset.id;
            return (
              <div
                key={ds.id}
                className={`flex items-start justify-between gap-3 rounded-xl border p-4 transition-colors ${
                  isActive
                    ? 'border-emerald-500 dark:border-[#7CF499] bg-emerald-500/5 dark:bg-[#7CF499]/[0.06]'
                    : 'border-slate-200 dark:border-white/[0.07] hover:border-slate-300 dark:hover:border-white/15'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectDataset(ds.id)}
                  className="text-left flex-1 min-w-0"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {ds.name}
                  </div>
                  <div className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                    {ds.rows.length} rows · {ds.columns.length} cols ·{' '}
                    {ds.source === 'sample' ? 'Benchmark' : 'Imported'}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {ds.description}
                  </p>
                </button>
                {ds.source !== 'sample' && (
                  <button
                    type="button"
                    onClick={() => onDeleteDataset(ds.id)}
                    aria-label={`Delete ${ds.name}`}
                    className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#131916] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Data Explorer · {activeDataset.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Showing {filteredRows.length} of {activeDataset.rows.length} rows across{' '}
              {activeDataset.columns.length} columns
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Filter rows..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0E0C] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7CF499]"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowAddRow((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-white/10 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Append Row
            </button>
          </div>
        </div>

        <div className="mb-4 pb-3 border-b border-slate-100 dark:border-white/[0.06] flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
          {activeDataset.columns.map((col) => (
            <div key={col.name} className="flex items-center gap-1.5">
              <span className="font-medium text-slate-900 dark:text-slate-200">{col.name}</span>
              <span className="text-slate-400">·</span>
              <span className="font-mono text-emerald-700 dark:text-[#7CF499]">{col.type}</span>
              {col.missingCount > 0 && (
                <span className="text-amber-600 dark:text-[#D6E865]">
                  ({col.missingCount} null)
                </span>
              )}
            </div>
          ))}
        </div>

        {showAddRow && (
          <form
            onSubmit={handleSaveNewRow}
            className="mb-4 pb-4 border-b border-slate-200 dark:border-white/[0.07] grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 items-end"
          >
            {activeDataset.columns.map((col) => (
              <div key={col.name}>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1 truncate">
                  {col.name}
                </label>
                <input
                  type={col.type === 'numeric' ? 'number' : 'text'}
                  step="any"
                  placeholder={col.type === 'numeric' ? '0.00' : 'Value'}
                  value={newRowDraft[col.name] ?? ''}
                  onChange={(e) =>
                    setNewRowDraft((prev) => ({ ...prev, [col.name]: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0E0C] px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                  required
                />
              </div>
            ))}
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 dark:bg-[#7CF499] px-3 py-1.5 text-xs font-semibold text-white dark:text-[#0A0E0C] hover:bg-emerald-700 dark:hover:bg-[#6AE488] whitespace-nowrap"
            >
              Add Row
            </button>
          </form>
        )}

        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-white dark:bg-[#131916] border-b border-slate-200 dark:border-white/[0.07]">
              <tr className="text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3 font-medium w-10">#</th>
                {activeDataset.columns.map((col) => (
                  <th
                    key={col.name}
                    className={`py-2.5 px-3 font-medium whitespace-nowrap ${
                      col.type === 'numeric' ? 'text-right' : 'text-left'
                    }`}
                  >
                    {col.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
              {filteredRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03]">
                  <td className="py-2 pr-3 font-mono tabular-nums text-slate-400">{idx + 1}</td>
                  {activeDataset.columns.map((col) => {
                    const val = row[col.name];
                    return (
                      <td
                        key={col.name}
                        className={`py-2 px-3 whitespace-nowrap ${
                          col.type === 'numeric'
                            ? 'text-right font-mono tabular-nums text-slate-900 dark:text-slate-100'
                            : 'text-left text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {val === null || val === undefined
                          ? '—'
                          : typeof val === 'number'
                          ? val.toLocaleString(undefined, { maximumFractionDigits: 4 })
                          : String(val)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
