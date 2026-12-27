import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Run } from '../../services/api';
import { axis, tooltip } from '../../utils/chartStyle';
import { toTimeBuckets } from '../../utils/timeBuckets';

// A provider keeps its colour whatever the filters show.
const PROVIDERS: Array<[string, RegExp, string]> = [
  ['ibm', /ibm/, 'var(--chart-1)'],
  ['local_sim', /local/, 'var(--chart-2)'],
  ['aws_braket', /braket|aws/, 'var(--chart-3)'],
  ['dwave', /dwave|d-wave/, 'var(--chart-4)'],
  ['google', /google|cirq/, 'var(--chart-5)'],
  ['rigetti', /rigetti/, 'var(--chart-6)'],
];
const family = (provider: string) => PROVIDERS.find(([, pattern]) => pattern.test(provider.toLowerCase()))?.[0] ?? 'other';

interface Props {
  runs: Run[];
  onSelect: (period: { startDate: string; endDate: string }) => void;
}

export default function ProviderRuns({ runs, onSelect }: Props) {
  const { unit, data, shown } = useMemo(() => {
    const { unit, buckets } = toTimeBuckets(runs);
    const present = new Set(runs.map((r) => family(r.provider)));
    return {
      unit,
      shown: [...PROVIDERS.map(([name, , color]) => ({ name, color })), { name: 'other', color: 'var(--chart-neutral)' }].filter((p) => present.has(p.name)),
      data: buckets.map((b) => {
        const row: Record<string, string | number> = { label: b.label, title: b.title, startDate: b.start, endDate: b.end };
        b.runs.forEach((r) => { row[family(r.provider)] = Number(row[family(r.provider)] ?? 0) + 1; });
        return row;
      }),
    };
  }, [runs]);

  return (
    <div className="card">
      <h3 className="font-semibold text-heading">Runs by provider</h3>
      <p className="text-xs text-dark-text-muted mt-0.5 mb-4">By {unit}. Click a bar to open its runs.</p>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart
          data={data}
          margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
          onClick={(state) => {
            const row = state?.activePayload?.[0]?.payload;
            if (row) onSelect({ startDate: row.startDate, endDate: row.endDate });
          }}
          style={{ cursor: 'pointer' }}
        >
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="label" {...axis} minTickGap={16} />
          <YAxis {...axis} axisLine={false} allowDecimals={false} />
          <Tooltip {...tooltip} labelFormatter={(_, payload) => payload?.[0]?.payload.title} />
          {shown.length > 1 && <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 12 }} formatter={(v) => <span className="text-dark-text-muted">{v}</span>} />}
          {shown.map((p) => (
            <Bar key={p.name} dataKey={p.name} stackId="runs" fill={p.color} stroke="rgb(var(--surface))" strokeWidth={1} maxBarSize={24} radius={2} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
