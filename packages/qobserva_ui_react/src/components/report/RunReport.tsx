import { Analysis, Event, Run } from '../../services/api';
import { drawableCircuit } from '../../utils/circuit';
import { formatDuration } from '../../utils/duration';
import { median } from '../../utils/median';
import { energy, onTarget, percent, shareAxis } from '../../utils/report';
import { useRuns } from '../../utils/useRuns';
import { calculateRunMetrics } from '../../utils/runMetrics';
import { sdkLabel } from '../../utils/sdk';
import { shotsLabel } from '../../utils/shots';
import { outcomeShares } from '../../utils/outcomes';
import { PrintedCircuit } from '../runDetails/CircuitDiagram';
import { DotChart } from './Charts';
import { Figures, Paper, PaperSection, PaperTable } from './Paper';

export type RunSectionKey = 'results' | 'history' | 'circuit' | 'statistics' | 'execution' | 'versions' | 'source';
export const RUN_SECTIONS: Array<[RunSectionKey, string]> = [
  ['results', 'Results'], ['history', 'Compared with earlier runs'], ['circuit', 'Circuit'], ['statistics', 'Statistics'], ['execution', 'Execution'], ['versions', 'Versions'], ['source', 'Circuit source code'],
];

const OUTCOMES = 16;

export function runTitle(event: Event): string {
  const what = event.tags?.algorithm ?? 'Quantum run';
  const { name } = event.backend;
  return name && name !== 'unknown' ? `${what} on ${name}` : `${what} in ${event.project}`;
}

const EARLIER = 50;

/** This run among the runs of the same algorithm (or project) and SDK that came before it. */
function History({ event }: { event: Event }) {
  const { data: runs = [] } = useRuns();
  const self = runs.find((r) => r.run_id === event.run_id);
  if (!self) return null;
  const value = onTarget(self) !== undefined ? onTarget : energy(self) !== undefined ? energy : null;
  if (!value) return null;
  const same = (r: Run) => sdkLabel(r) === sdkLabel(self) && (self.algorithm ? r.algorithm === self.algorithm : r.project === self.project);
  const earlier = runs.filter((r) => r.created_at < self.created_at && r.status === 'success' && same(r) && value(r) !== undefined)
    .sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(-EARLIER);
  if (earlier.length < 3) return null;
  const shown = [...earlier, self];
  const values = shown.map((r) => value(r)!);
  const middle = median(earlier.map((r) => value(r)!))!;
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const pad = (high - low) * 0.15 || Math.abs(high) * 0.1 || 1;
  const shares = value === onTarget;
  const axis = shares ? shareAxis(values) : { domain: [low - pad, high + pad] as [number, number], ticks: [low, (low + high) / 2, high].filter((v, i, all) => all.indexOf(v) === i) };
  const text = (v: number) => (shares ? `${+(v * 100).toFixed(1)}%` : v.toFixed(4));
  const day = (r: Run) => new Date(r.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return (
    <PaperSection
      title="Compared with earlier runs"
      note={`${shares ? 'Shots on target' : 'Energy'} of the ${earlier.length} ${earlier.length === EARLIER ? 'latest ' : ''}completed ${self.algorithm ? `${self.algorithm} runs` : `runs in ${self.project}`} with ${sdkLabel(self)} before this one, oldest first`}
    >
      <DotChart
        dots={earlier.map((r, i) => ({ x: i, y: value(r)! }))} xDomain={[0, earlier.length]} xTicks={[[0, day(shown[0])], [earlier.length, day(self)]]}
        yDomain={axis.domain} yTicks={axis.ticks} format={text}
        line={{ y: middle, label: `Median of earlier runs: ${text(middle)}` }} mark={{ x: earlier.length, y: value(self)!, label: `This run: ${text(value(self)!)}` }}
      />
    </PaperSection>
  );
}

/** One run on paper, with what someone else needs to understand and repeat it. */
export default function RunReport({ title, event, analysis, sections }: { title: string; event: Event; analysis: Analysis; sections: Set<RunSectionKey> }) {
  const metrics = analysis.metrics ?? {};
  const derived = calculateRunMetrics(event, analysis);
  const circuit = event.program?.circuit;
  const drawing = drawableCircuit(circuit);
  const circuitMetrics = event.program?.circuit_metrics ?? {};
  const depth = circuitMetrics.depth_post ?? circuitMetrics.depth_pre;
  const twoQubit = circuitMetrics.two_qubit_gate_count_post ?? circuitMetrics.two_qubit_gate_count_pre;
  const targets = event.program?.benchmark_params?.target_bitstrings;
  const histogram = event.artifacts?.counts?.histogram;
  const shares = Object.entries(outcomeShares(event) ?? {}).sort((a, b) => b[1] - a[1]);
  const expectations = event.artifacts?.expectations ?? [];
  const job = event.execution.provider_job;
  const error = (event.execution as { error?: { type?: string; message?: string } | null }).error;
  const known = (rows: Array<[string, string | number | null | undefined]>) => rows.filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => [k, String(v)]);

  const statistics = known([
    ['Shannon entropy (bits)', metrics['qc.quality.shannon_entropy_bits']?.toFixed(3)],
    ['Most likely outcome', derived.top1Probability !== undefined ? percent(derived.top1Probability) : null],
    ['Five most likely outcomes', derived.top5Probability !== undefined ? percent(derived.top5Probability) : null],
    ['Outcomes that cover 95% of shots', derived.effectiveSupportSize],
    ['Different outcomes seen', derived.uniqueStates],
  ]);
  const execution = known([
    ['Started', event.created_at && new Date(event.created_at).toLocaleString()],
    ['Provider', event.backend.provider], ['Backend', event.backend.name],
    ['Runtime', event.execution.runtime_ms ? formatDuration(event.execution.runtime_ms) : null],
    ['Queue time', event.execution.queue_ms !== undefined ? formatDuration(event.execution.queue_ms) : null],
    ['Job ID', job?.job_id], ['Region', job?.region],
    ['Cost', metrics['qc.cost.estimated_usd'] ? `$${metrics['qc.cost.estimated_usd'].toFixed(4)}` : null],
    ['Error', error ? [error.type, error.message].filter(Boolean).join(': ') : null],
  ]);
  const versions = known([
    ['SDK', [sdkLabel({ sdk: event.software?.sdk?.name }), event.software?.sdk?.version].filter(Boolean).join(' ')],
    ['Python', event.software?.python_version], ['QObserva', event.software?.qobserva_version], ['Run ID', event.run_id],
  ]);

  return (
    <Paper title={title} facts={[
      ['Project', event.project],
      ['SDK', sdkLabel({ sdk: event.software?.sdk?.name })],
      ['Status', event.execution.status],
      ...(event.created_at ? [['Run on', new Date(event.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })] as [string, string]] : []),
    ]}>
      <Figures items={[
        ...(metrics['qc.quality.success_probability'] !== undefined ? [['Shots on target', percent(metrics['qc.quality.success_probability'])] as [string, string]] : []),
        ...(metrics['qc.optimization.energy'] !== undefined ? [['Energy', metrics['qc.optimization.energy'].toFixed(4)] as [string, string]] : []),
        ['Shots', shotsLabel(event.execution.shots, event.execution.exact)],
        ...known([['Qubits', circuitMetrics.num_qubits], ['Circuit depth', depth], ['Two-qubit gates', twoQubit]]) as Array<[string, string]>,
      ].slice(0, 5) as Array<[string, string]>} />

      {sections.has('results') && (
        <PaperSection title="Results" note={Array.isArray(targets) && targets.length > 0 ? `Target outcomes: ${targets.join(', ')}` : undefined}>
          {shares.length > 0 && (
            <PaperTable
              head={['Outcome', 'Compared with the most frequent', ...(histogram ? ['Count'] : []), 'Share']} text={[1]}
              rows={shares.slice(0, OUTCOMES).map(([outcome, share]) => [
                <span className="font-mono">{outcome}</span>,
                <span className="block w-[22rem] h-2.5 mt-1 rounded-full bg-dark-raised">
                  <span className="block h-2.5 rounded-full" style={{ width: `${(share / shares[0][1]) * 100}%`, background: 'var(--chart-1)' }} />
                </span>,
                ...(histogram ? [Number(histogram[outcome]).toLocaleString()] : []),
                percent(share),
              ])}
            />
          )}
          {shares.length > OUTCOMES && <p className="text-xs text-dark-text-muted mt-2">The {OUTCOMES} most frequent of {shares.length.toLocaleString()} outcomes.</p>}
          {expectations.length > 0 && (
            <div className={shares.length > 0 ? 'mt-5' : ''}>
              <PaperTable head={['Operator', 'Value', 'Standard error']} rows={expectations.map((e) => [<span className="font-mono">{e.operator}</span>, e.value.toFixed(5), e.stderr != null ? e.stderr.toFixed(5) : '\u2013'])} />
            </div>
          )}
          {shares.length === 0 && expectations.length === 0 && (
            <p className="text-dark-text-muted">
              {metrics['qc.optimization.energy'] !== undefined
                ? `Lowest energy found: ${metrics['qc.optimization.energy'].toFixed(4)}${metrics['qc.optimization.energy_stderr'] !== undefined ? ` (standard error ${metrics['qc.optimization.energy_stderr'].toFixed(4)})` : ''}.`
                : error ? 'The run failed before it returned results.' : 'No results were recorded for this run.'}
            </p>
          )}
        </PaperSection>
      )}
      {sections.has('history') && <History event={event} />}
      {sections.has('circuit') && (drawing || circuit?.diagram) && (
        <PaperSection title="Circuit">
          {drawing ? <PrintedCircuit circuit={drawing} width={700} /> : <pre className="font-mono text-[9px] leading-tight whitespace-pre overflow-hidden">{circuit!.diagram!.text}</pre>}
        </PaperSection>
      )}
      {sections.has('statistics') && statistics.length > 0 && <PaperSection title="Statistics"><PaperTable head={['Measure', 'Value']} rows={statistics} /></PaperSection>}
      {sections.has('execution') && <PaperSection title="Execution"><PaperTable head={['Detail', 'Value']} rows={execution} text={[1]} /></PaperSection>}
      {sections.has('versions') && <PaperSection title="Versions" note="To repeat this run"><PaperTable head={['Software', 'Version']} rows={versions} text={[1]} /></PaperSection>}
      {sections.has('source') && circuit?.source && (
        <PaperSection title="Circuit source code" note={circuit.source.truncated ? 'Shortened for storage' : undefined}>
          <pre className="font-mono text-[11px] leading-snug whitespace-pre-wrap break-words">{circuit.source.text}</pre>
        </PaperSection>
      )}
    </Paper>
  );
}
