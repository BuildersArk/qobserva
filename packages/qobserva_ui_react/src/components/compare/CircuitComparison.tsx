import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Event } from '../../services/api';
import { axis, tooltip } from '../../utils/chartStyle';
import { drawableCircuit } from '../../utils/circuit';
import CircuitDiagram from '../runDetails/CircuitDiagram';
import CodeBlock from '../runDetails/CodeBlock';
import { gateCounts } from '../../utils/gateNames';

function RunCircuit({ event, name, color }: { event: Event; name: string; color: string }) {
  const text = event.program?.circuit;
  const circuit = useMemo(() => drawableCircuit(text), [text]);
  return (
    <div className="min-w-0">
      <h4 className="flex items-center gap-2 text-sm font-medium text-heading mb-2">
        <span className="h-2 w-2 rounded-full" style={{ background: color }} />{name}
      </h4>
      {circuit ? <CircuitDiagram circuit={circuit} />
        : text?.diagram ? <CodeBlock text={text.diagram.text} />
        : <p className="text-sm text-dark-text-muted">{text?.diagram_omitted ? `No diagram: ${text.diagram_omitted}.` : 'No circuit was recorded with this run.'}</p>}
    </div>
  );
}

export function CircuitComparison({ runs, note }: { runs: Array<{ name: string; color: string; event: Event }>; note?: string }) {
  if (!runs.some((r) => r.event.program?.circuit)) return null;
  return (
    <div className="card">
      <h3 className="font-semibold text-heading">Circuits</h3>
      {note && <p className="text-xs text-dark-text-muted mt-0.5">{note}</p>}
      <div className="space-y-6 mt-4">{runs.map((r) => <RunCircuit key={r.name} {...r} />)}</div>
    </div>
  );
}

export function GateComparison({ a, b }: { a: Event; b: Event }) {
  const gatesA = gateCounts(a.program?.circuit_metrics?.gate_counts);
  const gatesB = gateCounts(b.program?.circuit_metrics?.gate_counts);
  const names = [...new Set([...Object.keys(gatesA), ...Object.keys(gatesB)])]
    .sort((x, y) => Math.max(gatesB[y] ?? 0, gatesA[y] ?? 0) - Math.max(gatesB[x] ?? 0, gatesA[x] ?? 0)).slice(0, 12);
  if (names.length === 0) return null;
  return (
    <div className="card">
      <h3 className="font-semibold text-heading">Gates used</h3>
      <p className="text-xs text-dark-text-muted mt-0.5 mb-4">How many of each gate, as named by each SDK.</p>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={names.map((gate) => ({ gate, a: gatesA[gate] ?? 0, b: gatesB[gate] ?? 0 }))} margin={{ top: 4, right: 4, left: -20, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="gate" {...axis} interval={0} />
          <YAxis {...axis} axisLine={false} allowDecimals={false} />
          <Tooltip {...tooltip} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} formatter={(v) => <span className="text-dark-text-muted">{v}</span>} />
          <Bar dataKey="a" name="Run A" fill="var(--chart-1)" radius={[4, 4, 0, 0]} barSize={names.length <= 5 ? 28 : undefined} isAnimationActive={false} />
          <Bar dataKey="b" name="Run B" fill="var(--chart-2)" radius={[4, 4, 0, 0]} barSize={names.length <= 5 ? 28 : undefined} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
