import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface Props {
  counts: Record<string, number>;
  /** Series name in the tooltip; the defaults describe measurement counts. */
  valueName?: string;
  formatValue?: (value: number) => string;
  /** Also list the outcomes beside the chart. */
  table?: boolean;
}

export default function CountsChart({
  counts,
  valueName = 'Count',
  formatValue = (value: number) => value.toLocaleString(),
  table = false,
}: Props) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const data = Object.entries(counts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 20)
    .map(([bitstring, count]) => ({ bitstring, count }));

  if (data.length === 0) {
    return <div className="text-center py-12 text-dark-text-muted">No counts available</div>;
  }

  const slanted = data.length * data[0].bitstring.length > 50;
  const axis = { stroke: 'var(--chart-grid)', tickLine: false };
  const tick = { fill: 'var(--chart-axis)', fontSize: 11 };
  const showShare = valueName === 'Count';

  const chart = (
    <ResponsiveContainer width="100%" height={slanted ? 340 : 280}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis
          dataKey="bitstring"
          {...axis}
          interval={0}
          tick={tick}
          {...(slanted ? { angle: -45, textAnchor: 'end', height: 90 } : {})}
        />
        <YAxis {...axis} axisLine={false} tick={tick} />
        <Tooltip
          cursor={{ fill: 'var(--chart-grid)', opacity: 0.5 }}
          contentStyle={{ backgroundColor: 'var(--chart-tooltip)', border: '1px solid var(--chart-grid)', borderRadius: 8, fontSize: 12 }}
          labelStyle={{ color: 'var(--chart-text)', fontWeight: 600 }}
          itemStyle={{ color: 'var(--chart-text)' }}
          formatter={(value: number) => [formatValue(value), valueName]}
        />
        <Bar dataKey="count" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={40} />
      </BarChart>
    </ResponsiveContainer>
  );
  if (!table) return chart;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 min-w-0">{chart}</div>
      <div className="max-h-[340px] overflow-y-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-dark-surface">
            <tr className="text-xs text-dark-text-muted border-b border-dark-border">
              <th className="text-left font-medium py-1.5">Outcome</th>
              <th className="text-right font-medium">{valueName}</th>
              {showShare && <th className="text-right font-medium pr-2">Share</th>}
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.bitstring} className="border-b border-dark-border/60 last:border-0">
                <td className="font-mono text-xs py-1.5 break-all">{d.bitstring}</td>
                <td className="text-right tabular-nums">{formatValue(d.count)}</td>
                {showShare && (
                  <td className="text-right tabular-nums text-dark-text-muted pr-2">{((d.count / total) * 100).toFixed(1)}%</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
