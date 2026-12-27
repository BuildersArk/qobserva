import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeftRight } from 'lucide-react';
import { apiService } from '../services/api';
import { useRuns } from '../utils/useRuns';
import RunSelector from '../components/RunSelector';
import RunInfoHeader from '../components/compare/RunInfoHeader';
import MetricComparison from '../components/compare/MetricComparison';
import CountsComparison from '../components/compare/CountsComparison';
import AtAGlance from '../components/compare/AtAGlance';
import SetupDifferences from '../components/compare/SetupDifferences';
import ExpectationComparison from '../components/compare/ExpectationComparison';
import { CircuitComparison, GateComparison } from '../components/compare/CircuitComparison';
import TopKComparison from '../components/compare/TopKComparison';

export default function Compare() {
  const [searchParams, setSearchParams] = useSearchParams();
  
  const { data: runs = [], isLoading: runsLoading } = useRuns();

  // Initialize from URL params or defaults
  const [runAId, setRunAId] = useState(() => searchParams.get('runA') || '');
  const [runBId, setRunBId] = useState(() => searchParams.get('runB') || '');

  // Set defaults when runs load (only once, if no URL params)
  useEffect(() => {
    if (runs.length > 0 && !runAId && !runBId && !searchParams.get('runA') && !searchParams.get('runB')) {
      const defaultA = runs[0]?.run_id || '';
      const defaultB = runs.length > 1 ? (runs[1]?.run_id || '') : defaultA;
      setRunAId(defaultA);
      setRunBId(defaultB);
      setSearchParams({ runA: defaultA, runB: defaultB }, { replace: true });
    }
  }, [runs, runAId, runBId, searchParams, setSearchParams]);

  // Update URL params when selections change
  useEffect(() => {
    const params = new URLSearchParams();
    if (runAId) params.set('runA', runAId);
    if (runBId) params.set('runB', runBId);
    setSearchParams(params, { replace: true });
  }, [runAId, runBId, setSearchParams]);

  // Fetch full run data
  const { data: runAData, isLoading: loadingA } = useQuery({
    queryKey: ['run', runAId],
    queryFn: () => apiService.getRun(runAId),
    enabled: !!runAId,
    retry: 2,
  });

  const { data: runBData, isLoading: loadingB } = useQuery({
    queryKey: ['run', runBId],
    queryFn: () => apiService.getRun(runBId),
    enabled: !!runBId,
    retry: 2,
  });

  if (runsLoading) {
    return <div className="text-center py-12 text-dark-text-muted">Loading runs...</div>;
  }

  const isLoading = loadingA || loadingB;
  const hasData = runAData && runBData;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-2xl font-semibold text-heading">Compare Runs</h1>
          <button type="button" className="btn-secondary flex items-center gap-2" onClick={() => { setRunAId(runBId); setRunBId(runAId); }}>
            <ArrowLeftRight size={15} />Swap A and B
          </button>
        </div>
        <p className="text-dark-text-muted">Select two runs to compare metrics, quality, and performance</p>
      </div>
      
      {/* Run Selectors */}
      <div className="grid grid-cols-2 gap-5">
        <RunSelector
          runs={runs}
          value={runAId}
          onChange={setRunAId}
          label="Run A"
          placeholder="Search for first run..."
        />
        <RunSelector
          runs={runs}
          value={runBId}
          onChange={setRunBId}
          label="Run B"
          placeholder="Search for second run..."
        />
      </div>

      {/* Comparison Content */}
      {isLoading && (
        <div className="text-center py-12 text-dark-text-muted">Loading run data...</div>
      )}

      {!isLoading && hasData && runAId && runBId && (
        <>
          {/* Run Info Headers */}
          <div className="grid grid-cols-2 gap-5">
            <RunInfoHeader 
              event={runAData.event} 
              runId={runAId}
              label="Run A"
            />
            <RunInfoHeader 
              event={runBData.event} 
              runId={runBId}
              label="Run B"
            />
          </div>

          <AtAGlance runA={runAData} runB={runBData} />
          <SetupDifferences a={runAData.event} b={runBData.event} />
          <CountsComparison a={runAData.event} b={runBData.event} />
          <ExpectationComparison a={runAData.event} b={runBData.event} />
          <CircuitComparison
            runs={[
              { name: `Run A: ${runAData.event.backend.name}`, color: 'var(--chart-1)', event: runAData.event },
              { name: `Run B: ${runBData.event.backend.name}`, color: 'var(--chart-2)', event: runBData.event },
            ]}
          />
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(26rem,100%),1fr))] gap-5 empty:hidden">
            <GateComparison a={runAData.event} b={runBData.event} />
            <TopKComparison
              runA={{ event: runAData.event, analysis: runAData.analysis, runId: runAId, label: 'Run A' }}
              runB={{ event: runBData.event, analysis: runBData.analysis, runId: runBId, label: 'Run B' }}
            />
          </div>
          <MetricComparison runA={runAData} runB={runBData} />
        </>
      )}

      {!isLoading && !hasData && (runAId || runBId) && (
        <div className="text-center py-12 text-dark-text-muted">
          Please select both runs to compare
        </div>
      )}
    </div>
  );
}
