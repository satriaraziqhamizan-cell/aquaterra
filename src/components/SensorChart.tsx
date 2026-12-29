import { useState } from 'react';

export interface ChartPoint {
  label: string;
  fullTime: string;
  value: number | null;
  forecast?: boolean;
}

interface SensorChartProps {
  title: string;
  unit: string;
  color: string;
  points: ChartPoint[];
  variant?: 'line' | 'bar';
  referenceLine?: {
    value: number;
    label: string;
    color?: string;
    labelAlign?: 'start' | 'end';
  };
  yMinOverride?: number;
  yMaxOverride?: number;
  invertY?: boolean;
  footnote?: string;
}

export function SensorChart({
  title,
  unit,
  color,
  points,
  variant = 'line',
  referenceLine,
  yMinOverride,
  yMaxOverride,
  invertY = false,
  footnote,
}: SensorChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const validValues = points
    .map((p) => p.value)
    .filter((v): v is number => v !== null && Number.isFinite(v));

  if (points.length === 0 || validValues.length === 0) {
    return (
      <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
        <h3 className="text-sm font-semibold text-[#102019]">{title}</h3>
        <div className="mt-4 flex h-44 items-center justify-center rounded-xl bg-[#f5f8f6] px-4 text-center text-xs text-[#647b73]">
          Tidak ada data valid untuk ditampilkan (sensor mungkin bernilai null atau
          belum mengirim data).
        </div>
      </div>
    );
  }

  const width = 640;
  const height = 220;
  const padL = 48;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const refVal = referenceLine?.value;
  const minCandidate = Math.min(
    ...validValues,
    refVal !== undefined ? refVal : Infinity
  );
  const maxCandidate = Math.max(
    ...validValues,
    refVal !== undefined ? refVal : -Infinity
  );

  const rawSpan = Math.max(maxCandidate - minCandidate, 6);
  const yMin =
    yMinOverride !== undefined
      ? yMinOverride
      : variant === 'bar'
        ? 0
        : Math.max(0, Math.floor((minCandidate - rawSpan * 0.15) * 10) / 10);
  const yMax =
    yMaxOverride !== undefined
      ? yMaxOverride
      : Math.ceil((maxCandidate + rawSpan * 0.15) * 10) / 10;
  const yRange = Math.max(yMax - yMin, 1);

  const xAt = (idx: number) =>
    points.length === 1
      ? padL + innerW / 2
      : padL + (idx / (points.length - 1)) * innerW;

  const yAt = (v: number) => {
    const ratio = (v - yMin) / yRange;
    return invertY ? padT + ratio * innerH : padT + innerH - ratio * innerH;
  };

  // Build disconnected SVG path segments so null readings render as true gaps
  const actualSegments: string[] = [];
  const forecastSegments: string[] = [];
  let currentActual: string[] = [];
  let currentForecast: string[] = [];

  points.forEach((pt, idx) => {
    if (pt.value === null) {
      if (currentActual.length > 0) {
        actualSegments.push(currentActual.join(' '));
        currentActual = [];
      }
      if (currentForecast.length > 0) {
        forecastSegments.push(currentForecast.join(' '));
        currentForecast = [];
      }
      return;
    }

    const cmd = `${xAt(idx).toFixed(1)} ${yAt(pt.value).toFixed(1)}`;
    if (pt.forecast) {
      if (currentForecast.length === 0) {
        // Connect smoothly to previous actual point if available
        const prev = points[idx - 1];
        if (prev && prev.value !== null && !prev.forecast) {
          currentForecast.push(
            `M ${xAt(idx - 1).toFixed(1)} ${yAt(prev.value).toFixed(1)}`
          );
          currentForecast.push(`L ${cmd}`);
        } else {
          currentForecast.push(`M ${cmd}`);
        }
      } else {
        currentForecast.push(`L ${cmd}`);
      }
    } else {
      currentActual.push(`${currentActual.length === 0 ? 'M' : 'L'} ${cmd}`);
    }
  });
  if (currentActual.length > 0) actualSegments.push(currentActual.join(' '));
  if (currentForecast.length > 0) forecastSegments.push(currentForecast.join(' '));

  const yTicks = [0, 0.33, 0.66, 1].map((t) => yMin + t * yRange);
  const activePt = hoveredIdx !== null ? points[hoveredIdx] : null;
  const refY =
    referenceLine && referenceLine.value >= yMin && referenceLine.value <= yMax
      ? yAt(referenceLine.value)
      : null;
  const barWidth = Math.max(4, Math.min(20, innerW / Math.max(points.length, 1) - 4));

  return (
    <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#102019]">{title}</h3>
        <span className="font-mono text-xs text-[#435a52] tabular-nums">
          {activePt
            ? `${activePt.value === null ? 'null' : `${activePt.value.toFixed(1)} ${unit}`} · ${activePt.fullTime}${activePt.forecast ? ' (perkiraan)' : ''}`
            : `Rentang ${Math.min(...validValues).toFixed(1)}–${Math.max(...validValues).toFixed(1)} ${unit}`}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mt-3 h-auto w-full overflow-visible"
        role="img"
        aria-label={`Grafik ${title}`}
      >
        {yTicks.map((tick, i) => {
          const y = yAt(tick);
          return (
            <g key={i}>
              <line
                x1={padL}
                x2={width - padR}
                y1={y}
                y2={y}
                stroke="#e4ebe7"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[#647b73] font-mono text-[10px] tabular-nums"
              >
                {tick.toFixed(0)}
              </text>
            </g>
          );
        })}

        {refY !== null && referenceLine && (
          <g>
            <line
              x1={padL}
              x2={width - padR}
              y1={refY}
              y2={refY}
              stroke={referenceLine.color ?? '#8a5a2b'}
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
            <text
              x={referenceLine.labelAlign === 'start' ? padL + 6 : width - padR}
              y={refY - 5}
              textAnchor={referenceLine.labelAlign ?? 'end'}
              fill={referenceLine.color ?? '#8a5a2b'}
              className="text-[10px] font-semibold"
            >
              {referenceLine.label}
            </text>
          </g>
        )}

        {variant === 'bar'
          ? points.map((pt, i) => {
              if (pt.value === null) return null;
              const x = xAt(i) - barWidth / 2;
              const y = yAt(pt.value);
              const barH = Math.max(0, padT + innerH - y);
              return (
                <rect
                  key={i}
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barH}
                  rx="3"
                  fill={color}
                  opacity={hoveredIdx === i ? 1 : 0.78}
                />
              );
            })
          : (
            <>
              {actualSegments.map((d, i) => (
                <path
                  key={`a-${i}`}
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
              {forecastSegments.map((d, i) => (
                <path
                  key={`f-${i}`}
                  d={d}
                  fill="none"
                  stroke="#8a5a2b"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
            </>
          )}

        {points.map((pt, i) => {
          const isHovered = hoveredIdx === i;
          const showLabel =
            points.length <= 7 ||
            i === 0 ||
            i === points.length - 1 ||
            i % Math.ceil(points.length / 5) === 0;
          return (
            <g
              key={i}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={xAt(i) - innerW / Math.max(points.length * 2, 4)}
                y={padT}
                width={innerW / Math.max(points.length, 2)}
                height={innerH}
                fill="transparent"
              />
              {variant === 'line' && pt.value !== null && (
                <circle
                  cx={xAt(i)}
                  cy={yAt(pt.value)}
                  r={isHovered ? 4.5 : pt.forecast ? 3 : 2.5}
                  fill="#ffffff"
                  stroke={pt.forecast ? '#8a5a2b' : color}
                  strokeWidth="2"
                />
              )}
              {showLabel && (
                <text
                  x={xAt(i)}
                  y={height - 10}
                  textAnchor="middle"
                  className="fill-[#647b73] font-mono text-[10px] tabular-nums"
                >
                  {pt.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {footnote && (
        <p className="mt-2 text-xs text-[#647b73]">{footnote}</p>
      )}
    </div>
  );
}
