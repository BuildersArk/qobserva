import { ReactNode } from 'react';
import { quantile } from '../../utils/median';
import { TimeBucket } from '../../utils/timeBuckets';

/** Charts for paper: plain SVG, one hue, and a label on everything, since there is no hover and maybe no colour. */

const WIDTH = 700;
const INK = 'var(--chart-text)';
const SOFT = 'var(--chart-axis)';
const GRID = 'var(--chart-grid)';
const MAIN = 'var(--chart-1)';
const BAD = 'var(--chart-error)';
const DOTS = 60; // with more runs than this, the range alone is clearer

const short = (text: string, n: number) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);

export function Legend({ items }: { items: Array<[string, string]> }) {
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-dark-text-muted mt-1">
      {items.map(([label, color]) => (
        <span key={label} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />{label}</span>
      ))}
    </p>
  );
}

export function ChartTitle({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <h3 className="text-xs font-semibold text-heading mb-1.5">
      {children}{note && <span className="font-normal text-dark-text-muted"> {note}</span>}
    </h3>
  );
}

export interface Point { mid: number; low?: number; high?: number }

/** One figure over time. Empty days, weeks or months are bridged with a dashed line, not invented. */
export function TrendChart({ title, note, buckets, points, format, domain, width = 340, height = 118 }: {
  title: string; note?: string; buckets: TimeBucket[]; points: Array<Point | null>; format: (v: number) => string; domain: [number, number]; width?: number; height?: number;
}) {
  const [left, top] = [46, 8];
  const [lo, hi] = domain;
  const slot = (width - left - 10) / buckets.length;
  const x = (i: number) => left + slot * (i + 0.5);
  const y = (v: number) => top + (height - top) * (1 - (v - lo) / (hi - lo));
  const filled = points.flatMap((p, i) => (p ? [{ ...p, i }] : []));
  const every = Math.ceil(buckets.length / Math.max(2, Math.floor((width - left) / 62)));
  return (
    <figure className="report-keep">
      <ChartTitle note={note}>{title}</ChartTitle>
      <svg viewBox={`0 0 ${width} ${height + 20}`} className="w-full" role="img" aria-label={`${title}: ${filled.map((p) => `${buckets[p.i].label} ${format(p.mid)}`).join(', ')}`}>
        {[lo, (lo + hi) / 2, hi].map((v) => (
          <g key={v}>
            <line x1={left} x2={width} y1={y(v)} y2={y(v)} stroke={GRID} />
            <text x={left - 6} y={y(v) + 3.5} textAnchor="end" fontSize={10} fill={SOFT}>{format(v)}</text>
          </g>
        ))}
        {filled.map((p) => p.low !== undefined && p.high !== undefined && p.high > p.low && (
          <rect key={p.i} x={x(p.i) - Math.min(slot * 0.3, 6)} width={Math.min(slot * 0.6, 12)} y={y(p.high)} height={y(p.low) - y(p.high)} rx={2} fill={MAIN} opacity={0.22} />
        ))}
        {filled.slice(1).map((p, k) => {
          const from = filled[k];
          return <line key={p.i} x1={x(from.i)} y1={y(from.mid)} x2={x(p.i)} y2={y(p.mid)} stroke={MAIN} strokeWidth={2} strokeDasharray={p.i - from.i > 1 ? '3 4' : undefined} opacity={p.i - from.i > 1 ? 0.6 : 1} />;
        })}
        {filled.map((p) => <circle key={p.i} cx={x(p.i)} cy={y(p.mid)} r={buckets.length > 20 ? 2.5 : 3.5} fill={MAIN} stroke="#fff" strokeWidth={1} />)}
        {buckets.map((b, i) => i % every === 0 && <text key={b.start} x={x(i)} y={height + 15} textAnchor="middle" fontSize={10} fill={SOFT}>{b.label}</text>)}
      </svg>
    </figure>
  );
}

/** How the runs of each group are spread: each run a dot, the middle half a bar, the median a line. */
export function SpreadChart({ title, note, groups, format, domain, ticks, log }: {
  title: string; note?: string; groups: Array<{ name: string; values: number[] }>; format: (v: number) => string; domain: [number, number]; ticks: number[]; log?: boolean;
}) {
  const [left, right, row] = [150, 74, 24];
  const at = (v: number) => (log ? Math.log10(v) : v);
  const x = (v: number) => left + (WIDTH - left - right) * ((at(v) - at(domain[0])) / (at(domain[1]) - at(domain[0])));
  const bottom = 16 + groups.length * row;
  return (
    <figure className="report-keep">
      <ChartTitle note={note}>{title}</ChartTitle>
      <svg viewBox={`0 0 ${WIDTH} ${bottom + 18}`} className="w-full" role="img" aria-label={`${title}: ${groups.map((g) => `${g.name} median ${format(quantile(g.values, 0.5)!)}`).join(', ')}`}>
        <text x={WIDTH} y={10} textAnchor="end" fontSize={10} fill={SOFT}>Median</text>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={16} y2={bottom} stroke={GRID} />
            <text x={x(t)} y={bottom + 14} textAnchor="middle" fontSize={10} fill={SOFT}>{format(t)}</text>
          </g>
        ))}
        {groups.map((g, i) => {
          const y = 16 + row * (i + 0.5);
          const [q1, mid, q3] = [0.25, 0.5, 0.75].map((q) => quantile(g.values, q)!);
          const [min, max] = [quantile(g.values, 0)!, quantile(g.values, 1)!];
          return (
            <g key={g.name}>
              <text x={0} y={y + 4} fontSize={11} fontWeight={500} fill={INK}>{short(g.name, 22)}<tspan fontWeight={400} fill={SOFT}> ({g.values.length.toLocaleString()})</tspan></text>
              <line x1={x(min)} x2={x(max)} y1={y} y2={y} stroke={MAIN} opacity={0.35} />
              <rect x={x(q1)} width={Math.max(x(q3) - x(q1), 0)} y={y - 7} height={14} rx={2} fill={MAIN} opacity={0.2} />
              {g.values.length <= DOTS && g.values.map((v, k) => <circle key={k} cx={x(v)} cy={y + ((k * 5) % 9) - 4} r={2.2} fill={MAIN} opacity={0.45} />)}
              <line x1={x(mid)} x2={x(mid)} y1={y - 9} y2={y + 9} stroke={INK} strokeWidth={2} />
              <text x={WIDTH} y={y + 4} textAnchor="end" fontSize={11} fill={INK}>{format(mid)}</text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/** Counts per row and day, week or month. The number is in the cell, so it also works without colour. */
export function TimeGrid({ title, note, buckets, rows, bad, left = 190 }: { left?: number; title?: string; note?: string; buckets: TimeBucket[]; rows: Array<{ name: string; counts: number[] }>; bad?: boolean }) {
  const row = 22;
  const slot = (WIDTH - left) / buckets.length;
  const top = rows.reduce((m, r) => r.counts.reduce((a, b) => Math.max(a, b), m), 1);
  const every = Math.ceil(56 / slot);
  const bottom = rows.length * row;
  return (
    <figure className="report-keep">
      {title && <ChartTitle note={note}>{title}</ChartTitle>}
      <svg viewBox={`0 0 ${WIDTH} ${bottom + 18}`} className="w-full" role="img" aria-label={rows.map((r) => `${r.name}: ${r.counts.reduce((a, b) => a + b, 0)}`).join(', ')}>
        {rows.map((r, i) => (
          <g key={r.name}>
            <text x={0} y={row * i + 15} fontSize={11} fontWeight={500} fill={INK}>{short(r.name, Math.floor(left / 6.2))}</text>
            {r.counts.map((n, k) => {
              const share = n / top;
              return (
                <g key={k}>
                  <rect x={left + slot * k + 1} y={row * i + 1} width={Math.max(slot - 2, 1)} height={row - 2} rx={2} fill={n ? (bad ? BAD : MAIN) : GRID} opacity={n ? 0.15 + 0.85 * share : 0.5} />
                  {n > 0 && slot >= 18 && <text x={left + slot * (k + 0.5)} y={row * i + 15} textAnchor="middle" fontSize={10} fill={share > 0.55 ? '#fff' : INK}>{n.toLocaleString()}</text>}
                </g>
              );
            })}
          </g>
        ))}
        {buckets.map((b, k) => k % every === 0 && <text key={b.start} x={Math.min(left + slot * (k + 0.5), WIDTH - 24)} y={bottom + 14} textAnchor="middle" fontSize={10} fill={SOFT}>{b.label}</text>)}
      </svg>
    </figure>
  );
}

/** Completed and failed runs per row, as counts. */
export function CompletedBars({ rows }: { rows: Array<{ name: string; runs: number; completed: number }> }) {
  const [left, right, row] = [190, 100, 22];
  const top = rows.reduce((m, r) => Math.max(m, r.runs), 1);
  const scale = (WIDTH - left - right) / top;
  return (
    <figure className="report-keep">
      <svg viewBox={`0 0 ${WIDTH} ${rows.length * row}`} className="w-full" role="img" aria-label={rows.map((r) => `${r.name}: ${r.completed} of ${r.runs} completed`).join(', ')}>
        {rows.map((r, i) => {
          const done = r.completed * scale;
          const gap = r.completed > 0 && r.completed < r.runs ? 1.5 : 0;
          return (
            <g key={r.name}>
              <text x={0} y={row * i + 15} fontSize={11} fontWeight={500} fill={INK}>{short(r.name, 32)}</text>
              <rect x={left} y={row * i + 4} width={done} height={13} rx={2} fill={MAIN} />
              <rect x={left + done + gap} y={row * i + 4} width={Math.max((r.runs - r.completed) * scale - gap, 0)} height={13} rx={2} fill={BAD} />
              <text x={left + r.runs * scale + 8} y={row * i + 15} fontSize={11} fill={SOFT}>{r.completed.toLocaleString()} of {r.runs.toLocaleString()}</text>
            </g>
          );
        })}
      </svg>
      <Legend items={[['Completed', MAIN], ['Not completed', BAD]]} />
    </figure>
  );
}

export function Histogram({ title, note, bins }: { title: string; note?: string; bins: Array<{ label: string; count: number }> }) {
  const height = 110;
  const slot = WIDTH / bins.length;
  const top = bins.reduce((m, b) => Math.max(m, b.count), 1);
  return (
    <figure className="report-keep">
      <ChartTitle note={note}>{title}</ChartTitle>
      <svg viewBox={`0 0 ${WIDTH} ${height + 18}`} className="w-full" role="img" aria-label={bins.map((b) => `${b.label}: ${b.count}`).join(', ')}>
        <line x1={0} x2={WIDTH} y1={height} y2={height} stroke={GRID} />
        {bins.map((b, i) => {
          const h = (b.count / top) * (height - 18);
          return (
            <g key={b.label}>
              <rect x={slot * i + 4} width={slot - 8} y={height - h} height={h} rx={2} fill={MAIN} />
              {b.count > 0 && <text x={slot * (i + 0.5)} y={height - h - 5} textAnchor="middle" fontSize={10} fill={INK}>{b.count.toLocaleString()}</text>}
              <text x={slot * (i + 0.5)} y={height + 14} textAnchor="middle" fontSize={10} fill={SOFT}>{b.label}</text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/** One dot per run; `mark` is the run the report is about. */
export function DotChart({ dots, xLabel, xTicks, xDomain, yTicks, yDomain, format, line, mark }: {
  dots: Array<{ x: number; y: number }>; xLabel?: string; xTicks: Array<[number, string]>; xDomain: [number, number]; yTicks: number[]; yDomain: [number, number];
  format: (v: number) => string; line?: { y: number; label: string }; mark?: { x: number; y: number; label: string };
}) {
  const [left, height, top] = [50, 170, 14];
  const x = (v: number) => left + 10 + (WIDTH - left - 24) * ((v - xDomain[0]) / (xDomain[1] - xDomain[0]));
  const y = (v: number) => top + (height - top) * (1 - (v - yDomain[0]) / (yDomain[1] - yDomain[0]));
  const faint = dots.length > 300 ? 0.2 : 0.45;
  const end = mark && x(mark.x) > WIDTH / 2;
  return (
    <figure className="report-keep">
      <svg viewBox={`0 0 ${WIDTH} ${height + (xLabel ? 34 : 20)}`} className="w-full" role="img" aria-label={`${dots.length} runs`}>
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={left} x2={WIDTH} y1={y(t)} y2={y(t)} stroke={GRID} />
            <text x={left - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10} fill={SOFT}>{format(t)}</text>
          </g>
        ))}
        {xTicks.map(([t, label]) => <text key={t} x={x(t)} y={height + 16} textAnchor="middle" fontSize={10} fill={SOFT}>{label}</text>)}
        {xLabel && <text x={(left + WIDTH) / 2} y={height + 31} textAnchor="middle" fontSize={10} fill={SOFT}>{xLabel}</text>}
        {line && (
          <>
            <line x1={left} x2={WIDTH} y1={y(line.y)} y2={y(line.y)} stroke={INK} strokeDasharray="4 4" opacity={0.6} />
            <text x={left + 4} y={y(line.y) + 13} fontSize={10} fill={INK}>{line.label}</text>
          </>
        )}
        {dots.map((d, i) => <circle key={i} cx={x(d.x)} cy={y(d.y)} r={3.2} fill={MAIN} opacity={faint} />)}
        {mark && (
          <>
            <circle cx={x(mark.x)} cy={y(mark.y)} r={5.5} fill={MAIN} stroke={INK} strokeWidth={2} />
            <text x={x(mark.x) + (end ? -11 : 11)} y={y(mark.y) + (y(mark.y) < top + 12 ? 14 : -6)} textAnchor={end ? 'end' : 'start'} fontSize={11} fontWeight={600} fill={INK}>{mark.label}</text>
          </>
        )}
      </svg>
    </figure>
  );
}
