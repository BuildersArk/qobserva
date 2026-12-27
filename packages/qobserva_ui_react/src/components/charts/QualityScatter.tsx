import { useNavigate } from 'react-router-dom';
import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import { Run } from '../../services/api';
import { axis, axisTitle } from '../../utils/chartStyle';

interface Point { x: number; y: number; run: Run }

interface Props {
  runs: Run[];
  title: string;
  metric: string; // the x axis: a key of run.summary.metrics
  xLabel: string;
  formatX: (value: number) => string;
  needs: string; // what a run needs to appear here
}

/** One metric against the share of shots that gave a target outcome. Each dot is a run and opens it. */
export default function QualityScatter({ runs, title, metric, xLabel, formatX, needs }: Props) {
  const navigate = useNavigate();
  const points: Point[] = runs.flatMap((run) => {
    const x = run.summary?.metrics?.[metric];
    const y = run.summary?.metrics?.['qc.quality.success_probability'];
    return x && x > 0 && y !== undefined ? [{ x, y: y * 100, run }] : [];
  });
  return (
    <div className="card">
      <h3 className="font-semibold text-heading">{title}</h3>
      <p className="text-xs text-dark-text-muted mt-0.5 mb-4">Share of shots that gave a target outcome. Click a dot to open its run.</p>
      {points.length === 0 ? (
        <p className="py-16 px-8 text-center text-sm text-dark-text-muted">No runs to show yet. {needs}</p>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <ScatterChart margin={{ top: 8, right: 16, left: -4, bottom: 16 }}>
            <CartesianGrid stroke="var(--chart-grid)" />
            <XAxis type="number" dataKey="x" {...axis} tickFormatter={formatX} label={{ value: xLabel, position: 'insideBottom', offset: -10, ...axisTitle }} />
            <YAxis type="number" dataKey="y" {...axis} axisLine={false} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
            <Tooltip
              cursor={false}
              content={({ active, payload }) => {
                const p = active ? (payload?.[0]?.payload as Point | undefined) : undefined;
                return p ? (
                  <div className="bg-dark-raised border border-dark-border rounded-lg px-3 py-2 shadow-pop text-xs space-y-1">
                    <p className="font-medium text-heading">{p.run.backend_name}</p>
                    <p className="text-dark-text-muted">{p.run.project}</p>
                    <p className="text-dark-text">{xLabel}: {formatX(p.x)}</p>
                    <p className="text-dark-text">On target: {p.y.toFixed(1)}%</p>
                  </div>
                ) : null;
              }}
            />
            <Scatter data={points} fill="var(--chart-1)" stroke="rgb(var(--surface))" strokeWidth={2} style={{ cursor: 'pointer' }}
              onClick={(p: { payload?: Point }) => p.payload && navigate(`/runs/${p.payload.run.run_id}`)} />
          </ScatterChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
