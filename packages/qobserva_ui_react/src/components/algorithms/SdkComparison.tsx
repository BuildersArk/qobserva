import { useMemo, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { CartesianGrid, Legend, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import { format } from 'date-fns';
import { apiService, Run } from '../../services/api';
import { axis } from '../../utils/chartStyle';
import { formatDuration } from '../../utils/duration';
import { median } from '../../utils/median';
import { outcomeShares } from '../../utils/outcomes';
import { sdkLabel } from '../../utils/sdk';
import { qubitsOf, sharedSize } from '../../utils/circuitSize';
import OutcomeOverlay from '../charts/OutcomeOverlay';
import { CircuitComparison } from '../compare/CircuitComparison';

// An SDK keeps its colour on every algorithm.
const SDKS: Array<[RegExp, string]> = [
  [/qiskit/i, 'var(--chart-1)'], [/penny/i, 'var(--chart-2)'], [/braket/i, 'var(--chart-3)'],
  [/d-?wave/i, 'var(--chart-4)'], [/cirq/i, 'var(--chart-5)'], [/quil/i, 'var(--chart-6)'],
];
const sdkColor = (sdk: string) => SDKS.find(([pattern]) => pattern.test(sdk))?.[1] ?? 'var(--chart-neutral)';
const onTarget = (r: Run) => r.summary?.metrics?.['qc.quality.success_probability'];

interface Group {
  sdk: string;
  color: string;
  runs: Run[];
  completed: number;
  target: number | null;
  depth: number | null;
  shots: number | null;
  runtime: number | null;
  latest: Run; // the newest completed run of the shared size, else the newest completed one, else the newest
}

function groupBySdk(runs: Run[]): Group[] {
  const groups = new Map<string, Run[]>();
  const size = sharedSize(runs);
  runs.forEach((r) => groups.set(sdkLabel(r), [...(groups.get(sdkLabel(r)) ?? []), r]));
  const numbers = (list: Run[], pick: (r: Run) => number | null | undefined) => median(list.flatMap((r) => pick(r) ?? []));
  return [...groups].map(([sdk, list]) => {
    const newest = [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
    const done = list.filter((r) => r.status === 'success');
    return {
      sdk, runs: list, color: sdkColor(sdk),
      completed: (done.length / list.length) * 100,
      target: numbers(done, onTarget),
      depth: numbers(done, (r) => r.summary?.metrics?.['qc.circuit.depth_post']),
      shots: numbers(done, (r) => r.shots || null),
      runtime: numbers(done, (r) => r.summary?.runtime_ms || null),
      latest: newest.find((r) => r.status === 'success' && qubitsOf(r) === size) ?? newest.find((r) => r.status === 'success') ?? newest[0],
    };
  }).sort((a, b) => (b.target ?? -1) - (a.target ?? -1) || b.runs.length - a.runs.length);
}

const none = <span className="text-dark-text-muted">—</span>;

export default function SdkComparison({ runs }: { runs: Run[] }) {
  const navigate = useNavigate();
  const groups = useMemo(() => groupBySdk(runs), [runs]);
  const [picked, setPicked] = useState<string[]>([]);
  const chosen = picked.filter((sdk) => groups.some((g) => g.sdk === sdk));
  const toggle = (sdk: string) => setPicked(chosen.includes(sdk) ? chosen.filter((s) => s !== sdk) : [...chosen.slice(-1), sdk]);

  // Only the newest run of each SDK is fetched in full, for its outcomes and its circuit.
  const latest = useQueries({
    queries: groups.map((g) => ({ queryKey: ['run', g.latest.run_id], queryFn: () => apiService.getRun(g.latest.run_id) })),
  });
  const events = groups.flatMap((g, i) => (latest[i].data ? [{ name: g.sdk, color: g.color, event: latest[i].data!.event }] : []));
  const shownSizes = new Set(groups.map((g) => qubitsOf(g.latest)));
  const size = shownSizes.size === 1 ? [...shownSizes][0] : undefined;
  const newest = `The newest run of each SDK${size === undefined ? '' : ` on ${size} qubit${size === 1 ? '' : 's'}`}.`;
  const withoutCircuit = events.filter((e) => !e.event.program?.circuit).map((e) => e.name);
  const outcomes = events.flatMap((e) => { const shares = outcomeShares(e.event); return shares ? [{ name: e.name, color: e.color, shares }] : []; });
  const points = groups.map((g) => ({
    ...g, points: g.runs.flatMap((run) => { const y = onTarget(run); return y === undefined ? [] : [{ x: new Date(run.created_at).getTime(), y: y * 100, run }]; }),
  })).filter((g) => g.points.length > 0);
  const slowest = Math.max(...groups.map((g) => g.runtime ?? 0), 1);

  return (
    <>
      <div className="card">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div>
            <h3 className="font-semibold text-heading">SDKs compared</h3>
            <p className="text-xs text-dark-text-muted mt-0.5">
              Middle values (medians) of the completed runs. On target is the share of shots that gave one of the run's target_bitstrings.
            </p>
          </div>
          {groups.length > 1 && (
            <button
              type="button" disabled={chosen.length !== 2} className="btn-secondary whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={() => { const [a, b] = chosen.map((sdk) => groups.find((g) => g.sdk === sdk)!.latest.run_id); navigate(`/compare?runA=${a}&runB=${b}`); }}
            >
              {chosen.length === 2 ? `Compare ${chosen.join(' and ')}` : 'Select two SDKs to compare'}
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-dark-border text-xs text-dark-text-muted text-right">
                <th className="font-medium py-2 px-3 text-left">SDK</th>
                <th className="font-medium py-2 px-3">Runs</th>
                <th className="font-medium py-2 px-3">Completed</th>
                <th className="font-medium py-2 px-3">On target</th>
                <th className="font-medium py-2 px-3">Runtime</th>
                <th className="font-medium py-2 px-3">Circuit depth</th>
                <th className="font-medium py-2 px-3">Shots</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.sdk} className="border-b border-dark-border/60 last:border-0 text-right tabular-nums">
                  <td className="py-2.5 px-3 text-left">
                    <label className={`flex items-center gap-2.5 font-medium text-heading ${groups.length > 1 ? 'cursor-pointer' : ''}`}>
                      {groups.length > 1 && <input type="checkbox" checked={chosen.includes(g.sdk)} onChange={() => toggle(g.sdk)} className="accent-primary" />}
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: g.color }} />{g.sdk}
                    </label>
                  </td>
                  <td className="py-2.5 px-3">{g.runs.length.toLocaleString()}</td>
                  <td className="py-2.5 px-3">{g.completed.toFixed(0)}%</td>
                  {([[g.target === null ? null : g.target * 100, g.target === null ? '' : `${(g.target * 100).toFixed(1)}%`], [g.runtime === null ? null : (g.runtime / slowest) * 100, g.runtime === null ? '' : formatDuration(g.runtime)]] as const).map(([share, label], i) => (
                    <td key={i} className="py-2.5 px-3">
                      {share === null ? none : (
                        <div className="flex items-center justify-end gap-3">
                          <div className="hidden md:block w-24 h-1.5 rounded-full bg-dark-raised"><div className="h-1.5 rounded-full" style={{ width: `${share}%`, background: g.color }} /></div>
                          <span className="w-16">{label}</span>
                        </div>
                      )}
                    </td>
                  ))}
                  <td className="py-2.5 px-3">{g.depth === null ? none : g.depth.toLocaleString()}</td>
                  <td className="py-2.5 px-3">{g.shots === null ? none : Math.round(g.shots).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card">
          <h3 className="font-semibold text-heading">Outcomes by SDK</h3>
          <p className="text-xs text-dark-text-muted mt-0.5 mb-4">
            {newest}{outcomes.length > 1 && ' SDKs can write the qubits of an outcome in a different order.'}
          </p>
          {outcomes.length > 0 ? <OutcomeOverlay series={outcomes} />
            : <p className="py-16 text-center text-sm text-dark-text-muted">{latest.some((q) => q.isLoading) ? 'Loading outcomes...' : 'The newest runs recorded no measurement outcomes.'}</p>}
        </div>
        <div className="card">
          <h3 className="font-semibold text-heading">On target over time</h3>
          <p className="text-xs text-dark-text-muted mt-0.5 mb-4">Each dot is a run. Click it to open the run.</p>
          {points.length === 0 ? (
            <p className="py-16 px-8 text-center text-sm text-dark-text-muted">Add target_bitstrings to benchmark_params to see how often runs give the outcome you expect.</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <ScatterChart margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis type="number" dataKey="x" {...axis} domain={['dataMin', 'dataMax']} padding={{ left: 12, right: 12 }} tickFormatter={(v) => format(new Date(v), 'MMM d')} minTickGap={24} />
                <YAxis type="number" dataKey="y" {...axis} axisLine={false} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                <Tooltip cursor={false} content={({ active, payload }) => {
                  const p = active ? (payload?.[0]?.payload as { y: number; run: Run } | undefined) : undefined;
                  return p ? (
                    <div className="bg-dark-raised border border-dark-border rounded-lg px-3 py-2 shadow-pop text-xs space-y-1">
                      <p className="font-medium text-heading">{sdkLabel(p.run)} on {p.run.backend_name}</p>
                      <p>{format(new Date(p.run.created_at), 'MMM d, yyyy HH:mm')}</p>
                      <p>On target: {p.y.toFixed(1)}%</p>
                    </div>
                  ) : null;
                }} />
                {points.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} formatter={(v) => <span className="text-dark-text-muted">{v}</span>} />}
                {points.map((g) => (
                  <Scatter key={g.sdk} name={g.sdk} data={g.points} fill={g.color} stroke="rgb(var(--surface))" style={{ cursor: 'pointer' }} isAnimationActive={false}
                    onClick={(p: { payload?: { run: Run } }) => p.payload && navigate(`/runs/${p.payload.run.run_id}`)} />
                ))}
              </ScatterChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <CircuitComparison
        runs={events.filter((e) => e.event.program?.circuit)}
        note={`${newest}${withoutCircuit.length > 0 ? ` Not recorded for ${withoutCircuit.join(', ')}: pass circuit= to @observe_run to add it.` : ''}`}
      />
    </>
  );
}
