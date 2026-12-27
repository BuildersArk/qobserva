import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { axis, tooltip } from '../../utils/chartStyle';

export interface OutcomeSeries {
  name: string;
  color: string;
  shares: Record<string, number>;
}

const MAX_OUTCOMES = 16;

/** The same outcomes side by side for several runs, as shares so that different shot counts compare. */
export default function OutcomeOverlay({ series }: { series: OutcomeSeries[] }) {
  const best = new Map<string, number>();
  series.forEach((s) => Object.entries(s.shares).forEach(([outcome, share]) => best.set(outcome, Math.max(best.get(outcome) ?? 0, share))));
  const shown = [...best].sort((a, b) => b[1] - a[1]).slice(0, MAX_OUTCOMES).map(([outcome]) => outcome).sort();
  // Series are keyed by position: names can contain dots, which Recharts would read as a path.
  const data = shown.map((outcome) => ({ outcome, ...Object.fromEntries(series.map((s, i) => [`s${i}`, (s.shares[outcome] ?? 0) * 100])) }));
  const slanted = shown.reduce((sum, outcome) => sum + outcome.length + 1, 0) > 60;
  const wide = shown.length * series.length <= 16; // few bars: keep them slim and side by side
  return (
    <>
      <ResponsiveContainer width="100%" height={slanted ? 340 : 280}>
        <BarChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barGap={2} barCategoryGap="20%">
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="outcome" {...axis} interval={0} {...(slanted ? { angle: -45, textAnchor: 'end', height: 90 } : {})} />
          <YAxis {...axis} axisLine={false} tickFormatter={(v) => `${v}%`} />
          <Tooltip {...tooltip} formatter={(value, name) => [`${Number(value).toFixed(1)}%`, name]} />
          {series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} formatter={(v) => <span className="text-dark-text-muted">{v}</span>} />}
          {series.map((s, i) => <Bar key={s.name} dataKey={`s${i}`} name={s.name} fill={s.color} radius={[4, 4, 0, 0]} barSize={wide ? 32 : undefined} isAnimationActive={false} />)}
        </BarChart>
      </ResponsiveContainer>
      {best.size > shown.length && <p className="text-xs text-dark-text-muted mt-2">The {shown.length} most likely of {best.size.toLocaleString()} outcomes.</p>}
    </>
  );
}
