import { useMemo } from 'react';
import { Run } from '../../services/api';

const RANGES: Array<[string, (shots: number) => boolean]> = [
  ['Exact (no shots)', (n) => n === 0],
  ['1 to 100', (n) => n >= 1 && n <= 100],
  ['101 to 1,000', (n) => n > 100 && n <= 1000],
  ['1,001 to 10,000', (n) => n > 1000 && n <= 10000],
  ['10,001 to 100,000', (n) => n > 10000 && n <= 100000],
  ['Over 100,000', (n) => n > 100000],
];

export default function ShotsDistribution({ runs }: { runs: Run[] }) {
  const rows = useMemo(() => RANGES.map(([label, test]) => ({ label, n: runs.filter((r) => test(r.shots || 0)).length })), [runs]);
  const top = Math.max(...rows.map((r) => r.n), 1);
  return (
    <div className="card">
      <h3 className="font-semibold text-heading mb-4">Shots per run</h3>
      <div className="space-y-3 text-sm">
        {rows.map(({ label, n }) => (
          <div key={label} className="flex items-center gap-3">
            <span className="w-36 flex-shrink-0 text-dark-text-muted">{label}</span>
            <div className="flex-1 h-2 rounded-full bg-dark-raised">
              <div className="h-2 rounded-full" style={{ width: `${(n / top) * 100}%`, background: 'var(--chart-1)' }} />
            </div>
            <span className="w-20 text-right tabular-nums">
              {n.toLocaleString()} <span className="text-dark-text-muted">run{n === 1 ? '' : 's'}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
