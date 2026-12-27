import { Run } from '../services/api';
import { exportToCSV } from './export';
import { median, quantile } from './median';
import { sdkLabel } from './sdk';
import { TimeBucket, toTimeBuckets } from './timeBuckets';

export type SectionKey = 'findings' | 'activity' | 'trends' | 'sdktime' | 'sdks' | 'algorithms' | 'backends' | 'depth' | 'failures' | 'lowest' | 'runs';

export const SECTIONS: Array<[SectionKey, string]> = [
  ['findings', 'Key findings'], ['activity', 'Runs over time'], ['trends', 'Trends'], ['sdks', 'SDKs'], ['sdktime', 'SDKs over time'], ['algorithms', 'Algorithms by SDK'],
  ['backends', 'Backends'], ['depth', 'Circuit depth and results'], ['failures', 'Failures by cause'], ['lowest', 'Lowest results'], ['runs', 'List of runs'],
];

export const TEMPLATES: Array<{ key: string; name: string; text: string; sections: SectionKey[] }> = [
  { key: 'summary', name: 'Summary', text: 'What ran, how it went and what stood out', sections: ['findings', 'activity', 'trends', 'sdktime', 'sdks', 'algorithms', 'failures'] },
  { key: 'benchmark', name: 'Benchmark', text: 'SDKs, algorithms and backends compared', sections: ['findings', 'sdks', 'sdktime', 'algorithms', 'backends', 'depth'] },
  { key: 'reliability', name: 'Reliability', text: 'What failed, why, and the weakest results', sections: ['findings', 'activity', 'trends', 'backends', 'failures', 'lowest'] },
];

export const onTarget = (r: Run) => r.summary?.metrics?.['qc.quality.success_probability'];
export const energy = (r: Run) => r.summary?.metrics?.['qc.optimization.energy'];
const cost = (r: Run) => r.summary?.metrics?.['qc.cost.estimated_usd'];
const completed = (r: Run) => r.status === 'success';
export const depth = (r: Run) => r.summary?.metrics?.['qc.circuit.depth_post'];
export const runtime = (r: Run) => r.summary?.runtime_ms || undefined;
export const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

export interface Stats {
  name: string;
  runs: number;
  completed: number;
  onTarget: number | null;
  energy: number | null;
  runtime: number | null;
  shots: number;
  cost: number;
}

/** Results and times are medians of the completed runs; shots and cost are totals. */
export function stats(name: string, runs: Run[]): Stats {
  const done = runs.filter(completed);
  const middle = (value: (r: Run) => number | null | undefined) => median(done.flatMap((r) => value(r) ?? []));
  return {
    name, runs: runs.length, completed: done.length,
    onTarget: middle(onTarget), energy: middle(energy), runtime: middle(runtime),
    shots: runs.reduce((sum, r) => sum + r.shots, 0), cost: runs.reduce((sum, r) => sum + (cost(r) ?? 0), 0),
  };
}

export function group(runs: Run[], key: (r: Run) => string): Array<Stats & { items: Run[] }> {
  const groups = new Map<string, Run[]>();
  runs.forEach((r) => { const k = key(r); const g = groups.get(k); if (g) g.push(r); else groups.set(k, [r]); });
  return [...groups].map(([name, items]) => ({ ...stats(name, items), items })).sort((a, b) => b.runs - a.runs || a.name.localeCompare(b.name));
}

/** A trend needs runs in at least this many different days, weeks or months. */
export const TREND_MIN = 2;

export const hasTrend = (runs: Run[]) => toTimeBuckets(runs).buckets.filter((b) => b.runs.length > 0).length >= TREND_MIN;

/** The median and the middle half of a figure in each bucket, from the completed runs. */
export function trendOf(buckets: TimeBucket[], value: (r: Run) => number | undefined) {
  return buckets.map((b) => {
    const values = b.runs.filter(completed).flatMap((r) => value(r) ?? []);
    return values.length === 0 ? null : { mid: quantile(values, 0.5)!, low: quantile(values, 0.25)!, high: quantile(values, 0.75)! };
  });
}

/** Completed runs with this figure, per group; the groups with the most runs first. */
export function valuesBy(runs: Run[], key: (r: Run) => string, value: (r: Run) => number | undefined, most = 12) {
  return group(runs.filter((r) => completed(r) && value(r) !== undefined), key).slice(0, most).map((g) => ({ name: g.name, values: g.items.map((r) => value(r)!) }));
}

/** An axis for shares that ends at 100% and starts at a round figure below the lowest value. */
export function shareAxis(values: number[]): { domain: [number, number]; ticks: number[] } {
  const lowest = values.reduce((a, b) => Math.min(a, b), 1);
  const start = lowest >= 0.9 ? 0.9 : lowest >= 0.8 ? 0.8 : lowest >= 0.5 ? 0.5 : 0;
  return { domain: [start, 1], ticks: [0, 1, 2, 3, 4, 5].map((i) => start + ((1 - start) * i) / 5) };
}

/** A round figure at or above the highest value, for an axis that starts at zero. */
export function roundUp(value: number): number {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  return ([1, 2, 5, 10].find((m) => m * power >= value) ?? 10) * power;
}

export interface Failure { cause: string; sdks: string[]; runs: number; last: string }

export function failures(runs: Run[]): Failure[] {
  return group(runs.filter((r) => !completed(r)), (r) => {
    const error = r.summary?.error;
    return error ? [error.type, error.message].filter(Boolean).join(': ') : `No error recorded (${r.status})`;
  }).map((g) => ({
    cause: g.name, runs: g.runs, sdks: [...new Set(g.items.map(sdkLabel))].sort(),
    last: g.items.reduce((latest, r) => (r.created_at > latest ? r.created_at : latest), ''),
  }));
}

export function lowestResults(runs: Run[], n = 10): Run[] {
  return runs.filter((r) => completed(r) && onTarget(r) !== undefined).sort((a, b) => onTarget(a)! - onTarget(b)!).slice(0, n);
}

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** What the figures say, in sentences. Every sentence is computed from the runs; nothing is guessed. */
export function findings(runs: Run[], before: Run[] | null): string[] {
  const all = stats('', runs);
  const out: string[] = [];
  const share = all.completed / all.runs;
  let first = `${all.completed.toLocaleString()} of ${plural(all.runs, 'run')} completed (${percent(share)})`;
  if (before && before.length > 0) {
    const past = before.filter(completed).length / before.length;
    first += Math.abs(share - past) < 0.0005
      ? `, the same share as in the period before (${plural(before.length, 'run')})`
      : `, ${share > past ? 'up' : 'down'} from ${percent(past)} in the period before (${plural(before.length, 'run')})`;
  }
  out.push(`${first}.`);

  const { unit, buckets } = toTimeBuckets(runs);
  if (hasTrend(runs)) {
    const busiest = buckets.reduce((a, b) => (b.runs.length > a.runs.length ? b : a));
    out.push(`The busiest ${unit} was ${unit === 'week' ? `the one from ${busiest.label}` : busiest.label}, with ${plural(busiest.runs.length, 'run')}.`);
    const times = runs.map((r) => new Date(r.created_at).getTime());
    const middle = (times.reduce((a, b) => Math.min(a, b)) + times.reduce((a, b) => Math.max(a, b))) / 2;
    const [early, late] = [runs.filter((_, i) => times[i] <= middle), runs.filter((_, i) => times[i] > middle)].map((half) => ({ n: half.length, share: half.filter(completed).length / half.length }));
    if (early.n >= 10 && late.n >= 10 && Math.abs(late.share - early.share) >= 0.01) {
      out.push(`${percent(early.share)} of runs completed in the first half of the period and ${percent(late.share)} in the second half.`);
    }
  }

  // The algorithm with the most runs for which at least two SDKs have three or more scored runs
  for (const algorithm of group(runs.filter((r) => r.algorithm), (r) => r.algorithm!)) {
    const sdks = group(algorithm.items.filter((r) => completed(r) && onTarget(r) !== undefined), sdkLabel)
      .filter((s) => s.runs >= 3).sort((a, b) => b.onTarget! - a.onTarget!);
    if (sdks.length < 2) continue;
    const [best, worst] = [sdks[0], sdks[sdks.length - 1]];
    out.push(best.onTarget! - worst.onTarget! < 0.0005
      ? `On ${algorithm.name}, ${sdks.length} SDKs reached the same median result: ${percent(best.onTarget!)} of shots on target.`
      : `On ${algorithm.name}, ${best.name} had the highest median share of shots on target (${percent(best.onTarget!)}) and ${worst.name} the lowest (${percent(worst.onTarget!)}).`);
    break;
  }

  const causes = failures(runs);
  if (causes.length > 0) {
    const [top] = causes;
    const cause = top.cause.length > 110 ? `${top.cause.slice(0, 109)}…` : top.cause;
    const tied = causes.filter((c) => c.runs === top.runs).length;
    const failed = causes.reduce((sum, c) => sum + c.runs, 0);
    out.push(tied > 1 && top.runs > 1
      ? `${plural(failed, 'run')} failed, for ${causes.length} different reasons. The ${tied} most frequent had ${top.runs} runs each.`
      : top.runs > 1 && causes.length > 1
      ? `The most frequent of ${plural(causes.length, 'cause')} of failure, with ${plural(top.runs, 'run')}: ${cause}`
      : causes.length > 1
      ? `${plural(failed, 'run')} failed, each for a different reason.`
      : `${plural(failed, 'run')} failed: ${cause}`);
  }
  const weak = runs.filter((r) => completed(r) && (onTarget(r) ?? 1) < 0.5).length;
  if (weak > 0) out.push(`${plural(weak, 'completed run')} had fewer than half of ${weak === 1 ? 'its' : 'their'} shots on target.`);
  if (all.cost > 0) out.push(`The recorded cost was $${all.cost.toFixed(2)}, for ${plural(runs.filter((r) => cost(r)).length, 'run')} with a known price.`);
  return out;
}

export function downloadReportData(runs: Run[], filename: string) {
  exportToCSV(runs.map((r) => ({
    'Run ID': r.run_id, Time: r.created_at, Project: r.project, Algorithm: r.algorithm ?? '', SDK: sdkLabel(r),
    Provider: r.provider, Backend: r.backend_name, 'Job ID': r.job_id ?? '', Status: r.status, Shots: r.shots,
    'Runtime (ms)': r.summary?.runtime_ms ?? '', 'On target': onTarget(r) ?? '', Energy: energy(r) ?? '',
    'Circuit depth': r.summary?.metrics?.['qc.circuit.depth_post'] ?? '', 'Cost (USD)': cost(r) ?? '',
    Error: [r.summary?.error?.type, r.summary?.error?.message].filter(Boolean).join(': '),
  })), filename);
}
