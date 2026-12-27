import { useMemo, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { Run } from '../services/api';
import { formatDuration } from '../utils/duration';
import { median } from '../utils/median';

type Column = 'runs' | 'success' | 'shots' | 'runtime';

const COLUMNS: Array<[Column, string]> = [
  ['runs', 'Runs'],
  ['success', 'Success rate'],
  ['shots', 'Average shots'],
  ['runtime', 'Median runtime'],
];

/** Every backend with its real numbers, sortable by any of them. */
export default function BackendComparison({ runs }: { runs: Run[] }) {
  const [sort, setSort] = useState<Column>('runs');
  const rows = useMemo(() => {
    const groups = new Map<string, Run[]>();
    runs.forEach((r) => {
      const key = `${r.provider}\n${r.backend_name}`;
      groups.set(key, [...(groups.get(key) ?? []), r]);
    });
    return [...groups.values()].map((group) => ({
      name: group[0].backend_name,
      provider: group[0].provider,
      runs: group.length,
      success: (group.filter((r) => r.status === 'success').length / group.length) * 100,
      shots: group.reduce((sum, r) => sum + r.shots, 0) / group.length,
      runtime: median(group.flatMap((r) => (r.summary?.runtime_ms ? [r.summary.runtime_ms] : []))),
    }));
  }, [runs]);
  const sorted = [...rows].sort((a, b) => (b[sort] ?? -1) - (a[sort] ?? -1) || b.runs - a.runs);

  return (
    <div className="card">
      <h3 className="font-semibold text-heading mb-3">Backends compared</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-dark-border text-xs text-dark-text-muted">
              <th className="text-left font-medium py-2 px-3">Backend</th>
              <th className="text-left font-medium py-2 px-3">Provider</th>
              {COLUMNS.map(([key, label]) => (
                <th key={key} aria-sort={sort === key ? 'descending' : undefined} className="font-medium py-2 px-3">
                  <button type="button" onClick={() => setSort(key)} className={`flex items-center gap-1 ml-auto hover:text-dark-text ${sort === key ? 'text-heading' : ''}`}>
                    <ArrowDown size={12} className={sort === key ? '' : 'invisible'} />
                    {label}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((b) => (
              <tr key={`${b.provider}/${b.name}`} className="border-b border-dark-border/60 last:border-0">
                <td className="py-2.5 px-3 font-medium text-heading">{b.name}</td>
                <td className="py-2.5 px-3 text-dark-text-muted">{b.provider}</td>
                <td className="py-2.5 px-3 text-right tabular-nums">{b.runs.toLocaleString()}</td>
                <td className="py-2.5 px-3">
                  <div className="flex items-center justify-end gap-3">
                    <div className="hidden md:block w-24 h-1.5 rounded-full bg-dark-raised">
                      <div className="h-1.5 rounded-full" style={{ width: `${b.success}%`, background: 'var(--chart-success)' }} />
                    </div>
                    <span className="w-14 text-right tabular-nums">{b.success.toFixed(1)}%</span>
                  </div>
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums">{Math.round(b.shots).toLocaleString()}</td>
                <td className="py-2.5 px-3 text-right tabular-nums">{b.runtime === null ? '—' : formatDuration(b.runtime)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
