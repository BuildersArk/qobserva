import { useMemo } from 'react';
import { Event, Analysis, CircuitMetrics } from '../../services/api';
import { formatDuration } from '../../utils/duration';
import { calculateRunMetrics } from '../../utils/runMetrics';
import { knownQueueMs, sampledShots, shotsLabel } from '../../utils/shots';

interface RunData { event: Event; analysis: Analysis }

interface Props {
  runA: RunData;
  runB: RunData;
}

type Better = 'higher' | 'lower' | undefined; // undefined: a change is neither good nor bad

interface Row {
  label: string;
  a?: number | null;
  b?: number | null;
  format: (value: number) => string;
  better?: Better;
  text?: [string, string]; // shown instead of the formatted numbers
  points?: number; // the change is in percentage points, with this many decimals
}

const percent = (digits: number) => (v: number) => `${(v * 100).toFixed(digits)}%`;
const whole = (v: number) => v.toLocaleString();
const gates = (c: CircuitMetrics) => (c.gate_counts ? Object.values(c.gate_counts).reduce((sum, n) => sum + n, 0) : undefined);
const seconds = (v: number) => `${Number(v).toFixed(2)} s`;

function Change({ row }: { row: Row }) {
  if (row.a == null || row.b == null) return <span className="text-dark-text-muted">—</span>;
  const delta = row.b - row.a;
  if (delta === 0) return <span className="text-dark-text-muted">No change</span>;
  const good = row.better && (delta > 0) === (row.better === 'higher');
  const color = row.better === undefined ? 'text-dark-text' : good ? 'text-success' : 'text-error';
  return (
    <span className={color}>
      {delta > 0 ? '+' : '−'}{row.points !== undefined ? `${Math.abs(delta * 100).toFixed(row.points)} points` : row.format(Math.abs(delta))}
      {row.better && <span className="ml-1.5 text-xs">{good ? 'better' : 'worse'}</span>}
    </span>
  );
}

export default function MetricComparison({ runA, runB }: Props) {
  const mA = useMemo(() => calculateRunMetrics(runA.event, runA.analysis), [runA]);
  const mB = useMemo(() => calculateRunMetrics(runB.event, runB.analysis), [runB]);
  const aA = runA.analysis.metrics || {};
  const aB = runB.analysis.metrics || {};
  const exA = runA.event.execution;
  const exB = runB.event.execution;
  const cA = runA.event.program?.circuit_metrics ?? {};
  const cB = runB.event.program?.circuit_metrics ?? {};

  const groups: Array<{ title: string; rows: Row[] }> = [
    {
      title: 'Overview',
      rows: [
        { label: 'Shots', a: sampledShots(exA) || null, b: sampledShots(exB) || null, format: whole, text: [shotsLabel(exA.shots, exA.exact), shotsLabel(exB.shots, exB.exact)] },
        { label: 'Shots on target', a: aA['qc.quality.success_probability'], b: aB['qc.quality.success_probability'], format: percent(1), better: 'higher', points: 1 },
        { label: 'Runtime', a: exA.runtime_ms || null, b: exB.runtime_ms || null, format: formatDuration, better: 'lower' },
        { label: 'Cost', a: aA['qc.cost.estimated_usd'], b: aB['qc.cost.estimated_usd'], format: (v) => `$${v.toFixed(4)}`, better: 'lower' },
      ],
    },
    {
      title: 'Circuit',
      rows: [
        { label: 'Qubits', a: cA.num_qubits, b: cB.num_qubits, format: whole },
        { label: 'Depth', a: cA.depth_post ?? cA.depth_pre, b: cB.depth_post ?? cB.depth_pre, format: whole },
        { label: 'Two-qubit gates', a: cA.two_qubit_gate_count_post ?? cA.two_qubit_gate_count_pre, b: cB.two_qubit_gate_count_post ?? cB.two_qubit_gate_count_pre, format: whole },
        { label: 'Total gates', a: gates(cA), b: gates(cB), format: whole },
      ],
    },
    {
      title: 'Results',
      rows: [
        { label: 'Energy', a: aA['qc.optimization.energy'], b: aB['qc.optimization.energy'], format: (v) => v.toFixed(4) },
        { label: 'Energy standard error', a: aA['qc.optimization.energy_stderr'], b: aB['qc.optimization.energy_stderr'], format: (v) => v.toFixed(4) },
        { label: 'Approximation ratio', a: aA['qc.optimization.approximation_ratio'], b: aB['qc.optimization.approximation_ratio'], format: (v) => v.toFixed(4) },
        { label: 'Entropy', a: aA['qc.quality.shannon_entropy_bits'], b: aB['qc.quality.shannon_entropy_bits'], format: (v) => `${v.toFixed(4)} bits` },
        { label: 'Most likely outcome', a: mA.top1Probability, b: mB.top1Probability, format: percent(3), points: 3 },
        { label: 'Outcomes covering 95%', a: mA.effectiveSupportSize, b: mB.effectiveSupportSize, format: whole },
        { label: 'Unique outcomes', a: mA.uniqueStates, b: mB.uniqueStates, format: whole },
        { label: 'Unique outcomes per shot', a: mA.uniqueStatesRatio, b: mB.uniqueStatesRatio, format: percent(2), points: 2 },
        { label: 'Repeated outcomes (collision rate)', a: mA.collisionRate, b: mB.collisionRate, format: percent(2), points: 2 },
      ],
    },
    {
      title: 'Timing',
      rows: [
        { label: 'Runtime per shot', a: mA.runtimePerShot, b: mB.runtimePerShot, format: (v) => `${v.toFixed(3)} ms`, better: 'lower' },
        { label: 'Queue time', a: knownQueueMs(runA.event), b: knownQueueMs(runB.event), format: formatDuration, better: 'lower' },
        { label: 'CPU time', a: aA['qc.time.cpu_s'], b: aB['qc.time.cpu_s'], format: seconds, better: 'lower' },
        { label: 'QPU time', a: aA['qc.time.qpu_s'], b: aB['qc.time.qpu_s'], format: seconds, better: 'lower' },
        { label: 'Queue time reported by the provider', a: aA['qc.time.queue_s'], b: aB['qc.time.queue_s'], format: seconds, better: 'lower' },
        { label: 'Post-processing', a: aA['qc.time.post_processing_s'], b: aB['qc.time.post_processing_s'], format: seconds, better: 'lower' },
      ],
    },
  ];

  const show = (value: number | null | undefined, row: Row, i: 0 | 1) =>
    row.text ? row.text[i] : value == null ? <span className="text-dark-text-muted font-normal">Not recorded</span> : row.format(value);

  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm table-fixed min-w-[640px]">
        <thead>
          <tr className="text-xs text-dark-text-muted">
            <th className="text-left font-medium px-3 pb-2">Metric</th>
            {['A', 'B'].map((name, i) => (
              <th key={name} className="text-right font-medium px-3 pb-2">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: `var(--chart-${i + 1})` }} />Run {name}
                </span>
              </th>
            ))}
            <th className="text-right font-medium px-3 pb-2">Change from A to B</th>
          </tr>
        </thead>
        {groups.map((group) => {
          const rows = group.rows.filter((r) => r.text || r.a != null || r.b != null);
          return rows.length === 0 ? null : (
            <tbody key={group.title}>
              <tr><th colSpan={4} scope="colgroup" className="text-left font-semibold text-heading bg-dark-raised/60 rounded-lg px-3 py-2">{group.title}</th></tr>
              {rows.map((row) => (
                <tr key={row.label} className="border-b border-dark-border/60 last:border-0">
                  <td className="px-3 py-2.5 text-dark-text-muted">{row.label}</td>
                  <td className="px-3 py-2.5 text-right font-medium text-heading tabular-nums">{show(row.a, row, 0)}</td>
                  <td className="px-3 py-2.5 text-right font-medium text-heading tabular-nums">{show(row.b, row, 1)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums"><Change row={row} /></td>
                </tr>
              ))}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}
