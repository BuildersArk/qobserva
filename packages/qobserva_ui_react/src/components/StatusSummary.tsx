import { Run } from '../services/api';

const COLOR: Record<string, string> = { success: 'var(--chart-success)', failed: 'var(--chart-error)' };

function countBy(runs: Run[], key: (r: Run) => string): Array<[string, number]> {
  const counts = new Map<string, number>();
  runs.forEach((r) => counts.set(key(r), (counts.get(key(r)) ?? 0) + 1));
  return [...counts].sort(([, a], [, b]) => b - a);
}

interface Props {
  runs: Run[];
  selected: string | null;
  onSelect: (status: string | null) => void;
  onAllBackends: () => void;
}

/** Runs by status (click one to filter the table) and the most used backends. */
export default function StatusSummary({ runs, selected, onSelect, onAllBackends }: Props) {
  const statuses = countBy(runs, (r) => r.status);
  const backends = countBy(runs, (r) => r.backend_name);
  const top = backends[0]?.[1] ?? 1;
  return (
    <div className="card flex flex-col gap-5">
      <div>
        <h3 className="font-semibold text-heading mb-3">Runs by status</h3>
        <div className="flex gap-0.5 h-2">
          {statuses.map(([status, n]) => (
            <div key={status} className="rounded-full min-w-[4px]" style={{ flex: n, background: COLOR[status] ?? 'var(--chart-neutral)' }} />
          ))}
        </div>
        <div className="mt-2 -mx-2">
          {statuses.map(([status, n]) => (
            <button
              key={status}
              type="button"
              aria-pressed={selected === status}
              onClick={() => onSelect(selected === status ? null : status)}
              className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm transition-colors hover:bg-dark-raised ${selected === status ? 'bg-dark-raised' : ''}`}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: COLOR[status] ?? 'var(--chart-neutral)' }} />
              <span className="capitalize">{status}</span>
              <span className="ml-auto font-medium text-heading tabular-nums">{n.toLocaleString()}</span>
              <span className="w-14 text-right text-dark-text-muted tabular-nums">{((n / runs.length) * 100).toFixed(1)}%</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-heading">Top backends</h3>
          {backends.length > 5 && (
            <button type="button" onClick={onAllBackends} className="text-xs text-primary hover:underline">All {backends.length}</button>
          )}
        </div>
        <div className="space-y-2.5">
          {backends.slice(0, 5).map(([name, n]) => (
            <div key={name} className="text-sm">
              <div className="flex justify-between gap-3">
                <span className="truncate" title={name}>{name}</span>
                <span className="text-dark-text-muted tabular-nums">{n.toLocaleString()}</span>
              </div>
              <div className="h-1 mt-1 rounded-full bg-dark-raised">
                <div className="h-1 rounded-full" style={{ width: `${(n / top) * 100}%`, background: 'var(--chart-1)' }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
