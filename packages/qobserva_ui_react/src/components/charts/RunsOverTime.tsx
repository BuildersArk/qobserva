import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Run } from '../../services/api';
import { axis } from '../../utils/chartStyle';
import { toTimeBuckets } from '../../utils/timeBuckets';

interface Bucket {
  label: string;
  title: string;
  success: number;
  failed: number;
  other: number;
  total: number;
  rate: number | null; // null when nothing ran, so the line does not drop to zero
}

function toBuckets(runs: Run[]): { unit: string; buckets: Bucket[] } {
  const { unit, buckets } = toTimeBuckets(runs);
  return {
    unit,
    buckets: buckets.map(({ label, title, runs: inside }) => {
      const success = inside.filter((r) => r.status === 'success').length;
      const failed = inside.filter((r) => r.status === 'failed').length;
      const total = inside.length;
      return { label, title, success, failed, other: total - success - failed, total, rate: total ? (success / total) * 100 : null };
    }),
  };
}

const SERIES = [
  { key: 'success', name: 'Success', color: 'var(--chart-success)' },
  { key: 'failed', name: 'Failed', color: 'var(--chart-error)' },
  { key: 'other', name: 'Other', color: 'var(--chart-neutral)' },
] as const;

function BucketTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: Bucket }> }) {
  if (!active || !payload?.length) return null;
  const b = payload[0].payload;
  return (
    <div className="bg-dark-raised border border-dark-border rounded-lg px-3 py-2 shadow-pop text-xs space-y-1 min-w-[9rem]">
      <p className="font-medium text-heading">{b.title}</p>
      {SERIES.filter((s) => s.key !== 'other' || b.other > 0).map((s) => (
        <p key={s.key} className="flex items-center gap-2 text-dark-text-muted">
          <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} />
          {s.name}<span className="ml-auto text-dark-text tabular-nums">{b[s.key]}</span>
        </p>
      ))}
      <p className="flex text-dark-text-muted border-t border-dark-border pt-1">
        Success rate<span className="ml-auto text-dark-text tabular-nums">{b.rate === null ? 'no runs' : `${b.rate.toFixed(1)}%`}</span>
      </p>
    </div>
  );
}

export default function RunsOverTime({ runs }: { runs: Run[] }) {
  const [view, setView] = useState<'runs' | 'rate'>('runs');
  const { unit, buckets } = useMemo(() => toBuckets(runs), [runs]);
  const shown = SERIES.filter((s) => s.key !== 'other' || buckets.some((b) => b.other > 0));

  return (
    <div className="card h-full">
      <div className="flex items-center justify-between gap-4 mb-4">
        <div>
          <h3 className="font-semibold text-heading">{view === 'runs' ? 'Runs over time' : 'Success rate over time'}</h3>
          <p className="text-xs text-dark-text-muted mt-0.5">By {unit}</p>
        </div>
        <div className="flex items-center gap-4">
          {view === 'runs' && (
            <div className="flex gap-3 text-xs text-dark-text-muted">
              {shown.map((s) => (
                <span key={s.key} className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} />{s.name}
                </span>
              ))}
            </div>
          )}
          <div className="flex rounded-lg bg-dark-raised p-0.5 text-xs" role="group" aria-label="Chart shows">
            {(['runs', 'rate'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${view === v ? 'bg-dark-surface text-heading shadow-card' : 'text-dark-text-muted hover:text-dark-text'}`}
              >
                {v === 'runs' ? 'Runs' : 'Success rate'}
              </button>
            ))}
          </div>
        </div>
      </div>
      {buckets.length === 0 ? (
        <div className="text-center py-12 text-dark-text-muted">No data available</div>
      ) : (
        <ResponsiveContainer width="100%" height={300}>
          {view === 'runs' ? (
            <BarChart data={buckets} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis dataKey="label" {...axis} minTickGap={16} />
              <YAxis {...axis} axisLine={false} allowDecimals={false} />
              <Tooltip content={<BucketTooltip />} cursor={{ fill: 'var(--chart-grid)', opacity: 0.5 }} />
              {shown.map((s) => (
                <Bar key={s.key} dataKey={s.key} name={s.name} stackId="runs" fill={s.color} stroke="rgb(var(--surface))" strokeWidth={1} maxBarSize={24} radius={2} />
              ))}
            </BarChart>
          ) : (
            <LineChart data={buckets} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis dataKey="label" {...axis} minTickGap={16} />
              <YAxis {...axis} axisLine={false} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v) => `${v}%`} />
              <Tooltip content={<BucketTooltip />} cursor={{ stroke: 'var(--chart-axis)' }} />
              <Line dataKey="rate" name="Success rate" type="linear" connectNulls stroke="var(--chart-1)" strokeWidth={2}
                dot={{ r: 4, fill: 'var(--chart-1)', stroke: 'rgb(var(--surface))', strokeWidth: 2 }} isAnimationActive={false} />
            </LineChart>
          )}
        </ResponsiveContainer>
      )}
    </div>
  );
}
