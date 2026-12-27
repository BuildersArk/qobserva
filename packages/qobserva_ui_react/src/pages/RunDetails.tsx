import { useState, useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiService } from '../services/api';
import MetricCard from '../components/MetricCard';
import CountsChart from '../components/charts/CountsChart';
import TimelineChart from '../components/charts/TimelineChart';
import TopKDominance from '../components/runDetails/TopKDominance';
import EffectiveSupport from '../components/runDetails/EffectiveSupport';
import EntropyMetrics from '../components/runDetails/EntropyMetrics';
import ShotEfficiency from '../components/runDetails/ShotEfficiency';
import RuntimeMetrics from '../components/runDetails/RuntimeMetrics';
import ExecutionTimeBreakdown from '../components/runDetails/ExecutionTimeBreakdown';
import ExpectationValues from '../components/runDetails/ExpectationValues';
import BatchResults from '../components/runDetails/BatchResults';
import AnnealingDetails from '../components/runDetails/AnnealingDetails';
import CircuitDetails from '../components/runDetails/CircuitDetails';
import JobTimeline from '../components/runDetails/JobTimeline';
import ExecutionOptions from '../components/runDetails/ExecutionOptions';
import ProviderJob from '../components/runDetails/ProviderJob';
import { EXACT_TOOLTIP, knownQueueMs, sampledShots, shotsLabel } from '../utils/shots';
import InputOptions from '../components/runDetails/InputOptions';
import { calculateRunMetrics } from '../utils/runMetrics';
import { checkTagWarnings } from '../utils/tagWarnings';
import { AlertTriangle, BarChart3, ChevronDown, ChevronUp, CircuitBoard, FileJson, FileText, Info, Sigma, Timer } from 'lucide-react';
import RunTabs, { RunTab } from '../components/runDetails/RunTabs';
import AlgorithmEditor from '../components/algorithms/AlgorithmEditor';
import CopyableRunId from '../components/CopyableRunId';
import { formatDuration } from '../utils/duration';
import StatusBadge from '../components/StatusBadge';

/** Version as stored on the run event (JSON); tolerates null and non-strings. */
function formatStoredVersion(v: unknown): string {
  if (v == null || v === '') return '—';
  if (typeof v === 'string') {
    const t = v.trim();
    return t.length > 0 ? `v${t}` : '—';
  }
  return `v${String(v)}`;
}

export default function RunDetails() {
  const { runId } = useParams<{ runId: string }>();
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    rawMetadata: false,
    rawEvent: false,
    rawAnalysis: false,
  });
  
  const [searchParams, setSearchParams] = useSearchParams();

  const { data, isLoading, error } = useQuery({
    queryKey: ['run', runId],
    queryFn: () => apiService.getRun(runId!),
    enabled: !!runId,
    retry: 2,
  });

  // Calculate all run metrics - must be before conditional returns (Rules of Hooks)
  const runMetrics = useMemo(() => {
    if (!data) return {};
    return calculateRunMetrics(data.event, data.analysis);
  }, [data]);
  
  // Extract values safely - must be before conditional returns
  const event = data?.event;
  const analysis = data?.analysis;
  const metrics = analysis?.metrics || {};
  const entropy = metrics['qc.quality.shannon_entropy_bits'];
  const counts = event?.artifacts?.counts?.histogram || {};
  const totalStates = Object.keys(counts).length;
  // Runs without sampled counts (e.g. qml.probs, Braket probability) chart their probabilities instead.
  const probabilities = event?.artifacts?.probabilities?.values;
  const showProbabilities = totalStates === 0 && !!probabilities && Object.keys(probabilities).length > 0;
  
  // Check for tag-based warnings (conservative, only for clearly test/error scenarios)
  const tagWarning = useMemo(() => {
    if (!event?.tags) return null;
    return checkTagWarnings(event.tags);
  }, [event?.tags]);

  if (isLoading) {
    return <div className="text-center py-12 text-dark-text-muted">Loading...</div>;
  }

  if (error || !data || !event || !analysis) {
    return (
      <div className="text-center py-12">
        <p className="text-dark-text-muted mb-4">Run not found</p>
        <p className="text-sm text-dark-text-muted">Run ID: {runId}</p>
      </div>
    );
  }

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const circuitMetrics = event.program?.circuit_metrics;
  const depth = circuitMetrics?.depth_post ?? circuitMetrics?.depth_pre;
  const hasCircuit = !!event.program?.circuit || Object.keys(event.program?.circuit_metrics ?? {}).length > 0;
  const hasStatistics = runMetrics.top1Probability !== undefined || runMetrics.effectiveSupportSize !== undefined ||
    runMetrics.uniqueStates !== undefined || (entropy !== undefined && entropy !== null);
  const outcomes = totalStates || Object.keys(probabilities ?? {}).length;
  const values = event.artifacts?.expectations?.length ?? 0;
  const count = (n: number, one: string) => `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}`;
  const tabs: RunTab[] = [
    {
      key: 'results', label: 'Results', icon: BarChart3,
      hint: outcomes ? count(outcomes, 'outcome')
        : values ? count(values, 'expectation value')
        : metrics['qc.optimization.energy'] !== undefined ? 'Energy'
        : 'None recorded',
    },
    ...(hasStatistics ? [{ key: 'statistics', label: 'Statistics', icon: Sigma, hint: 'Entropy, top states' }] : []),
    ...(hasCircuit ? [{
      key: 'circuit', label: 'Circuit', icon: CircuitBoard,
      hint: circuitMetrics?.num_qubits !== undefined
        ? `${count(circuitMetrics.num_qubits, 'qubit')}${depth !== undefined ? `, depth ${depth}` : ''}`
        : 'Diagram and source',
    }] : []),
    {
      key: 'execution', label: 'Execution', icon: Timer,
      hint: event.execution.provider_job ? 'Timing, provider job' : 'Timing',
    },
    { key: 'details', label: 'Details', icon: FileJson, hint: 'Versions, raw data' },
  ];
  const tab = tabs.find((t) => t.key === searchParams.get('tab'))?.key ?? 'results';

  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-center gap-3 mb-1.5">
          <h1 className="text-2xl font-semibold text-heading">{event.backend.name}</h1>
          <StatusBadge status={event.execution.status} />
          <Link to={`/reports?run=${encodeURIComponent(runId!)}`} className="btn-secondary ml-auto inline-flex items-center gap-1.5"><FileText size={15} /> Create report</Link>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-dark-text-muted">
          <span>{event.project}</span>
          {event.software?.sdk?.name && <span>{event.software.sdk.name} {event.software.sdk.version}</span>}
          {event.created_at && <span>{new Date(event.created_at).toLocaleString()}</span>}
          <CopyableRunId runId={runId || ''} truncate={false} />
          <AlgorithmEditor key={runId} event={event} />
        </div>
        {event.annotations?.leading_zeros_restored && (
          <p className="mt-2 text-xs text-dark-text-muted">
            QObserva 0.1.5 and older dropped the leading zeros of Cirq outcomes (00 was saved as 0). They are restored here; the saved run is unchanged.
          </p>
        )}
      </div>

      {/* Tag-based Warning (if applicable) */}
      {tagWarning && (
        <div className={`card border-l-4 ${
          tagWarning.severity === 'warn' 
            ? 'border-warning bg-warning/10' 
            : 'border-primary bg-primary/10'
        }`}>
          <div className="flex items-start gap-3">
            {tagWarning.severity === 'warn' ? (
              <AlertTriangle className="text-warning mt-0.5 flex-shrink-0" size={20} />
            ) : (
              <Info className="text-primary mt-0.5 flex-shrink-0" size={20} />
            )}
            <div className="flex-1">
              <h4 className={`font-semibold mb-1 ${
                tagWarning.severity === 'warn' ? 'text-warning' : 'text-primary'
              }`}>
                {tagWarning.severity === 'warn' ? 'Test Scenario Warning' : 'Tag Information'}
              </h4>
              <p className="text-sm text-dark-text">{tagWarning.message}</p>
              {tagWarning.tagContext && (
                <p className="text-xs text-dark-text-muted mt-2">
                  Tag context: {tagWarning.tagContext}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Results the agent could not read (returned object not recognized, or cloud job not awaited) */}
      {(event.artifacts?.unrecognized || event.artifacts?.pending_job) && (
        <div className="card border-l-4 border-warning bg-warning/10">
          <div className="flex items-start gap-3">
            <AlertTriangle className="text-warning mt-0.5 flex-shrink-0" size={20} />
            <div className="flex-1">
              <h4 className="font-semibold mb-1 text-warning">No results recorded</h4>
              {event.artifacts?.pending_job ? (
                <p className="text-sm text-dark-text">
                  The run returned a cloud job before it finished
                  {event.artifacts.pending_job.job_id ? (
                    <> (job <span className="font-mono">{event.artifacts.pending_job.job_id}</span>)</>
                  ) : null}
                  . Add <span className="font-mono">await_result=True</span> to <span className="font-mono">@observe_run</span> to wait for it and record its results.
                </p>
              ) : (
                <p className="text-sm text-dark-text">
                  QObserva could not read results from the returned object
                  {event.artifacts?.unrecognized?.type ? (
                    <> (<span className="font-mono">{event.artifacts.unrecognized.type}</span>)</>
                  ) : null}
                  . Return the SDK's result object (for example <span className="font-mono">job.result()</span>) from the decorated function.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Key figures: only the ones this run has */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-4">
        {metrics['qc.quality.success_probability'] !== undefined && (
          <MetricCard label="Shots on target" value={`${(metrics['qc.quality.success_probability'] * 100).toFixed(1)}%`} />
        )}
        {metrics['qc.optimization.energy'] !== undefined && (
          <MetricCard label="Energy" value={metrics['qc.optimization.energy'].toFixed(4)} />
        )}
        <MetricCard
          label="Shots"
          value={shotsLabel(event.execution.shots, event.execution.exact)}
          title={event.execution.exact ? EXACT_TOOLTIP : undefined}
        />
        {event.execution.runtime_ms ? <MetricCard label="Runtime" value={formatDuration(event.execution.runtime_ms)} /> : null}
        {circuitMetrics?.num_qubits !== undefined && <MetricCard label="Qubits" value={String(circuitMetrics.num_qubits)} />}
        {depth !== undefined && <MetricCard label="Circuit depth" value={String(depth)} />}
        {metrics['qc.cost.estimated_usd'] ? <MetricCard label="Cost" value={`$${metrics['qc.cost.estimated_usd'].toFixed(4)}`} /> : null}
      </div>

      <RunTabs tabs={tabs} selected={tab} onSelect={(key) => setSearchParams({ tab: key }, { replace: true })} />

      {tab === 'results' && (<>
      {/* Insights */}
      {analysis.insights && analysis.insights.length > 0 && (
        <div className="card">
          <h3 className="font-semibold mb-4 text-heading">Insights</h3>
          <div className="space-y-2">
            {analysis.insights.map((insight, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-lg ${
                  insight.severity === 'critical'
                    ? 'bg-error/20 border border-error/30 text-error'
                    : insight.severity === 'warn'
                    ? 'bg-warning/20 border border-warning/30 text-warning'
                    : 'bg-primary/20 border border-primary/30 text-primary'
                }`}
              >
                {insight.summary}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Energy Metrics (for D-Wave/optimization problems) */}
      {metrics['qc.optimization.energy'] !== undefined && (
        <div className="card">
          <h3 className="font-semibold mb-4 text-heading">Optimization Results</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
            <div className="flex flex-col">
              <span className="text-dark-text-muted mb-1">Energy</span>
              <span className="text-dark-text font-medium text-lg">
                {metrics['qc.optimization.energy'].toFixed(6)}
              </span>
            </div>
            {metrics['qc.optimization.energy_stderr'] !== undefined && (
              <div className="flex flex-col">
                <span className="text-dark-text-muted mb-1">Energy Std Error</span>
                <span className="text-dark-text font-medium">
                  {metrics['qc.optimization.energy_stderr'].toFixed(6)}
                </span>
              </div>
            )}
            {metrics['qc.optimization.approximation_ratio'] !== undefined && (
              <div className="flex flex-col">
                <span className="text-dark-text-muted mb-1">Approximation Ratio</span>
                <span className={`font-medium ${
                  metrics['qc.optimization.approximation_ratio'] <= 1.1 
                    ? 'text-success' 
                    : metrics['qc.optimization.approximation_ratio'] <= 2.0
                    ? 'text-warning'
                    : 'text-error'
                }`}>
                  {metrics['qc.optimization.approximation_ratio'].toFixed(4)}x
                </span>
                <span className="text-xs text-dark-text-muted mt-1">
                  {metrics['qc.optimization.approximation_ratio'] <= 1.1 
                    ? 'Excellent (near ground state)' 
                    : metrics['qc.optimization.approximation_ratio'] <= 2.0
                    ? 'Good'
                    : 'Needs improvement'}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Expectation values (Estimator, expval, Braket expectation/variance) */}
      {event.artifacts?.expectations && event.artifacts.expectations.length > 0 && (
        <ExpectationValues expectations={event.artifacts.expectations} />
      )}

        {showProbabilities ? (
          <div className="card">
            <h3 className="font-semibold mb-2 text-heading">Measurement Probabilities</h3>
            <p className="text-sm text-dark-text-muted mb-4">
              Probability of each basis state as returned by the run (no sampled shots). Shows the top 20 most likely outcomes.
            </p>
            <CountsChart
              counts={probabilities!}
              valueName="Probability"
              table
              formatValue={(v) => v.toFixed(4)}
            />
          </div>
        ) : (
          <div className="card">
            <h3 className="font-semibold mb-2 text-heading">Measurement Results</h3>
            <p className="text-sm text-dark-text-muted mb-4">
              Distribution of measurement outcomes (bitstrings) and how many times each was observed. Shows the top 20 most frequent outcomes.
            </p>
            <CountsChart counts={event.artifacts?.counts?.histogram || {}} table />
          </div>
        )}

      {/* Per-execution results (sweeps, shot vectors, multiple PUBs) */}
      {event.artifacts?.batches && event.artifacts.batches.length > 0 && (
        <BatchResults batches={event.artifacts.batches} />
      )}

      {/* D-Wave embedding quality */}
      {event.artifacts?.annealing && <AnnealingDetails annealing={event.artifacts.annealing} />}

      </>)}

      {tab === 'statistics' && (<>
      {/* Top-K Dominance */}
      {runMetrics.top1Probability !== undefined && (
        <TopKDominance 
          top1={runMetrics.top1Probability}
          top5={runMetrics.top5Probability || 0}
          top10={runMetrics.top10Probability || 0}
        />
      )}
      
      {/* Effective Support Size */}
      {runMetrics.effectiveSupportSize !== undefined && (
        <EffectiveSupport 
          effectiveSupportSize={runMetrics.effectiveSupportSize}
          totalStates={totalStates}
        />
      )}
      
      {/* Entropy Metrics */}
      {entropy !== undefined && entropy !== null && (
        <EntropyMetrics 
          entropy={entropy}
          idealEntropy={runMetrics.idealEntropy}
          entropyRatio={runMetrics.entropyRatio}
        />
      )}
      
      {/* Shot Efficiency */}
      {runMetrics.uniqueStates !== undefined && event.execution?.shots && (
        <ShotEfficiency 
          uniqueStates={runMetrics.uniqueStates}
          shots={event.execution.shots}
          uniqueStatesRatio={runMetrics.uniqueStatesRatio || 0}
          collisionRate={runMetrics.collisionRate || 0}
        />
      )}
      
      </>)}

      {tab === 'circuit' && (<>
      {/* Circuit metrics, diagram and source (from circuit=, a Runtime job's circuits, or a PennyLane QNode) */}
      {((event.program?.circuit_metrics && Object.keys(event.program.circuit_metrics).length > 0) ||
        event.program?.circuit) && (
        <CircuitDetails metrics={event.program?.circuit_metrics} text={event.program?.circuit} />
      )}

      </>)}

      {tab === 'execution' && (<>
        <div className="card">
          <h3 className="font-semibold mb-4 text-heading">Execution Timeline</h3>
          <TimelineChart 
            queueTime={event.execution.queue_ms}
            runtime={event.execution.runtime_ms}
          />
        </div>

      {/* Provider's job (IBM job id, program, mode, usage) to correlate with the provider's console */}
      {event.execution.provider_job && (
        <ProviderJob job={event.execution.provider_job} execution={event.execution} />
      )}

      {/* Provider-reported job timeline (IBM Runtime job metrics, Braket task metadata) */}
      {event.execution.timeline && (event.execution.timeline.created || event.execution.timeline.finished) && (
        <JobTimeline execution={event.execution} />
      )}

      {/* Error suppression / mitigation options (Qiskit Runtime) */}
      {event.execution.options && <ExecutionOptions options={event.execution.options} />}

      {/* Full submitted options (IBM's "Input options") */}
      {event.execution.input_options && <InputOptions options={event.execution.input_options} />}

      {/* Runtime Metrics */}
      {runMetrics.runtimePerShot !== undefined && event.execution?.runtime_ms !== undefined && (
        <RuntimeMetrics 
          runtimeMs={event.execution.runtime_ms || 0}
          queueMs={knownQueueMs(event)}
          shots={sampledShots(event.execution)}
          runtimePerShot={runMetrics.runtimePerShot}
          classification={runMetrics.runtimeClassification || 'unknown'}
        />
      )}

      {/* Execution time breakdown (CPU / QPU / queue / post-processing) when provided by backend */}
      {(metrics['qc.time.cpu_s'] != null || metrics['qc.time.qpu_s'] != null ||
        metrics['qc.time.queue_s'] != null || metrics['qc.time.post_processing_s'] != null) && (
        <ExecutionTimeBreakdown
          cpuTimeS={metrics['qc.time.cpu_s']}
          qpuTimeS={metrics['qc.time.qpu_s']}
          queueTimeS={metrics['qc.time.queue_s']}
          postProcessingTimeS={metrics['qc.time.post_processing_s']}
        />
      )}

      </>)}

      {tab === 'details' && (<>
      {/* Metadata - Moved to top for quick reference */}
      <div className="card">
        <h3 className="font-semibold mb-4 text-heading">Run Information</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div className="flex flex-col">
            <span className="text-dark-text-muted mb-1">Project</span>
            <span className="text-dark-text font-medium">{event.project}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-dark-text-muted mb-1">Provider</span>
            <span className="text-dark-text font-medium">{event.backend.provider}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-dark-text-muted mb-1">Backend</span>
            <span className="text-dark-text font-medium">{event.backend.name}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-dark-text-muted mb-1">Status</span>
            <span className={`font-medium ${
              event.execution.status === 'success'
                ? 'text-success'
                : event.execution.status === 'failed'
                ? 'text-error'
                : 'text-dark-text-muted'
            }`}>
              {event.execution.status}
            </span>
          </div>
        </div>

        {/* QObserva versions for this run (event payload; not the live Settings install) */}
        <div className="mt-4 pt-4 border-t border-dark-border">
          <h4 className="text-sm font-semibold text-heading mb-1">QObserva components (this run)</h4>
          <p className="text-xs text-dark-text-muted mb-3">
            Versions stored with this run&apos;s telemetry. Missing values show as — (e.g. runs recorded before this field existed, or not present in the payload).
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div className="flex flex-col">
              <span className="text-dark-text-muted mb-1">QObserva (meta)</span>
              <span className="text-dark-text font-medium">
                {formatStoredVersion(event.software?.qobserva_version)}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-dark-text-muted mb-1">QObserva Agent</span>
              <span className="text-dark-text font-medium">
                {formatStoredVersion(event.software?.agent_version)}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-dark-text-muted mb-1">QObserva Collector</span>
              <span className="text-dark-text font-medium">
                {formatStoredVersion(event.software?.collector_version)}
              </span>
            </div>
          </div>
        </div>
        
        {/* SDK / Python (quantum stack) */}
        {(event.software?.sdk || event.software?.python_version) && (
          <div className="mt-4 pt-4 border-t border-dark-border">
            <h4 className="text-sm font-semibold text-heading mb-3">Software environment</h4>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
              {event.software.sdk?.name && (
                <div className="flex flex-col">
                  <span className="text-dark-text-muted mb-1">SDK</span>
                  <span className="text-dark-text font-medium">
                    {event.software.sdk.name}
                    {event.software.sdk.version && (
                      <span className="text-dark-text-muted ml-1">v{event.software.sdk.version}</span>
                    )}
                  </span>
                </div>
              )}
              {event.software.python_version && (
                <div className="flex flex-col">
                  <span className="text-dark-text-muted mb-1">Python</span>
                  <span className="text-dark-text font-medium">{event.software.python_version}</span>
                </div>
              )}
            </div>
          </div>
        )}
        
        {event.event_id && (
          <div className="mt-4 pt-4 border-t border-dark-border">
            <div className="flex flex-col">
              <span className="text-dark-text-muted text-sm mb-1">Event ID</span>
              <span className="text-dark-text font-mono text-xs">{event.event_id}</span>
            </div>
          </div>
        )}
      </div>

      {/* Detailed Metadata (Expandable) */}
      <div className="card">
        <button
          onClick={() => toggleSection('rawMetadata')}
          className="w-full flex items-center justify-between text-left"
        >
          <h3 className="font-semibold text-heading">Detailed Metadata</h3>
          {expandedSections.rawMetadata ? (
            <ChevronUp className="text-dark-text-muted" />
          ) : (
            <ChevronDown className="text-dark-text-muted" />
          )}
        </button>
        
        {expandedSections.rawMetadata && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="flex justify-between">
                <span className="text-dark-text-muted">Run ID:</span>
                <span className="text-dark-text font-mono text-xs">{event.run_id}</span>
              </div>
              {event.event_id && (
                <div className="flex justify-between">
                  <span className="text-dark-text-muted">Event ID:</span>
                  <span className="text-dark-text font-mono text-xs">{event.event_id}</span>
                </div>
              )}
              {event.created_at && (
                <div className="flex justify-between">
                  <span className="text-dark-text-muted">Created At:</span>
                  <span className="text-dark-text">{new Date(event.created_at).toLocaleString()}</span>
                </div>
              )}
            </div>
            
            {/* Raw Metadata JSON */}
            <div className="mt-4">
              <h4 className="text-sm font-semibold text-dark-text-muted mb-2">Raw Metadata (JSON)</h4>
              <pre className="bg-dark-bg border border-dark-border rounded-lg p-4 text-xs text-dark-text overflow-auto max-h-96">
                {JSON.stringify({
                  project: event.project,
                  backend: event.backend,
                  run_id: event.run_id,
                  event_id: event.event_id || undefined,
                  created_at: event.created_at || undefined,
                  execution: {
                    status: event.execution.status,
                    shots: event.execution.shots,
                    runtime_ms: event.execution.runtime_ms,
                    queue_ms: event.execution.queue_ms,
                  },
                }, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </div>

      {/* Raw Event Data */}
      <div className="card">
        <button
          onClick={() => toggleSection('rawEvent')}
          className="w-full flex items-center justify-between text-left"
        >
          <h3 className="font-semibold text-heading">Raw Event Data</h3>
          {expandedSections.rawEvent ? (
            <ChevronUp className="text-dark-text-muted" />
          ) : (
            <ChevronDown className="text-dark-text-muted" />
          )}
        </button>
        {expandedSections.rawEvent && (
          <div className="mt-4">
            <pre className="bg-dark-bg border border-dark-border rounded-lg p-4 text-xs text-dark-text overflow-auto max-h-96">
              {JSON.stringify(event, null, 2)}
            </pre>
          </div>
        )}
      </div>

      {/* Raw Analytics Data */}
      <div className="card">
        <button
          onClick={() => toggleSection('rawAnalysis')}
          className="w-full flex items-center justify-between text-left"
        >
          <h3 className="font-semibold text-heading">Raw Analytics Data</h3>
          {expandedSections.rawAnalysis ? (
            <ChevronUp className="text-dark-text-muted" />
          ) : (
            <ChevronDown className="text-dark-text-muted" />
          )}
        </button>
        {expandedSections.rawAnalysis && (
          <div className="mt-4">
            <div className="mb-4">
              <h4 className="text-sm font-semibold text-dark-text-muted mb-2">Metrics</h4>
              <pre className="bg-dark-bg border border-dark-border rounded-lg p-4 text-xs text-dark-text overflow-auto max-h-64">
                {JSON.stringify(metrics, null, 2)}
              </pre>
            </div>
            {analysis.insights && analysis.insights.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold text-dark-text-muted mb-2">Insights</h4>
                <pre className="bg-dark-bg border border-dark-border rounded-lg p-4 text-xs text-dark-text overflow-auto max-h-64">
                  {JSON.stringify(analysis.insights, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
      </>)}
    </div>
  );
}
