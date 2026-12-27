import { Event } from '../../services/api';
import { outcomeShares, overlap } from '../../utils/outcomes';
import OutcomeOverlay from '../charts/OutcomeOverlay';

export default function CountsComparison({ a, b }: { a: Event; b: Event }) {
  const sharesA = outcomeShares(a);
  const sharesB = outcomeShares(b);
  if (!sharesA && !sharesB) return null;
  const series = [
    { name: 'Run A', color: 'var(--chart-1)', shares: sharesA },
    { name: 'Run B', color: 'var(--chart-2)', shares: sharesB },
  ].flatMap((s) => (s.shares ? [{ ...s, shares: s.shares }] : []));
  const differentSdks = a.software?.sdk?.name !== b.software?.sdk?.name;
  return (
    <div className="card">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h3 className="font-semibold text-heading">Outcomes side by side</h3>
          <p className="text-xs text-dark-text-muted mt-0.5">
            Share of each outcome, so runs with different shots compare.
            {differentSdks && ' SDKs can write the qubits of an outcome in a different order.'}
          </p>
        </div>
        {sharesA && sharesB && (
          <div className="text-right flex-shrink-0" title="The part of the two distributions that is the same (1 minus the total variation distance)">
            <p className="text-2xl font-semibold text-heading tabular-nums">{(overlap(sharesA, sharesB) * 100).toFixed(1)}%</p>
            <p className="text-xs text-dark-text-muted">overlap</p>
          </div>
        )}
      </div>
      <OutcomeOverlay series={series} />
      {series.length < 2 && <p className="text-xs text-dark-text-muted mt-2">{sharesA ? 'Run B' : 'Run A'} recorded no outcomes.</p>}
    </div>
  );
}
