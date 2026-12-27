import { useNavigate } from 'react-router-dom';
import { useRuns } from '../utils/useRuns';
import BackendComparison from '../components/BackendComparison';
import MetricCard from '../components/MetricCard';
import ProviderRuns from '../components/charts/ProviderRuns';
import QualityScatter from '../components/charts/QualityScatter';
import RuntimeTrend from '../components/charts/RuntimeTrend';
import ShotsDistribution from '../components/charts/ShotsDistribution';
import { formatDuration } from '../utils/duration';
import { median } from '../utils/median';

interface Props {
  filters?: {
    project?: string;
    provider?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    algorithm?: string;
  };
}

function toQuery(filters?: Props['filters'], extra?: Record<string, string | undefined>) {
  const params = new URLSearchParams();
  const merged = { ...(filters || {}), ...(extra || {}) };
  Object.entries(merged).forEach(([k, v]) => {
    if (v) params.set(k, v);
  });
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export default function Analytics({ filters }: Props) {
  const navigate = useNavigate();
  
  const { data: runs = [], isLoading } = useRuns(filters);

  if (isLoading) {
    return <div className="text-center py-12 text-dark-text-muted">Loading...</div>;
  }

  const open = (extra?: Record<string, string>) => navigate(`/runs-filtered${toQuery(filters, extra)}`);
  const succeeded = runs.filter((r) => r.status === 'success').length;
  const runtime = median(runs.flatMap((r) => (r.summary?.runtime_ms ? [r.summary.runtime_ms] : [])));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-heading mb-1">Run Analytics</h1>
        <p className="text-sm text-dark-text-muted">How your runs, backends and results compare over time</p>
      </div>

      {runs.length === 0 ? (
        <div className="card text-center py-12 text-dark-text-muted">No runs match these filters</div>
      ) : (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            <MetricCard label="Total runs" value={runs.length.toLocaleString()} clickable onClick={() => open()} />
            <MetricCard label="Success rate" value={`${((succeeded / runs.length) * 100).toFixed(1)}%`} clickable onClick={() => open({ type: 'success' })} />
            <MetricCard label="Backends" value={new Set(runs.map((r) => r.backend_name)).size.toLocaleString()} clickable onClick={() => open({ type: 'backends' })} />
            <MetricCard label="Median runtime" value={runtime === null ? 'Not recorded' : formatDuration(runtime)} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <ProviderRuns runs={runs} onSelect={open} />
            <RuntimeTrend runs={runs} />
          </div>

          <BackendComparison runs={runs} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <QualityScatter
              runs={runs}
              title="Circuit depth and result quality"
              metric="qc.circuit.depth_post"
              xLabel="Circuit depth"
              formatX={(v) => v.toLocaleString()}
              needs="A run needs its executed circuit and target_bitstrings in benchmark_params."
            />
            <QualityScatter
              runs={runs}
              title="Cost and result quality"
              metric="qc.cost.estimated_usd"
              xLabel="Cost (USD)"
              formatX={(v) => `$${Number(v.toPrecision(3))}`}
              needs="A run needs a reported cost and target_bitstrings in benchmark_params."
            />
          </div>

          <ShotsDistribution runs={runs} />
        </>
      )}
    </div>
  );
}
