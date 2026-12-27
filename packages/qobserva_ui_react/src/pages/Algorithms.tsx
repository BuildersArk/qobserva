import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiService } from '../services/api';
import { useRuns } from '../utils/useRuns';
import RunsTable from '../components/RunsTable';
import MetricCard from '../components/MetricCard';
import BackendComparison from '../components/BackendComparison';
import { useRemembered } from '../utils/pageMemory';
import { qubitsOf } from '../utils/circuitSize';
import UnnamedRuns from '../components/algorithms/UnnamedRuns';
import SdkComparison from '../components/algorithms/SdkComparison';
import { median } from '../utils/median';
import { sdkLabel } from '../utils/sdk';

interface Props {
  filters?: {
    project?: string;
    provider?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
  };
}

export default function Algorithms({ filters }: Props) {
  const [selectedAlgorithm, setSelectedAlgorithm] = useRemembered('algorithm', '');
  const [size, setSize] = useRemembered<number | null>('qubits', null);

  // Fetch algorithms list
  const { data: algorithms = [], isLoading: algorithmsLoading } = useQuery({
    queryKey: ['algorithms'],
    queryFn: () => apiService.getAlgorithms(),
  });

  // Auto-select first algorithm if available
  useEffect(() => {
    // Also when the last run of the selected algorithm was renamed
    if (algorithms.length > 0 && !algorithms.some((a) => a.name === selectedAlgorithm)) {
      setSelectedAlgorithm(algorithms[0].name);
    }
  }, [algorithms, selectedAlgorithm, setSelectedAlgorithm]);

  // Fetch runs for selected algorithm
  const { data: allRuns = [], isLoading: runsLoading } = useRuns({ ...filters, algorithm: selectedAlgorithm }, !!selectedAlgorithm);

  // Fetch all runs to calculate overall metrics for comparison
  const { data: overallRuns = [] } = useRuns(filters);

  // Calculate derived values BEFORE conditional returns
  const sizes = [...new Set(allRuns.flatMap((r) => qubitsOf(r) ?? []))].sort((a, b) => a - b);
  const chosenSize = size !== null && sizes.includes(size) ? size : null;
  const algorithmRuns = chosenSize === null ? allRuns : allRuns.filter((r) => qubitsOf(r) === chosenSize);
  // SDK, runtime and benchmark params come with the run list (include_summary),
  // so no per-run requests are needed.

  // Values the owner of the run recorded in benchmark_params, such as a VQE energy.
  const recorded = Object.entries({ energy: 'Energy', expected_success_rate: 'Expected success rate', approximation_ratio: 'Approximation ratio' })
    .map(([key, label]) => ({ label, values: algorithmRuns.flatMap((r) => r.summary?.benchmark_params?.[key] ?? []) }))
    .filter((r) => r.values.length > 0);
  const completed = (runs: typeof allRuns) => (runs.length > 0 ? (runs.filter((r) => r.status === 'success').length / runs.length) * 100 : 0);
  const sdks = new Set(algorithmRuns.map(sdkLabel));
  const shots = median(algorithmRuns.flatMap((r) => r.shots || []));

  // Early returns ONLY after all hooks
  if (algorithmsLoading) {
    return <div className="text-center py-12 text-dark-text-muted">Loading algorithms...</div>;
  }

  const unnamed = <UnnamedRuns runs={overallRuns} onNamed={setSelectedAlgorithm} />;

  if (algorithms.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-2xl font-semibold text-heading">Algorithm Analytics</h1>
          </div>
          <p className="text-dark-text-muted">Algorithm-specific performance analysis and benchmarking</p>
        </div>
        
        <div className="card text-center py-12">
          <h2 className="text-xl font-semibold text-heading mb-4">No Algorithm-Tagged Runs Found</h2>
          <p className="text-dark-text-muted mb-4">
            Tag your runs with an <code className="bg-dark-bg px-2 py-1 rounded text-primary">algorithm</code> tag to see algorithm-specific metrics.
          </p>
          <p className="text-sm text-dark-text-muted">
            Example:
          </p>
          <pre className="bg-dark-bg p-4 rounded-lg text-left text-sm text-dark-text overflow-x-auto mt-4">
{`@observe_run(
    project="my_project",
    tags={
        "sdk": "qiskit",
        "algorithm": "vqe"  # Add this tag
    }
)`}
          </pre>
        </div>
        {unnamed}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-2xl font-semibold text-heading">Algorithm Analytics</h1>
        </div>
        <p className="text-dark-text-muted">The same algorithm on every SDK and backend you ran it on</p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Algorithm">
        {algorithms.map((algo) => (
          <button
            key={algo.name} type="button" aria-pressed={selectedAlgorithm === algo.name} onClick={() => setSelectedAlgorithm(algo.name)}
            className={`px-3.5 py-2 rounded-lg border text-sm font-medium transition-colors ${
              selectedAlgorithm === algo.name ? 'bg-primary border-primary text-white' : 'bg-dark-surface border-dark-border text-dark-text hover:border-primary/60'
            }`}
          >
            {algo.name}<span className={`ml-2 text-xs tabular-nums ${selectedAlgorithm === algo.name ? 'text-white/80' : 'text-dark-text-muted'}`}>{algo.count.toLocaleString()}</span>
          </button>
        ))}
        {sizes.length > 1 && (
          <select className="field ml-auto" aria-label="Circuit size" value={chosenSize ?? ''} onChange={(e) => setSize(e.target.value ? Number(e.target.value) : null)}>
            <option value="">All circuit sizes</option>
            {sizes.map((n) => <option key={n} value={n}>{n} qubit{n === 1 ? '' : 's'}</option>)}
          </select>
        )}
      </div>

      {!selectedAlgorithm ? (
        <div className="card text-center py-12">
          <p className="text-dark-text-muted">Select an algorithm to view metrics.</p>
        </div>
      ) : runsLoading ? (
        <div className="text-center py-12 text-dark-text-muted">Loading algorithm data...</div>
      ) : algorithmRuns.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-dark-text-muted">No runs found for selected algorithm with current filters.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            <MetricCard label="Total runs" value={algorithmRuns.length.toLocaleString()} />
            <MetricCard label="Completed" value={`${completed(algorithmRuns).toFixed(1)}%`} change={`All algorithms: ${completed(overallRuns).toFixed(1)}%`} />
            <MetricCard label="SDKs" value={sdks.size.toLocaleString()} change={[...sdks].join(', ')} />
            <MetricCard label="Median shots" value={shots === null ? 'Exact' : Math.round(shots).toLocaleString()} />
          </div>

          {unnamed}
          <SdkComparison key={`${selectedAlgorithm} ${chosenSize}`} runs={algorithmRuns} />
          <BackendComparison runs={algorithmRuns} />

          {recorded.length > 0 && (
            <div className="card">
              <h3 className="font-semibold text-heading">Recorded values</h3>
              <p className="text-xs text-dark-text-muted mt-0.5 mb-3">From the benchmark_params of these runs.</p>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-dark-border text-xs text-dark-text-muted text-right">
                    <th className="font-medium py-2 px-3 text-left">Value</th>
                    {['Runs', 'Lowest', 'Median', 'Highest'].map((h) => <th key={h} className="font-medium py-2 px-3">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {recorded.map(({ label, values }) => (
                    <tr key={label} className="border-b border-dark-border/60 last:border-0 text-right tabular-nums">
                      <td className="py-2.5 px-3 text-left font-medium text-heading">{label}</td>
                      <td className="py-2.5 px-3">{values.length}</td>
                      {[Math.min(...values), median(values)!, Math.max(...values)].map((v, i) => <td key={i} className="py-2.5 px-3">{v.toFixed(4)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Algorithm Runs Table */}
          <div className="card">
            <h3 className="font-semibold mb-4 text-heading">
              {selectedAlgorithm} Runs
            </h3>
            <RunsTable 
              runs={algorithmRuns}
            />
          </div>
        </>
      )}
    </div>
  );
}
