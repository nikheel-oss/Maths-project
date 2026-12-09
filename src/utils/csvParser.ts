import { ColumnSchema, ColumnType, DataRow, Dataset } from '../types/analytics';

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function detectDelimiter(headerLine: string): string {
  const commas = (headerLine.match(/,/g) || []).length;
  const tabs = (headerLine.match(/\t/g) || []).length;
  const semis = (headerLine.match(/;/g) || []).length;
  if (tabs >= commas && tabs >= semis && tabs > 0) return '\t';
  if (semis > commas && semis > 0) return ';';
  return ',';
}

function isLikelyDate(val: string): boolean {
  if (!val || val.length < 4) return false;
  if (/^-?\d+(\.\d+)?$/.test(val)) return false;
  const isoPattern = /^\d{4}[-/]\d{1,2}([-/]\d{1,2})?([T ]\d{1,2}:\d{2}(:\d{2})?)?$/;
  if (isoPattern.test(val)) return true;
  const parsed = Date.parse(val);
  return !Number.isNaN(parsed) && /[/-]|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/i.test(val);
}

function parseNumericValue(raw: string): number | null {
  const cleaned = raw.replace(/[$,%_\s]/g, '').replace(/,/g, '');
  if (cleaned === '' || cleaned === '-' || cleaned === 'null' || cleaned === 'NA' || cleaned === 'NaN') {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function inferSchemaAndNormalizeRows(
  headers: string[],
  rawRows: Record<string, unknown>[]
): { columns: ColumnSchema[]; rows: DataRow[] } {
  const columns: ColumnSchema[] = [];
  const normalizedRows: DataRow[] = rawRows.map(() => ({}));

  for (const colName of headers) {
    let numericHits = 0;
    let dateHits = 0;
    let nonMissing = 0;
    const uniqueSet = new Set<string>();

    const parsedValues: (string | number | null)[] = rawRows.map((raw) => {
      const v = raw[colName];
      if (v === null || v === undefined || String(v).trim() === '' || String(v).trim().toLowerCase() === 'na') {
        return null;
      }
      nonMissing++;
      const str = String(v).trim();
      uniqueSet.add(str);
      if (typeof v === 'number' && Number.isFinite(v)) {
        numericHits++;
        return v;
      }
      if (isLikelyDate(str)) {
        dateHits++;
        return str;
      }
      const num = parseNumericValue(str);
      if (num !== null) {
        numericHits++;
        return num;
      }
      return str;
    });

    let type: ColumnType = 'categorical';
    if (nonMissing > 0) {
      if (numericHits / nonMissing >= 0.75) {
        type = 'numeric';
      } else if (dateHits / nonMissing >= 0.75) {
        type = 'date';
      }
    }

    columns.push({
      name: colName,
      type,
      missingCount: rawRows.length - nonMissing,
      uniqueCount: uniqueSet.size,
    });

    parsedValues.forEach((val, idx) => {
      if (type === 'numeric') {
        if (typeof val === 'number') {
          normalizedRows[idx][colName] = val;
        } else if (typeof val === 'string') {
          normalizedRows[idx][colName] = parseNumericValue(val);
        } else {
          normalizedRows[idx][colName] = null;
        }
      } else {
        normalizedRows[idx][colName] = val === null ? null : String(val);
      }
    });
  }

  return { columns, rows: normalizedRows };
}

export function parseDatasetText(
  text: string,
  name: string,
  source: 'uploaded' | 'pasted' = 'uploaded'
): Dataset {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error('The provided file or text is empty.');
  }

  let headers: string[] = [];
  let rawRows: Record<string, unknown>[] = [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed);
    const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.data) ? parsed.data : Array.isArray(parsed.rows) ? parsed.rows : null;
    if (!arr || arr.length === 0 || typeof arr[0] !== 'object') {
      throw new Error('JSON must be an array of row objects (or contain a "data" / "rows" array).');
    }
    const keySet = new Set<string>();
    arr.forEach((item: Record<string, unknown>) => {
      Object.keys(item).forEach((k) => keySet.add(k));
    });
    headers = Array.from(keySet);
    rawRows = arr;
  } else {
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      throw new Error('Dataset must contain a header row and at least one data row.');
    }
    const delimiter = detectDelimiter(lines[0]);
    headers = splitCsvLine(lines[0], delimiter).map((h, i) => h || `Column_${i + 1}`);
    rawRows = lines.slice(1).map((line) => {
      const cells = splitCsvLine(line, delimiter);
      const obj: Record<string, unknown> = {};
      headers.forEach((h, i) => {
        obj[h] = cells[i] ?? '';
      });
      return obj;
    });
  }

  if (rawRows.length < 3) {
    throw new Error('Please provide at least 3 rows of data for statistical analysis.');
  }

  const { columns, rows } = inferSchemaAndNormalizeRows(headers, rawRows);
  const numericCols = columns.filter((c) => c.type === 'numeric');
  if (numericCols.length === 0) {
    throw new Error('At least one numeric column is required for statistical and predictive analysis.');
  }

  const dateCol = columns.find((c) => c.type === 'date')?.name ?? columns[0]?.name;

  return {
    id: `ds-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    description: `Imported ${rows.length} observations across ${columns.length} variables (${numericCols.length} numeric).`,
    source,
    createdAt: new Date().toISOString().slice(0, 10),
    columns,
    rows,
    defaultDateColumn: dateCol,
    defaultTargetColumn: numericCols[0].name,
  };
}

export function datasetToCsv(dataset: Dataset): string {
  const headers = dataset.columns.map((c) => c.name);
  const escape = (val: string | number | null) => {
    if (val === null || val === undefined) return '';
    const s = String(val);
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.map(escape).join(',')];
  for (const row of dataset.rows) {
    lines.push(headers.map((h) => escape(row[h])).join(','));
  }
  return lines.join('\n');
}
