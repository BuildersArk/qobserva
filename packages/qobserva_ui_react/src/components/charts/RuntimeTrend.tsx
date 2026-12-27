import { useMemo } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Run } from '../../services/api';
import { axis, tooltip } from '../../utils/chartStyle';
import { formatDuration } from '../../utils/duration';
import { median } from '../../utils/median';
import { toTimeBuckets } from '../../utils/timeBuckets';

/** Half of the runs were faster. One long cloud job does not move it, as it would an average. */
export default function RuntimeTrend({ runs }: { runs: Run[] }) {
  const { unit, data } = useMemo(() => {
    const timed = runs.filter((r) => (r.summary?.runtime_ms ?? 0) > 0);
    const { unit, buckets } = toTimeBuckets(timed);
    return {
      unit,
      data: buckets.map((b) => ({ label: b.label, title: b.title, count: b.runs.length, runtime: median(b.runs.map((r) => r.summary!.runtime_ms!)) })),
    };
  }, [runs]);

  return (
    <div className="card">
      <h3 className="font-semibold text-heading">Median runtime</h3>
      <p className="text-xs text-dark-text-muted mt-0.5 mb-4">By {unit}. Half of the runs were faster than this.</p>
      {data.length === 0 ? (
        <div className="text-center py-12 text-dark-text-muted">No runtime data available</div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={data} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="label" {...axis} minTickGap={16} />
            <YAxis {...axis} axisLine={false} domain={[0, 'auto']} tickFormatter={formatDuration} width={64} />
            <Tooltip
              {...tooltip}
              cursor={{ stroke: 'var(--chart-axis)' }}
              labelFormatter={(_, payload) => payload?.[0]?.payload.title}
              formatter={(value, _name, item) => [`${formatDuration(Number(value))} (${item.payload.count} run${item.payload.count === 1 ? '' : 's'})`, 'Median']}
            />
            <Line dataKey="runtime" type="linear" connectNulls stroke="var(--chart-1)" strokeWidth={2}
              dot={{ r: 4, fill: 'var(--chart-1)', stroke: 'rgb(var(--surface))', strokeWidth: 2 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
