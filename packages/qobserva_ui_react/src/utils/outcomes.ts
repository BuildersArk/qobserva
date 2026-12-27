import { Event } from '../services/api';

/** The share of each outcome, from the measured counts or the exact probabilities; undefined when the run has neither. */
export function outcomeShares(event: Event): Record<string, number> | undefined {
  const values = event.artifacts?.counts?.histogram ?? event.artifacts?.probabilities?.values;
  const entries = Object.entries(values ?? {});
  const total = entries.reduce((sum, [, n]) => sum + Number(n), 0);
  return total > 0 ? Object.fromEntries(entries.map(([outcome, n]) => [outcome, Number(n) / total])) : undefined;
}

/** How much two distributions have in common: 1 when identical, 0 when no outcome is shared (1 - total variation distance). */
export function overlap(a: Record<string, number>, b: Record<string, number>): number {
  return Object.entries(a).reduce((sum, [outcome, share]) => sum + Math.min(share, b[outcome] ?? 0), 0);
}
