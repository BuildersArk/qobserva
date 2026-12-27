import { addDays, addMonths, addWeeks, differenceInCalendarDays, format, startOfDay, startOfMonth, startOfWeek } from 'date-fns';
import { Run } from '../services/api';

export interface TimeBucket {
  label: string;
  title: string;
  start: string; // RFC 3339, as the API filters expect
  end: string;
  runs: Run[];
}

const rfc3339 = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');

/** Every day, week or month between the first and last run, including the empty ones. */
export function toTimeBuckets(runs: Run[]): { unit: 'day' | 'week' | 'month'; buckets: TimeBucket[] } {
  if (runs.length === 0) return { unit: 'day', buckets: [] };
  const times = runs.map((r) => new Date(r.created_at).getTime());
  const first = new Date(times.reduce((a, b) => Math.min(a, b)));
  const last = new Date(times.reduce((a, b) => Math.max(a, b)));
  const days = differenceInCalendarDays(last, first) + 1;
  const [unit, start, next, pattern] =
    days <= 31 ? (['day', startOfDay, addDays, 'MMM d'] as const)
    : days <= 200 ? (['week', (d: Date) => startOfWeek(d, { weekStartsOn: 1 }), addWeeks, 'MMM d'] as const)
    : (['month', startOfMonth, addMonths, 'MMM yyyy'] as const);

  const byStart = new Map<number, TimeBucket>();
  for (let d = start(first); d <= last; d = next(d, 1)) {
    const label = format(d, pattern);
    byStart.set(d.getTime(), {
      label,
      title: unit === 'week' ? `Week of ${label}` : label,
      start: rfc3339(d),
      end: rfc3339(new Date(next(d, 1).getTime() - 1000)),
      runs: [],
    });
  }
  runs.forEach((run, i) => byStart.get(start(new Date(times[i])).getTime())?.runs.push(run));
  return { unit, buckets: [...byStart.values()] };
}
