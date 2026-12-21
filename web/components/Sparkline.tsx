import type { DailyPoint } from '@/lib/types';

interface Props {
  points: DailyPoint[];
  value: (p: DailyPoint) => number | null;
  format: (n: number) => string;
  /** Dates to shade, e.g. the "last 7 days" window. */
  highlight?: { from: string; to: string } | null;
  tone?: 'neutral' | 'critical' | 'warning';
  width?: number;
  height?: number;
  label: string;
  showRange?: boolean;
  /** Fixed y-domain, so several sparklines can share one scale. */
  domain?: [number, number];
}

/**
 * Small single-series line. Pass `domain` to share one y-scale across rows;
 * otherwise each line is scaled to its own min/max.
 * Gaps (null values) break the line rather than being interpolated.
 */
export function Sparkline({ points, value, format, highlight, tone = 'neutral', width = 160, height = 36, label, showRange = false, domain }: Props) {
  const pad = 3;
  const vals = points.map(value);
  const known = vals.filter((v): v is number => v !== null);
  if (known.length < 2) return <span className="muted">not enough data</span>;

  const min = domain ? domain[0] : Math.min(...known);
  const max = domain ? domain[1] : Math.max(...known);
  const span = max - min || 1;
  const step = (width - pad * 2) / Math.max(points.length - 1, 1);
  const x = (i: number) => pad + i * step;
  const y = (v: number) => height - pad - ((v - min) / span) * (height - pad * 2);

  // Build path segments, breaking at nulls.
  let d = '';
  let pen = false;
  vals.forEach((v, i) => {
    if (v === null) return void (pen = false);
    d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    pen = true;
  });

  const hiStart = highlight ? points.findIndex((p) => p.date >= highlight.from) : -1;
  const hiEnd = highlight ? points.map((p) => p.date <= highlight.to).lastIndexOf(true) : -1;

  return (
    <figure className="spark">
      <svg width={width} height={height} role="img" aria-label={`${label}: from ${format(known[0])} to ${format(known[known.length - 1])}, range ${format(min)}–${format(max)}`}>
        {hiStart >= 0 && hiEnd >= hiStart && (
          <rect className="spark-window" x={x(hiStart) - step / 2} y={0} width={(hiEnd - hiStart + 1) * step} height={height} />
        )}
        <path d={d} className={`spark-line tone-${tone}`} />
        {vals.map((v, i) =>
          v === null ? null : (
            <g key={points[i].date} className="spark-hit">
              <rect x={x(i) - step / 2} y={0} width={step} height={height} fill="transparent" />
              <circle cx={x(i)} cy={y(v)} r={4} className={`tone-${tone}`} />
              <title>{`${points[i].date}: ${format(v)}`}</title>
            </g>
          ),
        )}
      </svg>
      {showRange && (
        <figcaption className="muted small">
          {format(min)} – {format(max)}
        </figcaption>
      )}
    </figure>
  );
}
