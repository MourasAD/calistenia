/** Gráficos SVG livianos (sin librerías, funcionan sin conexión). */
import { formatDuration } from '../lib/dates';

interface Series {
  name: string;
  values: (number | null)[];
  color: string;
  dashed?: boolean;
}

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

export function LineChart({ labels, series, isTime = false, height = 180 }: { labels: string[]; series: Series[]; isTime?: boolean; height?: number }) {
  const W = 340;
  const H = height;
  const pad = { l: 34, r: 10, t: 10, b: 24 };
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const max = niceMax(Math.max(1, ...all));
  const n = labels.length;
  const x = (i: number) => pad.l + (n <= 1 ? (W - pad.l - pad.r) / 2 : (i * (W - pad.l - pad.r)) / (n - 1));
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const ticks = Number.isInteger(max / 2) ? [0, max / 2, max] : [0, max];
  const fmt = (v: number) => (isTime ? formatDuration(v) : String(Math.round(v)));
  const labelEvery = Math.max(1, Math.ceil(n / 6));

  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Evolución">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth="1" />
            <text x={pad.l - 6} y={y(t) + 3} textAnchor="end">{fmt(t)}</text>
          </g>
        ))}
        {labels.map((l, i) =>
          i % labelEvery === 0 || i === n - 1 ? (
            <text key={i} x={x(i)} y={H - 6} textAnchor="middle">{l}</text>
          ) : null,
        )}
        {series.map((s) => {
          const pts = s.values.map((v, i) => (v === null ? null : [x(i), y(v)] as const)).filter(Boolean) as (readonly [number, number])[];
          return (
            <g key={s.name}>
              <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dashed ? '5 4' : undefined} strokeLinejoin="round" strokeLinecap="round" />
              {pts.map((p, i) => (
                <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill="var(--bg)" stroke={s.color} strokeWidth="2" />
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function BarChart({ labels, series, height = 160 }: { labels: string[]; series: { name: string; values: number[]; color: string }[]; height?: number }) {
  const W = 340;
  const H = height;
  const pad = { l: 22, r: 6, t: 14, b: 24 };
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const n = labels.length;
  const groupW = (W - pad.l - pad.r) / n;
  const barW = Math.min(16, (groupW - 6) / series.length);
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Sesiones por semana">
        {[0, max].map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--line)" />
            <text x={pad.l - 6} y={y(t) + 3} textAnchor="end">{t}</text>
          </g>
        ))}
        {labels.map((l, i) => {
          const gx = pad.l + i * groupW + (groupW - barW * series.length - 2 * (series.length - 1)) / 2;
          return (
            <g key={i}>
              {series.map((s, j) => {
                const v = s.values[i];
                return (
                  <g key={s.name}>
                    <rect x={gx + j * (barW + 2)} y={y(v)} width={barW} height={Math.max(0, y(0) - y(v))} rx="3" fill={s.color} />
                    {v > 0 && <text x={gx + j * (barW + 2) + barW / 2} y={y(v) - 3} textAnchor="middle">{v}</text>}
                  </g>
                );
              })}
              <text x={pad.l + i * groupW + groupW / 2} y={H - 6} textAnchor="middle">{l}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
