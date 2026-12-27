import type { Run } from '../services/api';
import { sdkLabel } from './sdk';

export const qubitsOf = (run: Run): number | undefined => run.summary?.metrics?.['qc.circuit.num_qubits'];

/** The number of qubits that most SDKs ran, so that their runs can be compared; then the one with the most runs. */
export function sharedSize(runs: Run[]): number | undefined {
  const sizes = new Map<number, { sdks: Set<string>; runs: number }>();
  runs.forEach((r) => {
    const size = qubitsOf(r);
    if (size === undefined || r.status !== 'success') return;
    const seen = sizes.get(size) ?? { sdks: new Set<string>(), runs: 0 };
    seen.sdks.add(sdkLabel(r));
    seen.runs += 1;
    sizes.set(size, seen);
  });
  return [...sizes].sort(([, a], [, b]) => b.sdks.size - a.sdks.size || b.runs - a.runs)[0]?.[0];
}
