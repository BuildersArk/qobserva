import { ReactNode } from 'react';
import { Run } from '../../services/api';
import { formatDuration } from '../../utils/duration';
import { depth, energy, failures, findings, group, hasTrend, lowestResults, onTarget, percent, roundUp, runtime, SectionKey, SECTIONS, shareAxis, stats, Stats, TREND_MIN, trendOf, valuesBy } from '../../utils/report';
import { sdkLabel } from '../../utils/sdk';
import { toTimeBuckets } from '../../utils/timeBuckets';
import { CompletedBars, DotChart, Histogram, Legend, Point, SpreadChart, TimeGrid, TrendChart } from './Charts';
import { Figures, Paper, PaperSection, PaperTable } from './Paper';

const LISTED = 200;
const NONE = '\u2013';
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' });

function StatsTable({ first, groups }: { first: string; groups: Stats[] }) {
  // Columns nobody has a value for are left out
  const columns: Array<[string, (g: Stats) => string | null]> = [
    ['Runs', (g) => g.runs.toLocaleString()],
    ['Completed', (g) => percent(g.completed / g.runs)],
    ['On target', (g) => (g.onTarget === null ? null : percent(g.onTarget))],
    ['Energy', (g) => (g.energy === null ? null : g.energy.toFixed(4))],
    ['Runtime', (g) => (g.runtime === null ? null : formatDuration(g.runtime))],
    ['Shots', (g) => (g.shots ? g.shots.toLocaleString() : null)],
    ['Cost', (g) => (g.cost ? `$${g.cost.toFixed(2)}` : null)],
  ];
  const used = columns.filter(([, value]) => groups.some((g) => value(g) !== null));
  return <PaperTable head={[first, ...used.map(([name]) => name)]} rows={groups.map((g) => [g.name, ...used.map(([, value]) => value(g) ?? NONE)])} />;
}

function Activity({ runs }: { runs: Run[] }) {
  const { unit, buckets } = toTimeBuckets(runs);
  const top = Math.max(...buckets.map((b) => b.runs.length));
  const [width, height] = [700, 150];
  const slot = (width - 30) / buckets.length;
  const bar = Math.min(slot * 0.7, 36);
  const every = Math.ceil(buckets.length / 9);
  return (
    <PaperSection title="Runs over time" note={`Runs per ${unit}`}>
      <svg viewBox={`0 0 ${width} ${height + 22}`} className="report-keep w-full" role="img" aria-label={`Runs per ${unit}`}>
        {[0, 1].map((f) => (
          <g key={f}>
            <line x1={30} x2={width} y1={height - f * (height - 10)} y2={height - f * (height - 10)} stroke="var(--chart-grid)" />
            <text x={24} y={height - f * (height - 10) + 4} textAnchor="end" fontSize={11} fill="var(--chart-axis)">{f * top}</text>
          </g>
        ))}
        {buckets.map((b, i) => {
          const ok = b.runs.filter((r) => r.status === 'success').length;
          const scale = (height - 10) / top;
          const x = 30 + slot * i + (slot - bar) / 2;
          return (
            <g key={b.start}>
              <rect x={x} width={bar} y={height - ok * scale} height={ok * scale} fill="var(--chart-1)" />
              <rect x={x} width={bar} y={height - b.runs.length * scale} height={(b.runs.length - ok) * scale} fill="var(--chart-error)" />
              {i % every === 0 && <text x={x + bar / 2} y={height + 16} textAnchor="middle" fontSize={11} fill="var(--chart-axis)">{b.label}</text>}
            </g>
          );
        })}
      </svg>
      <Legend items={[['Completed', 'var(--chart-1)'], ['Not completed', 'var(--chart-error)']]} />
    </PaperSection>
  );
}

const wholePercent = (v: number) => `${+(v * 100).toFixed(1)}%`;
const time = (ms: number) => (ms < 1000 ? `${ms < 10 ? +ms.toPrecision(2) : Math.round(ms)} ms` : ms < 120000 ? `${+(ms / 1000).toPrecision(3)} s` : `${+(ms / 60000).toPrecision(3)} min`);
const compact = (v: number) => v.toLocaleString(undefined, { notation: 'compact', maximumFractionDigits: 1 });
const enough = (points: Array<Point | null>, least = TREND_MIN) => points.filter(Boolean).length >= least;
const highest = (points: Array<Point | null>) => points.reduce((m, p) => Math.max(m, p?.high ?? p?.mid ?? 0), 0);

function Trends({ runs }: { runs: Run[] }) {
  const { unit, buckets } = toTimeBuckets(runs);
  const share: Array<Point | null> = buckets.map((b) => (b.runs.length ? { mid: b.runs.filter((r) => r.status === 'success').length / b.runs.length } : null));
  const target = trendOf(buckets, onTarget);
  const energies = trendOf(buckets, energy);
  const times = trendOf(buckets, runtime);
  const shots: Array<Point | null> = buckets.map((b) => (b.runs.length ? { mid: b.runs.reduce((sum, r) => sum + r.shots, 0) } : null));
  const spread = energies.flatMap((p) => (p ? [p.low, p.high] : []));
  const [low, high] = [spread.reduce((a, b) => Math.min(a, b), Infinity), spread.reduce((a, b) => Math.max(a, b), -Infinity)];
  const pad = (high - low) * 0.1 || Math.abs(high) * 0.1 || 1;
  const panels = [
        <TrendChart key="completed" title="Runs completed" buckets={buckets} points={share} format={wholePercent} domain={shareAxis(share.flatMap((p) => p?.mid ?? [])).domain} />,
        enough(target) && <TrendChart key="target" title="Shots on target" note="(median)" buckets={buckets} points={target} format={wholePercent} domain={shareAxis(target.flatMap((p) => p?.low ?? [])).domain} />,
        !enough(target) && enough(energies) && <TrendChart key="energy" title="Energy" note="(median)" buckets={buckets} points={energies} format={(v) => v.toFixed(2)} domain={[low - pad, high + pad]} />,
        enough(times) && <TrendChart key="runtime" title="Runtime" note="(median)" buckets={buckets} points={times} format={time} domain={[0, roundUp(highest(times))]} />,
        <TrendChart key="shots" title="Shots" note="(total)" buckets={buckets} points={shots} format={compact} domain={[0, roundUp(highest(shots))]} />,
  ].filter(Boolean);
  const grid = 'grid grid-cols-2 gap-x-5 gap-y-5';
  return (
    <PaperSection
      title="Trends" note={`Per ${unit}. Pale bars show the middle half of the runs; dashed lines cross ${unit}s without a value.`}
      lead={<div className={grid}>{panels.slice(0, 2)}</div>}
    >
      {panels.length > 2 && <div className={grid}>{panels.slice(2)}</div>}
    </PaperSection>
  );
}

function SdksOverTime({ runs }: { runs: Run[] }) {
  const { unit, buckets } = toTimeBuckets(runs);
  const sdks = group(runs, sdkLabel);
  const count = (name: string) => buckets.map((b) => b.runs.filter((r) => sdkLabel(r) === name).length);
  const lines = sdks.map((s) => ({ name: s.name, points: trendOf(buckets, (r) => (sdkLabel(r) === s.name ? onTarget(r) : undefined)) })).filter((s) => enough(s.points, 3));
  const { domain } = shareAxis(lines.flatMap((l) => l.points.flatMap((p) => p?.low ?? [])));
  return (
    <PaperSection
      title="SDKs over time" note={`Per ${unit}`}
      lead={<TimeGrid title="Runs" buckets={buckets} rows={sdks.map((s) => ({ name: s.name, counts: count(s.name) }))} />}
    >
      {lines.length > 0 && (
        <div className="grid grid-cols-2 gap-x-5 gap-y-4">
          {lines.map((l) => <TrendChart key={l.name} title={l.name} note="shots on target (median)" buckets={buckets} points={l.points} format={wholePercent} domain={domain} height={92} />)}
        </div>
      )}
    </PaperSection>
  );
}

function Spreads({ runs, by }: { runs: Run[]; by: (r: Run) => string }) {
  const targets = valuesBy(runs, by, onTarget);
  const times = valuesBy(runs, by, runtime);
  const all = times.flatMap((g) => g.values);
  const from = Math.floor(Math.log10(all.reduce((a, b) => Math.min(a, b), Infinity)));
  const to = Math.max(Math.ceil(Math.log10(all.reduce((a, b) => Math.max(a, b), 0))), from + 1);
  const powers = Array.from({ length: to - from + 1 }, (_, i) => 10 ** (from + i));
  const mixed = new Set(runs.map((r) => r.algorithm)).size > 1;
  const axis = shareAxis(targets.flatMap((g) => g.values));
  if (targets.length === 0 && times.length === 0) return null;
  return (
    <div className="space-y-5 mb-5">
      {targets.length > 0 && <SpreadChart title="Shots on target" groups={targets} format={wholePercent} domain={axis.domain} ticks={axis.ticks} />}
      {times.length > 0 && <SpreadChart title="Runtime" note="(each step is 10 times longer)" groups={times} format={time} domain={[powers[0], powers[powers.length - 1]]} ticks={powers} log />}
      <p className="text-xs text-dark-text-muted">
        A dot is a run, the pale bar the middle half, the dark line the median. The number of runs is in brackets.
        {mixed && ' Different algorithms are mixed here; choose one algorithm to compare like with like.'}
      </p>
    </div>
  );
}

const DEPTH_MIN = 3; // different depths needed before a comparison says anything

function depthRuns(runs: Run[]) {
  const dots = runs.filter((r) => r.status === 'success' && depth(r) !== undefined && onTarget(r) !== undefined).map((r) => ({ x: depth(r)!, y: onTarget(r)! }));
  return new Set(dots.map((d) => d.x)).size >= DEPTH_MIN ? dots : [];
}

function DepthAndResults({ runs }: { runs: Run[] }) {
  const dots = depthRuns(runs);
  const deepest = roundUp(dots.reduce((m, d) => Math.max(m, d.x), 0));
  const axis = shareAxis(dots.map((d) => d.y));
  return (
    <PaperSection title="Circuit depth and results" note="Each dot is a completed run with a known depth and target; darker dots are several runs">
      <DotChart
        dots={dots} xLabel="Circuit depth" xDomain={[0, deepest]} xTicks={[0, 1, 2, 3, 4, 5].map((i) => [(deepest * i) / 5, `${+((deepest * i) / 5).toFixed(1)}`])}
        yDomain={axis.domain} yTicks={axis.ticks} format={wholePercent}
      />
    </PaperSection>
  );
}

/** Ten equal steps up to 100% of shots on target, starting at a round figure below the lowest. */
function targetBins(runs: Run[]) {
  const [from] = shareAxis(runs.flatMap((r) => (r.status === 'success' ? onTarget(r) ?? [] : []))).domain;
  const step = (1 - from) / 10;
  const edge = (i: number) => +((from + step * i) * 100).toFixed(1);
  const bins = Array.from({ length: 10 }, (_, i) => ({ label: `${edge(i)}\u2013${edge(i + 1)}%`, count: 0 }));
  runs.forEach((r) => {
    const value = onTarget(r);
    if (r.status === 'success' && value !== undefined) bins[Math.max(0, Math.min(Math.floor((value - from) / step + 1e-9), 9))].count += 1;
  });
  return bins;
}

/** Sections these runs have too little data for, with the reason. */
export function unavailable(runs: Run[]): Partial<Record<SectionKey, string>> {
  const out: Partial<Record<SectionKey, string>> = {};
  if (!hasTrend(runs)) out.trends = out.sdktime = 'needs runs on more than one day';
  if (depthRuns(runs).length === 0) out.depth = `needs ${DEPTH_MIN} different depths`;
  return out;
}

interface Props {
  title: string;
  scope: Array<[string, string]>;
  runs: Run[];
  before: Run[] | null; // the period of the same length before, when there is one
  sections: Set<SectionKey>;
}

export default function RunsReport({ title, scope, runs, before, sections }: Props) {
  if (runs.length === 0) {
    return <Paper title={title} facts={scope}><p className="mt-8 text-dark-text-muted">No runs match these choices.</p></Paper>;
  }
  const all = stats('', runs);
  const causes = failures(runs);
  const lowest = lowestResults(runs);
  const named = runs.filter((r) => r.algorithm);
  const change = before?.length ? `${before.length.toLocaleString()} in the period before` : undefined;
  const missing = unavailable(runs);
  const { buckets } = toTimeBuckets(runs);
  const cause = (r: Run) => (r.status === 'success' ? '' : [r.summary?.error?.type, r.summary?.error?.message].filter(Boolean).join(': ') || `No error recorded (${r.status})`);
  const backends = group(runs, (r) => r.backend_name);
  const result = (r: Run) => (onTarget(r) !== undefined ? percent(onTarget(r)!) : energy(r) !== undefined ? energy(r)!.toFixed(4) : NONE);

  const parts: Record<SectionKey, () => ReactNode> = {
    findings: () => (
      <PaperSection title="Key findings">
        <ul className="list-disc pl-5 space-y-1.5">{findings(runs, before).map((f) => <li key={f} className="break-words">{f}</li>)}</ul>
      </PaperSection>
    ),
    activity: () => <Activity runs={runs} />,
    trends: () => <Trends runs={runs} />,
    sdktime: () => <SdksOverTime runs={runs} />,
    sdks: () => <PaperSection title="SDKs"><Spreads runs={runs} by={sdkLabel} /><StatsTable first="SDK" groups={group(runs, sdkLabel)} /></PaperSection>,
    algorithms: () => (
      <PaperSection title="Algorithms by SDK" note={named.length < runs.length ? `${(runs.length - named.length).toLocaleString()} runs without an algorithm name are not included.` : undefined}>
        {named.length > 0
          ? <StatsTable first="Algorithm and SDK" groups={group(named, (r) => r.algorithm!).flatMap((a) => group(a.items, (r) => `${a.name}, ${sdkLabel(r)}`))} />
          : <p className="text-dark-text-muted">No run in this report has an algorithm name.</p>}
      </PaperSection>
    ),
    backends: () => (
      <PaperSection title="Backends">
        <div className="mb-5">
          <CompletedBars rows={backends.slice(0, 12)} />
          {backends.length > 12 && <p className="text-xs text-dark-text-muted mt-1">The 12 most used of {backends.length} backends. The table has all of them.</p>}
        </div>
        <StatsTable first="Backend" groups={backends} />
      </PaperSection>
    ),
    depth: () => <DepthAndResults runs={runs} />,
    failures: () => (
      <PaperSection title="Failures by cause">
        {causes.length > 0 && !missing.trends && (
          <div className="mb-4"><TimeGrid title="When they happened" bad left={280} buckets={buckets} rows={causes.slice(0, 8).map((c) => ({ name: c.cause, counts: buckets.map((b) => b.runs.filter((r) => cause(r) === c.cause).length) }))} /></div>
        )}
        {causes.length > 0
          ? <PaperTable head={['Cause', 'SDK', 'Runs', 'Last seen']} text={[1]} rows={causes.map((c) => [c.cause, c.sdks.join(', '), c.runs.toLocaleString(), <span className="whitespace-nowrap">{day(c.last)}</span>])} />
          : <p className="text-dark-text-muted">Every run completed.</p>}
      </PaperSection>
    ),
    lowest: () => (
      <PaperSection title="Lowest results" note="Completed runs with the smallest share of shots on target">
        {lowest.length >= 5 && <div className="mb-4"><Histogram title="All results" note="(completed runs by share of shots on target)" bins={targetBins(runs)} /></div>}
        {lowest.length > 0
          ? <PaperTable head={['Run', 'Algorithm', 'SDK', 'Backend', 'Shots', 'On target']} text={[1, 2, 3]} rows={lowest.map((r) => [<span className="font-mono">{r.run_id.slice(0, 8)}</span>, r.algorithm ?? NONE, sdkLabel(r), r.backend_name, r.shots.toLocaleString(), percent(onTarget(r)!)])} />
          : <p className="text-dark-text-muted">No run recorded target_bitstrings, so there is no share on target to rank.</p>}
      </PaperSection>
    ),
    runs: () => (
      <PaperSection title="List of runs" note={runs.length > LISTED ? `The newest ${LISTED} of ${runs.length.toLocaleString()}. The CSV download has all of them.` : undefined}>
        <PaperTable
          head={['Run', 'Time', 'Project', 'SDK', 'Backend', 'Status', 'Shots', 'Result']} text={[1, 2, 3, 4, 5]}
          rows={[...runs].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, LISTED).map((r) => [
            <span className="font-mono">{r.run_id.slice(0, 8)}</span>, <span className="whitespace-nowrap">{new Date(r.created_at).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}</span>,
            r.project, sdkLabel(r), r.backend_name, r.status, r.shots ? r.shots.toLocaleString() : 'Exact', result(r),
          ])}
        />
      </PaperSection>
    ),
  };

  return (
    <Paper title={title} facts={scope}>
      <Figures items={[
        ['Runs', all.runs.toLocaleString(), change],
        ['Completed', percent(all.completed / all.runs)],
        ...(all.onTarget !== null ? [['Median on target', percent(all.onTarget)] as [string, string]] : []),
        ...(all.runtime !== null ? [['Median runtime', formatDuration(all.runtime)] as [string, string]] : []),
        ['Total shots', all.shots.toLocaleString()],
      ]} />
      {SECTIONS.map(([key]) => key).filter((key) => sections.has(key) && !missing[key]).map((key) => <div key={key}>{parts[key]()}</div>)}
      <footer className="report-keep mt-8 pt-3 border-t border-dark-border text-[11px] text-dark-text-muted">
        On target is the share of shots that gave one of the run's target_bitstrings. On target, energy and runtime are medians of the completed runs; shots and cost are totals.
      </footer>
    </Paper>
  );
}
