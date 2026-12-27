import { Event, Analysis } from '../../services/api';
import { formatDuration } from '../../utils/duration';
import { sampledShots } from '../../utils/shots';

interface RunData { event: Event; analysis: Analysis }

/** The headline numbers as pairs of bars. A pair is shown only when both runs recorded it. */
export default function AtAGlance({ runA, runB }: { runA: RunData; runB: RunData }) {
  const read = (run: RunData) => {
    const circuit = run.event.program?.circuit_metrics ?? {};
    return {
      onTarget: run.analysis.metrics?.['qc.quality.success_probability'] as number | undefined,
      energy: run.analysis.metrics?.['qc.optimization.energy'] as number | undefined,
      runtime: run.event.execution.runtime_ms || undefined,
      depth: circuit.depth_post ?? circuit.depth_pre,
      twoQubit: circuit.two_qubit_gate_count_post ?? circuit.two_qubit_gate_count_pre,
      shots: sampledShots(run.event.execution) || undefined,
    };
  };
  const a = read(runA);
  const b = read(runB);
  const count = (v: number) => v.toLocaleString();
  const tiles: Array<{ label: string; key: keyof typeof a; format: (v: number) => string; max?: number; bars?: false }> = [
    { label: 'On target', key: 'onTarget', format: (v) => `${(v * 100).toFixed(1)}%`, max: 1 },
    { label: 'Energy', key: 'energy', format: (v) => v.toFixed(4), bars: false }, // often negative, so a bar length would mislead
    { label: 'Runtime', key: 'runtime', format: formatDuration },
    { label: 'Circuit depth', key: 'depth', format: count },
    { label: 'Two-qubit gates', key: 'twoQubit', format: count },
    { label: 'Shots', key: 'shots', format: count },
  ];
  const shown = tiles.filter((t) => a[t.key] !== undefined && b[t.key] !== undefined).slice(0, 4);
  if (shown.length === 0) return null;

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-4">
      {shown.map(({ label, key, format, max, bars }) => {
        const top = max ?? Math.max(a[key]!, b[key]!, Number.MIN_VALUE);
        return (
          <div key={key} className="metric-card">
            <p className="text-xs font-medium text-dark-text-muted mb-3">{label}</p>
            {[a[key]!, b[key]!].map((value, i) => (
              <div key={i} className="flex items-center gap-2 mt-2 text-sm">
                <span className="w-3 text-xs text-dark-text-muted">{'AB'[i]}</span>
                {bars === false ? <span className="h-2.5 w-2.5 rounded-full mr-auto" style={{ background: `var(--chart-${i + 1})` }} /> : (
                  <div className="flex-1 h-2.5 rounded-full bg-dark-raised">
                    <div className="h-2.5 rounded-full" style={{ width: `${(value / top) * 100}%`, background: `var(--chart-${i + 1})` }} />
                  </div>
                )}
                <span className="w-20 text-right font-semibold text-heading tabular-nums">{format(value)}</span>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
