import { formatDuration } from '../../utils/duration';

interface Props {
  queueTime?: number;
  runtime?: number;
}

export default function TimelineChart({ queueTime = 0, runtime = 0 }: Props) {
  if (!queueTime && !runtime) {
    return <div className="text-center py-12 text-dark-text-muted">No timeline data</div>;
  }
  const parts = [
    { label: 'Queue Time', ms: queueTime, color: 'var(--chart-3)' },
    { label: 'Runtime', ms: runtime, color: 'var(--chart-1)' },
  ].filter((p) => p.ms > 0);

  return (
    <div>
      <div className="flex gap-0.5 h-2">
        {parts.map((p) => (
          <div key={p.label} className="rounded-full min-w-[4px]" style={{ flex: p.ms, background: p.color }} />
        ))}
      </div>
      <div className="flex gap-6 mt-3 text-sm">
        {parts.map((p) => (
          <span key={p.label} className="flex items-center gap-2 text-dark-text-muted">
            <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
            {p.label}
            <span className="text-dark-text font-medium tabular-nums">{formatDuration(p.ms)}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
