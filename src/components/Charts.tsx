import React, { useId, useMemo, useState } from 'react';
import {
  AnomalyPoint,
  CorrelationMatrix,
  ForecastPoint,
  HistogramBin,
} from '../types/analytics';
import { formatCompactNumber, formatPreciseNumber } from '../utils/statistics';

function buildSmoothSplinePath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  if (points.length === 2) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;
  }

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const tension = 0.22;
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

interface TimeSeriesChartProps {
  labels: string[];
  values: number[];
  targetName: string;
  sma?: (number | null)[];
  ema?: number[];
  fitted?: number[];
  testStartIndex?: number;
  forecasts?: ForecastPoint[];
  anomalies?: AnomalyPoint[];
  height?: number;
  showGrid?: boolean;
  showTimelineScrubber?: boolean;
}

export const TimeSeriesForecastChart: React.FC<TimeSeriesChartProps> = ({
  labels,
  values,
  targetName,
  sma,
  ema,
  fitted,
  testStartIndex,
  forecasts = [],
  anomalies = [],
  height = 310,
  showGrid = true,
  showTimelineScrubber = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 880;
  const pad = { top: 24, right: 54, bottom: showTimelineScrubber ? 58 : 38, left: 20 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const totalPoints = values.length + forecasts.length;
  const allLabels = useMemo(
    () => [...labels, ...forecasts.map((f) => f.label)],
    [labels, forecasts]
  );

  const { minY, maxY } = useMemo(() => {
    const nums: number[] = [...values];
    if (fitted) nums.push(...fitted);
    if (ema) nums.push(...ema);
    if (sma) sma.forEach((v) => v !== null && nums.push(v));
    forecasts.forEach((f) => {
      nums.push(f.lower95, f.upper95, f.predicted);
    });
    const rawMin = nums.length > 0 ? Math.min(...nums) : 0;
    const rawMax = nums.length > 0 ? Math.max(...nums) : 100;
    const span = rawMax - rawMin || Math.abs(rawMax) * 0.1 || 1;
    return {
      minY: rawMin - span * 0.12,
      maxY: rawMax + span * 0.1,
    };
  }, [values, fitted, ema, sma, forecasts]);

  const xPos = (i: number) =>
    totalPoints <= 1 ? pad.left + plotW / 2 : pad.left + (i / (totalPoints - 1)) * plotW;

  const yPos = (v: number) =>
    pad.top + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;

  const anomalyMap = useMemo(() => {
    const m = new Map<number, AnomalyPoint>();
    anomalies.forEach((a) => m.set(a.rowIndex, a));
    return m;
  }, [anomalies]);

  const actualPoints = useMemo(
    () => values.map((v, i) => ({ x: xPos(i), y: yPos(v) })),
    [values, totalPoints, minY, maxY]
  );

  const actualPath = useMemo(() => buildSmoothSplinePath(actualPoints), [actualPoints]);

  const actualArea =
    actualPoints.length > 0
      ? `${actualPath} L ${actualPoints[actualPoints.length - 1].x.toFixed(1)} ${(
          pad.top + plotH
        ).toFixed(1)} L ${actualPoints[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`
      : '';

  const fittedPath = useMemo(() => {
    if (!fitted || fitted.length === 0) return '';
    return buildSmoothSplinePath(fitted.map((v, i) => ({ x: xPos(i), y: yPos(v) })));
  }, [fitted, totalPoints, minY, maxY]);

  const emaPath = useMemo(() => {
    if (!ema || ema.length === 0) return '';
    return buildSmoothSplinePath(ema.map((v, i) => ({ x: xPos(i), y: yPos(v) })));
  }, [ema, totalPoints, minY, maxY]);

  const smaPath = useMemo(() => {
    if (!sma) return '';
    const pts: { x: number; y: number }[] = [];
    sma.forEach((v, i) => {
      if (v !== null) pts.push({ x: xPos(i), y: yPos(v) });
    });
    return buildSmoothSplinePath(pts);
  }, [sma, totalPoints, minY, maxY]);

  const forecastLinePath = useMemo(() => {
    if (forecasts.length === 0 || values.length === 0) return '';
    const lastIdx = values.length - 1;
    const pts = [
      { x: xPos(lastIdx), y: yPos(values[lastIdx]) },
      ...forecasts.map((f, k) => ({ x: xPos(values.length + k), y: yPos(f.predicted) })),
    ];
    return buildSmoothSplinePath(pts);
  }, [forecasts, values, totalPoints, minY, maxY]);

  const confidenceAreaPath = useMemo(() => {
    if (forecasts.length === 0 || values.length === 0) return '';
    const lastIdx = values.length - 1;
    const startPt = `${xPos(lastIdx).toFixed(1)} ${yPos(values[lastIdx]).toFixed(1)}`;
    const upper = forecasts
      .map((f, k) => `L ${xPos(values.length + k).toFixed(1)} ${yPos(f.upper95).toFixed(1)}`)
      .join(' ');
    const lower = [...forecasts]
      .reverse()
      .map((f, revIdx) => {
        const k = forecasts.length - 1 - revIdx;
        return `L ${xPos(values.length + k).toFixed(1)} ${yPos(f.lower95).toFixed(1)}`;
      })
      .join(' ');
    return `M ${startPt} ${upper} ${lower} Z`;
  }, [forecasts, values, totalPoints, minY, maxY]);

  const yTicks = Array.from({ length: 4 }, (_, i) => minY + ((maxY - minY) * i) / 3);
  const xTickStep = Math.max(1, Math.ceil(totalPoints / 7));

  const activeScrubIdx =
    hoverIdx !== null
      ? hoverIdx
      : values.length > 0
      ? Math.max(0, Math.floor(values.length * 0.65))
      : null;

  const isHoverForecast = hoverIdx !== null && hoverIdx >= values.length;
  const hoverForecast =
    isHoverForecast && hoverIdx !== null ? forecasts[hoverIdx - values.length] : null;
  const hoverAnomaly = hoverIdx !== null ? anomalyMap.get(hoverIdx) : undefined;

  const scrubPctDelta = useMemo(() => {
    if (activeScrubIdx === null || values.length === 0) return null;
    if (activeScrubIdx >= values.length) {
      const fc = forecasts[activeScrubIdx - values.length];
      if (!fc || values[values.length - 1] === 0) return null;
      return ((fc.predicted - values[values.length - 1]) / Math.abs(values[values.length - 1])) * 100;
    }
    const prevIdx = Math.max(0, activeScrubIdx - 1);
    const prev = values[prevIdx];
    const curr = values[activeScrubIdx];
    if (!prev) return 0;
    return ((curr - prev) / Math.abs(prev)) * 100;
  }, [activeScrubIdx, values, forecasts]);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = width / rect.width;
    const mouseX = (e.clientX - rect.left) * scaleX;
    const rel = (mouseX - pad.left) / plotW;
    if (rel < -0.02 || rel > 1.02) {
      setHoverIdx(null);
      return;
    }
    const idx = Math.max(0, Math.min(totalPoints - 1, Math.round(rel * (totalPoints - 1))));
    setHoverIdx(idx);
  };

  const trackY = pad.top + plotH + 18;

  return (
    <div className="relative w-full select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={`mintFill-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6EF296" stopOpacity="0.22" />
            <stop offset="85%" stopColor="#6EF296" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#6EF296" stopOpacity="0" />
          </linearGradient>
          <filter id={`mintGlow-${uid}`} x="-10%" y="-20%" width="120%" height="140%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {yTicks.map((t, i) => {
          const y = yPos(t);
          return (
            <g key={i}>
              {showGrid && (
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  className="stroke-slate-200/80 dark:stroke-white/[0.06]"
                  strokeWidth="1"
                />
              )}
              <text
                x={width - pad.right + 10}
                y={y + 4}
                textAnchor="start"
                className="fill-slate-400 dark:fill-slate-500 text-[11px] font-mono"
              >
                {formatCompactNumber(t)}
              </text>
            </g>
          );
        })}

        {testStartIndex !== undefined && testStartIndex > 0 && testStartIndex < values.length && (
          <g>
            <line
              x1={xPos(testStartIndex)}
              y1={pad.top}
              x2={xPos(testStartIndex)}
              y2={pad.top + plotH}
              className="stroke-slate-300 dark:stroke-white/15"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <text
              x={xPos(testStartIndex) + 6}
              y={pad.top + 10}
              className="fill-slate-500 dark:fill-slate-400 text-[10px] font-medium"
            >
              Validation Split
            </text>
          </g>
        )}

        {forecasts.length > 0 && values.length > 0 && (
          <line
            x1={xPos(values.length - 1)}
            y1={pad.top}
            x2={xPos(values.length - 1)}
            y2={pad.top + plotH}
            className="stroke-emerald-500/40 dark:stroke-[#7CF499]/35"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
        )}

        {actualArea && <path d={actualArea} fill={`url(#mintFill-${uid})`} />}

        {confidenceAreaPath && (
          <path
            d={confidenceAreaPath}
            className="fill-emerald-500/12 dark:fill-[#7CF499]/10"
          />
        )}

        {fittedPath && (
          <path
            d={fittedPath}
            fill="none"
            className="stroke-slate-400/70 dark:stroke-[#6EF296]/35"
            strokeWidth="1.6"
            strokeDasharray="5 4"
          />
        )}

        {smaPath && (
          <path
            d={smaPath}
            fill="none"
            className="stroke-amber-500 dark:stroke-[#D6E865]"
            strokeWidth="1.6"
            strokeDasharray="4 3"
          />
        )}

        {emaPath && (
          <path
            d={emaPath}
            fill="none"
            className="stroke-teal-600 dark:stroke-teal-300"
            strokeWidth="1.75"
          />
        )}

        {actualPath && (
          <path
            d={actualPath}
            fill="none"
            className="stroke-emerald-600 dark:stroke-[#6EF296]"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter={`url(#mintGlow-${uid})`}
          />
        )}

        {forecastLinePath && (
          <path
            d={forecastLinePath}
            fill="none"
            className="stroke-lime-600 dark:stroke-[#D6E865]"
            strokeWidth="2.2"
            strokeDasharray="6 4"
            strokeLinecap="round"
          />
        )}

        {forecasts.map((f, k) => (
          <circle
            key={`fc-${k}`}
            cx={xPos(values.length + k)}
            cy={yPos(f.predicted)}
            r="3"
            className="fill-lime-600 dark:fill-[#D6E865]"
          />
        ))}

        {anomalies.map((a) => (
          <g key={`anom-${a.rowIndex}`}>
            <circle
              cx={xPos(a.rowIndex)}
              cy={yPos(a.value)}
              r="7"
              className="fill-red-500/20 dark:fill-red-400/25"
            />
            <circle
              cx={xPos(a.rowIndex)}
              cy={yPos(a.value)}
              r="3.8"
              className="fill-red-500 dark:fill-red-400 stroke-white dark:stroke-[#131916]"
              strokeWidth="1.5"
            />
          </g>
        ))}

        {showTimelineScrubber && totalPoints > 1 && (
          <g>
            <rect
              x={pad.left}
              y={trackY - 4}
              width={plotW}
              height="8"
              rx="4"
              className="fill-slate-100 dark:fill-white/[0.06]"
            />
            {activeScrubIdx !== null && (
              <>
                <rect
                  x={pad.left}
                  y={trackY - 4}
                  width={Math.max(4, xPos(activeScrubIdx) - pad.left)}
                  height="8"
                  rx="4"
                  className="fill-emerald-500/35 dark:fill-[#5BE486]/35"
                />
                <g
                  transform={`translate(${xPos(activeScrubIdx).toFixed(1)}, ${trackY})`}
                >
                  <rect
                    x="-5.5"
                    y="-5.5"
                    width="11"
                    height="11"
                    rx="2"
                    transform="rotate(45)"
                    className="fill-emerald-500 dark:fill-[#7CF499] stroke-white dark:stroke-[#0A0E0C]"
                    strokeWidth="1.5"
                  />
                  {scrubPctDelta !== null && (
                    <g transform="translate(0, -28)">
                      <rect
                        x="-28"
                        y="-12"
                        width="56"
                        height="22"
                        rx="6"
                        className="fill-emerald-600 dark:fill-[#7CF499]"
                      />
                      <polygon
                        points="-4,10 4,10 0,14"
                        className="fill-emerald-600 dark:fill-[#7CF499]"
                      />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        className="fill-white dark:fill-[#0A0E0C] text-[10px] font-mono font-semibold"
                      >
                        {scrubPctDelta >= 0 ? '+' : ''}
                        {scrubPctDelta.toFixed(2)}%
                      </text>
                    </g>
                  )}
                </g>
              </>
            )}
          </g>
        )}

        {allLabels.map((lbl, i) => {
          if (i % xTickStep !== 0 && i !== totalPoints - 1) return null;
          return (
            <text
              key={`xlabel-${i}`}
              x={xPos(i)}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-400 dark:fill-slate-500 text-[11px] font-mono"
            >
              {lbl.length > 11 ? lbl.slice(5) : lbl}
            </text>
          );
        })}

        {hoverIdx !== null && (
          <g>
            <line
              x1={xPos(hoverIdx)}
              y1={pad.top}
              x2={xPos(hoverIdx)}
              y2={pad.top + plotH}
              className="stroke-slate-300 dark:stroke-white/20"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            {!isHoverForecast && (
              <circle
                cx={xPos(hoverIdx)}
                cy={yPos(values[hoverIdx])}
                r="5"
                className="fill-emerald-600 dark:fill-[#7CF499] stroke-white dark:stroke-[#0A0E0C]"
                strokeWidth="2"
              />
            )}
            {isHoverForecast && hoverForecast && (
              <circle
                cx={xPos(hoverIdx)}
                cy={yPos(hoverForecast.predicted)}
                r="5"
                className="fill-lime-600 dark:fill-[#D6E865] stroke-white dark:stroke-[#0A0E0C]"
                strokeWidth="2"
              />
            )}
          </g>
        )}
      </svg>

      {hoverIdx !== null && (
        <div
          className="pointer-events-none absolute top-2 z-20 rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#131916]/95 px-3.5 py-2.5 text-xs shadow-lg backdrop-blur-sm"
          style={{
            left:
              hoverIdx > totalPoints * 0.62
                ? 'auto'
                : `min(calc(${(hoverIdx / Math.max(1, totalPoints - 1)) * 82}% + 24px), calc(100% - 220px))`,
            right: hoverIdx > totalPoints * 0.62 ? '54px' : 'auto',
          }}
        >
          <div className="font-medium text-slate-900 dark:text-white font-mono mb-1">
            {allLabels[hoverIdx]} {isHoverForecast ? '· Forecast' : ''}
          </div>
          {!isHoverForecast ? (
            <div className="space-y-0.5 text-slate-600 dark:text-slate-300 tabular-nums">
              <div className="flex justify-between gap-4">
                <span>{targetName}:</span>
                <span className="font-mono font-semibold text-emerald-700 dark:text-[#7CF499]">
                  {formatPreciseNumber(values[hoverIdx])}
                </span>
              </div>
              {fitted && fitted[hoverIdx] !== undefined && (
                <div className="flex justify-between gap-4">
                  <span>Model Fit:</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200">
                    {formatPreciseNumber(fitted[hoverIdx])}
                  </span>
                </div>
              )}
              {ema && ema[hoverIdx] !== undefined && (
                <div className="flex justify-between gap-4">
                  <span>EMA:</span>
                  <span className="font-mono text-teal-600 dark:text-teal-300">
                    {formatPreciseNumber(ema[hoverIdx])}
                  </span>
                </div>
              )}
              {hoverAnomaly && (
                <div className="pt-1 mt-1 border-t border-slate-200 dark:border-white/10 text-red-600 dark:text-red-400 font-medium">
                  Anomaly ({hoverAnomaly.direction}, {hoverAnomaly.score.toFixed(2)}σ)
                </div>
              )}
            </div>
          ) : (
            hoverForecast && (
              <div className="space-y-0.5 text-slate-600 dark:text-slate-300 tabular-nums">
                <div className="flex justify-between gap-4">
                  <span>Predicted:</span>
                  <span className="font-mono font-semibold text-lime-700 dark:text-[#D6E865]">
                    {formatPreciseNumber(hoverForecast.predicted)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span>95% Band:</span>
                  <span className="font-mono">
                    {formatCompactNumber(hoverForecast.lower95)} –{' '}
                    {formatCompactNumber(hoverForecast.upper95)}
                  </span>
                </div>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};

export interface HatchedBarDatum {
  label: string;
  baseValue: number;
  midValue: number;
  capValue: number;
}

interface HatchedSectorBarChartProps {
  items: HatchedBarDatum[];
  height?: number;
}

export const HatchedSectorBarChart: React.FC<HatchedSectorBarChartProps> = ({
  items,
  height = 200,
}) => {
  const uid = useId().replace(/:/g, '');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (items.length === 0) return null;

  const width = 580;
  const pad = { top: 14, right: 8, bottom: 26, left: 8 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxTotal = Math.max(
    ...items.map((d) => d.baseValue + d.midValue + d.capValue),
    1
  );
  const gap = 10;
  const colW = Math.max(18, (plotW - gap * (items.length - 1)) / items.length);

  return (
    <div className="relative w-full select-none">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        <defs>
          <pattern
            id={`diagHatch-${uid}`}
            width="6"
            height="6"
            patternTransform="rotate(42 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <rect width="6" height="6" className="fill-slate-200/50 dark:fill-white/[0.04]" />
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="6"
              className="stroke-slate-400/50 dark:stroke-white/25"
              strokeWidth="2.2"
            />
          </pattern>
        </defs>

        {items.map((d, i) => {
          const x = pad.left + i * (colW + gap);
          const totalH = ((d.baseValue + d.midValue + d.capValue) / maxTotal) * plotH;
          const baseH = Math.max(8, (d.baseValue / maxTotal) * plotH);
          const midH = Math.max(6, (d.midValue / maxTotal) * plotH);
          const capH = Math.max(8, totalH - baseH - midH);

          const baseY = pad.top + plotH - baseH;
          const midY = baseY - midH - 3;
          const capY = midY - capH - 3;
          const isHov = hoverIdx === i;

          return (
            <g
              key={`${d.label}-${i}`}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={x}
                y={Math.max(pad.top, capY)}
                width={colW}
                height={Math.max(6, capH)}
                rx="6"
                fill={`url(#diagHatch-${uid})`}
                className={isHov ? 'opacity-100' : 'opacity-85'}
              />
              <rect
                x={x}
                y={Math.max(pad.top, midY)}
                width={colW}
                height={Math.max(6, midH)}
                rx="6"
                className="fill-lime-700/25 dark:fill-[#475229] transition-opacity"
              />
              <rect
                x={x}
                y={baseY}
                width={colW}
                height={baseH}
                rx="7"
                className={
                  isHov
                    ? 'fill-lime-500 dark:fill-[#E5F77D] transition-colors'
                    : 'fill-lime-400 dark:fill-[#D6E865] transition-colors'
                }
              />
              <text
                x={x + colW / 2}
                y={height - 6}
                textAnchor="middle"
                className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && items[hoverIdx] && (
        <div className="mt-1 flex items-center justify-between text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
          <span>Period {items[hoverIdx].label}</span>
          <span className="font-semibold text-lime-700 dark:text-[#D6E865]">
            {formatPreciseNumber(items[hoverIdx].baseValue)} (peak{' '}
            {formatCompactNumber(items[hoverIdx].baseValue + items[hoverIdx].midValue + items[hoverIdx].capValue)})
          </span>
        </div>
      )}
    </div>
  );
};

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
  hatched?: boolean;
}

interface SegmentedDonutGaugeProps {
  centerValue: string;
  centerSubtitle: string;
  segments: DonutSegment[];
  size?: number;
}

export const SegmentedDonutGauge: React.FC<SegmentedDonutGaugeProps> = ({
  centerValue,
  centerSubtitle,
  segments,
  size = 186,
}) => {
  const uid = useId().replace(/:/g, '');
  const strokeW = 24;
  const r = (size - strokeW) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;
  const total = Math.max(
    1e-6,
    segments.reduce((acc, s) => acc + Math.max(0, s.value), 0)
  );
  const gapPx = 6;

  let cumulativeFrac = 0;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <defs>
          <pattern
            id={`donutHatch-${uid}`}
            width="6"
            height="6"
            patternTransform="rotate(45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <rect width="6" height="6" className="fill-slate-200 dark:fill-[#1C2420]" />
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="6"
              className="stroke-slate-400 dark:stroke-white/30"
              strokeWidth="2.2"
            />
          </pattern>
        </defs>

        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          className="stroke-slate-100 dark:stroke-white/[0.06]"
          strokeWidth={strokeW}
        />

        {segments.map((seg, idx) => {
          const frac = Math.max(0, seg.value) / total;
          const arcLen = Math.max(0, frac * circumference - gapPx);
          const offset = -(cumulativeFrac * circumference);
          cumulativeFrac += frac;
          if (arcLen <= 1) return null;
          return (
            <circle
              key={`${seg.label}-${idx}`}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={seg.hatched ? `url(#donutHatch-${uid})` : seg.color}
              strokeWidth={strokeW}
              strokeDasharray={`${arcLen.toFixed(2)} ${circumference.toFixed(2)}`}
              strokeDashoffset={offset.toFixed(2)}
              strokeLinecap="butt"
            />
          );
        })}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
        <div className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-white font-mono tabular-nums leading-none">
          {centerValue}
        </div>
        <div className="mt-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {centerSubtitle}
        </div>
      </div>
    </div>
  );
};

interface HistogramChartProps {
  bins: HistogramBin[];
  mean: number;
  median: number;
  columnName: string;
  height?: number;
}

export const HistogramChart: React.FC<HistogramChartProps> = ({
  bins,
  mean,
  median,
  columnName,
  height = 250,
}) => {
  const [hovered, setHovered] = useState<number | null>(null);
  if (bins.length === 0) return null;

  const width = 560;
  const pad = { top: 20, right: 20, bottom: 36, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxCount = Math.max(...bins.map((b) => b.count), 1);
  const minVal = bins[0].start;
  const maxVal = bins[bins.length - 1].end;
  const valSpan = maxVal - minVal || 1;
  const barW = plotW / bins.length;

  const valToX = (v: number) => pad.left + ((v - minVal) / valSpan) * plotW;

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
        {[0, 0.5, 1].map((frac, idx) => {
          const y = pad.top + plotH * (1 - frac);
          return (
            <g key={idx}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                className="stroke-slate-200 dark:stroke-white/[0.06]"
                strokeWidth="1"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 dark:fill-slate-500 text-[11px] font-mono"
              >
                {Math.round(maxCount * frac)}
              </text>
            </g>
          );
        })}

        {bins.map((bin, i) => {
          const h = (bin.count / maxCount) * plotH;
          const x = pad.left + i * barW + 2;
          const y = pad.top + plotH - h;
          const isHov = hovered === i;
          return (
            <g
              key={i}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
            >
              <rect
                x={x}
                y={y}
                width={Math.max(4, barW - 4)}
                height={Math.max(2, h)}
                rx="4"
                className={
                  isHov
                    ? 'fill-emerald-500 dark:fill-[#7CF499] transition-colors'
                    : 'fill-emerald-500/75 dark:fill-[#6EF296]/70 transition-colors'
                }
              />
            </g>
          );
        })}

        {mean >= minVal && mean <= maxVal && (
          <g>
            <line
              x1={valToX(mean)}
              y1={pad.top}
              x2={valToX(mean)}
              y2={pad.top + plotH}
              className="stroke-slate-900 dark:stroke-white"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text
              x={valToX(mean) + 4}
              y={pad.top + 10}
              className="fill-slate-900 dark:fill-white text-[10px] font-medium"
            >
              Mean
            </text>
          </g>
        )}

        {median >= minVal && median <= maxVal && (
          <g>
            <line
              x1={valToX(median)}
              y1={pad.top}
              x2={valToX(median)}
              y2={pad.top + plotH}
              className="stroke-lime-600 dark:stroke-[#D6E865]"
              strokeWidth="1.5"
            />
            <text
              x={valToX(median) - 4}
              y={pad.top + 22}
              textAnchor="end"
              className="fill-lime-600 dark:fill-[#D6E865] text-[10px] font-medium"
            >
              Median
            </text>
          </g>
        )}

        {[minVal, (minVal + maxVal) / 2, maxVal].map((v, i) => (
          <text
            key={i}
            x={valToX(v)}
            y={height - 10}
            textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}
            className="fill-slate-400 dark:fill-slate-500 text-[11px] font-mono"
          >
            {formatCompactNumber(v)}
          </text>
        ))}
      </svg>

      {hovered !== null && bins[hovered] && (
        <div className="mt-1 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 font-mono">
          <span>
            {columnName} bin: {bins[hovered].label}
          </span>
          <span className="font-semibold text-emerald-700 dark:text-[#7CF499]">
            {bins[hovered].count} observations
          </span>
        </div>
      )}
    </div>
  );
};

interface ScatterPlotChartProps {
  xValues: number[];
  yValues: number[];
  xName: string;
  yName: string;
  height?: number;
}

export const ScatterRegressionChart: React.FC<ScatterPlotChartProps> = ({
  xValues,
  yValues,
  xName,
  yName,
  height = 250,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const n = Math.min(xValues.length, yValues.length);
  if (n < 2) return null;

  const width = 560;
  const pad = { top: 18, right: 20, bottom: 38, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const minX = Math.min(...xValues);
  const maxX = Math.max(...xValues);
  const minY = Math.min(...yValues);
  const maxY = Math.max(...yValues);
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;

  const mx = xValues.reduce((a, b) => a + b, 0) / n;
  const my = yValues.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xValues[i] - mx) * (yValues[i] - my);
    den += (xValues[i] - mx) * (xValues[i] - mx);
  }
  const slope = den === 0 ? 0 : num / den;
  const intercept = my - slope * mx;

  const sx = (x: number) => pad.left + ((x - minX) / spanX) * plotW;
  const sy = (y: number) => pad.top + plotH - ((y - minY) / spanY) * plotH;

  const y1 = intercept + slope * minX;
  const y2 = intercept + slope * maxX;

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
        {[0, 0.5, 1].map((frac, idx) => {
          const val = minY + spanY * frac;
          const y = sy(val);
          return (
            <g key={idx}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                className="stroke-slate-200 dark:stroke-white/[0.06]"
                strokeWidth="1"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 dark:fill-slate-500 text-[11px] font-mono"
              >
                {formatCompactNumber(val)}
              </text>
            </g>
          );
        })}

        <line
          x1={sx(minX)}
          y1={Math.max(pad.top, Math.min(pad.top + plotH, sy(y1)))}
          x2={sx(maxX)}
          y2={Math.max(pad.top, Math.min(pad.top + plotH, sy(y2)))}
          className="stroke-lime-600 dark:stroke-[#D6E865]"
          strokeWidth="1.8"
          strokeDasharray="5 3"
        />

        {xValues.map((xv, i) => (
          <circle
            key={i}
            cx={sx(xv)}
            cy={sy(yValues[i])}
            r={hoverIdx === i ? 5.5 : 3.8}
            onMouseEnter={() => setHoverIdx(i)}
            onMouseLeave={() => setHoverIdx(null)}
            className={
              hoverIdx === i
                ? 'fill-emerald-600 dark:fill-[#7CF499] stroke-white dark:stroke-[#131916] cursor-pointer'
                : 'fill-emerald-600/75 dark:fill-[#6EF296]/75 cursor-pointer'
            }
            strokeWidth={hoverIdx === i ? 1.5 : 0}
          />
        ))}

        {[minX, (minX + maxX) / 2, maxX].map((v, i) => (
          <text
            key={i}
            x={sx(v)}
            y={height - 10}
            textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}
            className="fill-slate-400 dark:fill-slate-500 text-[11px] font-mono"
          >
            {formatCompactNumber(v)}
          </text>
        ))}
      </svg>

      {hoverIdx !== null && (
        <div className="mt-1 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 font-mono">
          <span>
            {xName}: {formatPreciseNumber(xValues[hoverIdx])}
          </span>
          <span className="text-emerald-700 dark:text-[#7CF499]">
            {yName}: {formatPreciseNumber(yValues[hoverIdx])}
          </span>
        </div>
      )}
    </div>
  );
};

interface CorrelationHeatmapProps {
  correlation: CorrelationMatrix;
  selectedPair?: [string, string];
  onSelectPair?: (xCol: string, yCol: string) => void;
}

export const CorrelationHeatmap: React.FC<CorrelationHeatmapProps> = ({
  correlation,
  selectedPair,
  onSelectPair,
}) => {
  const { columns, matrix } = correlation;
  if (columns.length === 0) return null;

  const getCellStyle = (r: number) => {
    const abs = Math.abs(r);
    if (abs >= 0.85) {
      return r > 0
        ? 'bg-emerald-600 text-white dark:bg-[#7CF499] dark:text-[#0A0E0C] font-semibold'
        : 'bg-red-600 text-white dark:bg-red-500 dark:text-white font-semibold';
    }
    if (abs >= 0.55) {
      return r > 0
        ? 'bg-emerald-500/20 text-emerald-900 dark:bg-[#7CF499]/25 dark:text-[#7CF499]'
        : 'bg-red-500/20 text-red-900 dark:bg-red-500/25 dark:text-red-300';
    }
    if (abs >= 0.25) {
      return r > 0
        ? 'bg-emerald-500/10 text-slate-800 dark:bg-[#7CF499]/10 dark:text-slate-200'
        : 'bg-red-500/10 text-slate-800 dark:bg-red-500/10 dark:text-slate-200';
    }
    return 'bg-slate-100 text-slate-600 dark:bg-white/[0.04] dark:text-slate-400';
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr>
            <th className="p-2 text-left font-medium text-slate-500 dark:text-slate-400" />
            {columns.map((col) => (
              <th
                key={col}
                className="p-2 text-center font-medium text-slate-700 dark:text-slate-300 max-w-[110px] truncate"
                title={col}
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {columns.map((rowCol, i) => (
            <tr key={rowCol}>
              <td className="p-2 font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                {rowCol}
              </td>
              {columns.map((colCol, j) => {
                const r = matrix[i][j];
                const isSelected =
                  selectedPair &&
                  ((selectedPair[0] === rowCol && selectedPair[1] === colCol) ||
                    (selectedPair[0] === colCol && selectedPair[1] === rowCol));
                return (
                  <td key={colCol} className="p-1">
                    <button
                      type="button"
                      onClick={() => i !== j && onSelectPair?.(rowCol, colCol)}
                      disabled={i === j}
                      title={`${rowCol} vs ${colCol}: r = ${r.toFixed(3)}`}
                      className={`w-full py-2 px-1.5 rounded-lg font-mono tabular-nums text-center transition-all ${getCellStyle(
                        r
                      )} ${
                        i !== j
                          ? 'hover:ring-2 hover:ring-[#7CF499] cursor-pointer'
                          : 'opacity-70 cursor-default'
                      } ${isSelected ? 'ring-2 ring-slate-900 dark:ring-white' : ''}`}
                    >
                      {r.toFixed(2)}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

interface ResidualsChartProps {
  labels: string[];
  residuals: number[];
  height?: number;
}

export const ResidualsChart: React.FC<ResidualsChartProps> = ({
  labels,
  residuals,
  height = 200,
}) => {
  if (residuals.length === 0) return null;
  const width = 560;
  const pad = { top: 14, right: 16, bottom: 26, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxAbs = Math.max(...residuals.map((r) => Math.abs(r)), 1e-4);
  const zeroY = pad.top + plotH / 2;
  const barW = Math.max(2, plotW / residuals.length - 2);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
      <line
        x1={pad.left}
        y1={zeroY}
        x2={width - pad.right}
        y2={zeroY}
        className="stroke-slate-300 dark:stroke-white/15"
        strokeWidth="1"
      />
      <text
        x={pad.left - 8}
        y={pad.top + 8}
        textAnchor="end"
        className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
      >
        +{formatCompactNumber(maxAbs)}
      </text>
      <text
        x={pad.left - 8}
        y={zeroY + 4}
        textAnchor="end"
        className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
      >
        0
      </text>
      <text
        x={pad.left - 8}
        y={pad.top + plotH}
        textAnchor="end"
        className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
      >
        -{formatCompactNumber(maxAbs)}
      </text>

      {residuals.map((r, i) => {
        const x = pad.left + (i / residuals.length) * plotW;
        const barH = (Math.abs(r) / maxAbs) * (plotH / 2);
        const y = r >= 0 ? zeroY - barH : zeroY;
        return (
          <rect
            key={i}
            x={x}
            y={y}
            width={barW}
            height={Math.max(1.5, barH)}
            rx="2"
            className={
              r >= 0
                ? 'fill-emerald-500/80 dark:fill-[#7CF499]/80'
                : 'fill-lime-500/80 dark:fill-[#D6E865]/80'
            }
          >
            <title>
              {labels[i] ?? `Obs ${i + 1}`}: {formatPreciseNumber(r)}
            </title>
          </rect>
        );
      })}
    </svg>
  );
};

interface SparklineProps {
  values: number[];
  colorClass?: string;
  height?: number;
}

export const SparklineChart: React.FC<SparklineProps> = ({
  values,
  colorClass = 'stroke-emerald-500 dark:stroke-[#7CF499]',
  height = 84,
}) => {
  if (values.length < 2) return null;
  const width = 420;
  const pad = 6;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const pts = values.map((v, i) => ({
    x: pad + (i / (values.length - 1)) * (width - pad * 2),
    y: pad + (1 - (v - min) / span) * (height - pad * 2),
  }));
  const d = buildSmoothSplinePath(pts);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
      <line
        x1={pad}
        y1={height / 2}
        x2={width - pad}
        y2={height / 2}
        className="stroke-slate-200 dark:stroke-white/[0.06]"
        strokeDasharray="3 3"
      />
      <path d={d} fill="none" className={colorClass} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
};
