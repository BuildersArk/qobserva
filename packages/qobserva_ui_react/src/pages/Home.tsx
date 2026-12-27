import { lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import MetricCard from '../components/MetricCard';
import StatusSummary from '../components/StatusSummary';
import RunsTable, { RunsTableDownloadButton } from '../components/RunsTable';
import { useRemembered } from '../utils/pageMemory';
import { useHost } from '../utils/host';
import { useRuns } from '../utils/useRuns';
import { matchesRunSearch } from '../utils/runSearch';

// The figures and the table do not wait for the chart library.
const RunsOverTime = lazy(() => import('../components/charts/RunsOverTime'));
const GetStarted = lazy(() => import('./GetStarted'));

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

export default function Home({ filters = {} }: Props) {
  const navigate = useNavigate();
  const host = useHost();
  
  // All hooks must be called before any early returns
  const [filteredStatus, setFilteredStatus] = useRemembered<string | null>('status', null);
  const [searchTerm, setSearchTerm] = useRemembered('search', '');
  
  const { data: runs = [], isLoading, isError } = useRuns(filters);

  if (isLoading) {
    return <div className="text-center py-12 text-dark-text-muted">Loading...</div>;
  }

  if (isError) {
    return (
      <div className="card text-center py-12">
        <h1 className="text-lg font-semibold text-heading mb-2">The runs could not be loaded</h1>
        <p className="text-sm text-dark-text-muted">{host.unavailable}</p>
      </div>
    );
  }

  if (runs.length === 0 && !Object.values(filters).some(Boolean)) return <>{host.firstRun ?? <GetStarted />}</>;

  // Calculate KPIs
  const totalRuns = runs.length;
  const successRuns = runs.filter(r => r.status === 'success').length;
  const avgSuccess = totalRuns > 0 ? (successRuns / totalRuns) * 100 : 0;
  const totalShots = runs.reduce((sum, r) => sum + r.shots, 0);
  const avgShots = totalRuns > 0 ? Math.round(totalShots / totalRuns) : 0;
  const uniqueBackends = new Set(runs.map(r => r.backend_name)).size;

  // Filter runs by status for pie chart click, then by the Recent Runs search box
  const displayedRuns = runs.filter(
    r => (!filteredStatus || r.status === filteredStatus) && matchesRunSearch(r, searchTerm)
  );

  // Helper to build filter query string
  const buildFilterQuery = (type: string) => {
    const params = new URLSearchParams({ type });
    if (filters.project) params.set('project', filters.project);
    if (filters.provider) params.set('provider', filters.provider);
    if (filters.status) params.set('status', filters.status);
    if (filters.startDate) params.set('startDate', filters.startDate);
    if (filters.endDate) params.set('endDate', filters.endDate);
    return `/runs-filtered?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <MetricCard 
          label="Total runs" 
          value={totalRuns.toLocaleString()} 
          clickable
          onClick={() => navigate(buildFilterQuery('all'))}
        />
        <MetricCard 
          label="Success rate" 
          value={`${avgSuccess.toFixed(1)}%`} 
          clickable
          onClick={() => navigate(buildFilterQuery('success'))}
        />
        <MetricCard 
          label="Average shots" 
          value={avgShots.toLocaleString()} 
          clickable
          onClick={() => navigate(buildFilterQuery('shots'))}
        />
        <MetricCard 
          label="Backends" 
          value={uniqueBackends.toString()} 
          clickable
          onClick={() => navigate(buildFilterQuery('backends'))}
        />
        <MetricCard 
          label="Total shots" 
          value={totalShots.toLocaleString()} 
          clickable
          onClick={() => navigate(buildFilterQuery('shots'))}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2"><Suspense fallback={<div className="card h-full min-h-[18rem]" />}><RunsOverTime runs={runs} /></Suspense></div>
        <StatusSummary
          runs={runs}
          selected={filteredStatus}
          onSelect={setFilteredStatus}
          onAllBackends={() => navigate(buildFilterQuery('backends'))}
        />
      </div>

      {/* Recent Runs Table */}
      <div className="card">
        <div className="flex items-center gap-3 mb-3">
          <h3 className="font-semibold text-heading whitespace-nowrap">
            {filteredStatus ? `${filteredStatus.charAt(0).toUpperCase() + filteredStatus.slice(1)} Runs` : 'Recent Runs'}
          </h3>
          {filteredStatus && (
            <button type="button" onClick={() => setFilteredStatus(null)} className="text-sm text-primary hover:underline whitespace-nowrap">
              Clear filter
            </button>
          )}
          <div className="relative flex-1 max-w-md ml-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-text-muted" size={15} />
            <input
              type="text"
              aria-label="Search these runs"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Run ID, job ID, project, SDK, backend..."
              className="field w-full pl-9"
            />
          </div>
          <RunsTableDownloadButton runs={displayedRuns} />
        </div>
        {searchTerm.trim() && displayedRuns.length === 0 && (
          <p className="text-sm text-dark-text-muted mb-4">No runs match "{searchTerm.trim()}".</p>
        )}
        <RunsTable runs={displayedRuns} />
      </div>
    </div>
  );
}
