import { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Event, Analysis } from '../../services/api';
import { axis, tooltip } from '../../utils/chartStyle';
import { calculateRunMetrics } from '../../utils/runMetrics';

interface Props {
  runA: { event: Event; analysis: Analysis; runId: string; label: string };
  runB: { event: Event; analysis: Analysis; runId: string; label: string };
}

export default function TopKComparison({ runA, runB }: Props) {
  const metricsA = useMemo(() => calculateRunMetrics(runA.event, runA.analysis), [runA]);
  const metricsB = useMemo(() => calculateRunMetrics(runB.event, runB.analysis), [runB]);

  const data = [
    {
      category: 'Top-1',
      [runA.label]: metricsA.top1Probability ? metricsA.top1Probability * 100 : 0,
      [runB.label]: metricsB.top1Probability ? metricsB.top1Probability * 100 : 0,
    },
    {
      category: 'Top-5',
      [runA.label]: metricsA.top5Probability ? metricsA.top5Probability * 100 : 0,
      [runB.label]: metricsB.top5Probability ? metricsB.top5Probability * 100 : 0,
    },
    {
      category: 'Top-10',
      [runA.label]: metricsA.top10Probability ? metricsA.top10Probability * 100 : 0,
      [runB.label]: metricsB.top10Probability ? metricsB.top10Probability * 100 : 0,
    },
  ];

  if (!metricsA.top1Probability && !metricsB.top1Probability) {
    return null;
  }

  return (
    <div className="card">
      <h3 className="font-semibold text-heading">Share of the most likely outcomes</h3>
      <p className="text-xs text-dark-text-muted mt-0.5 mb-4">
        How much of each run its 1, 5 and 10 most likely outcomes cover.
      </p>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 4, right: 4, left: -8, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="category" {...axis} />
          <YAxis {...axis} axisLine={false} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
          <Tooltip {...tooltip} formatter={(value: number, name) => [`${value.toFixed(3)}%`, name]} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} formatter={(v) => <span className="text-dark-text-muted">{v}</span>} />
          <Bar dataKey={runA.label} fill="var(--chart-1)" radius={[4, 4, 0, 0]} barSize={28} />
          <Bar dataKey={runB.label} fill="var(--chart-2)" radius={[4, 4, 0, 0]} barSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
