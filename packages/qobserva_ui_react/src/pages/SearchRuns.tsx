import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useRuns } from '../utils/useRuns';
import RunsTable from '../components/RunsTable';
import { useRemembered } from '../utils/pageMemory';
import { matchesRunSearch } from '../utils/runSearch';

export default function SearchRuns() {
  const [searchTerm, setSearchTerm] = useRemembered('search', '');
  const navigate = useNavigate();

  const { data: runs = [], isLoading } = useRuns();

  const filteredRuns = searchTerm.trim() ? runs.filter(run => matchesRunSearch(run, searchTerm)) : [];

  const handleRunClick = (runId: string) => {
    navigate(`/runs/${runId}`);
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && filteredRuns.length === 1) {
      // If only one result, navigate directly
      handleRunClick(filteredRuns[0].run_id);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-2xl font-semibold text-heading">Search Runs</h1>
        </div>
        <p className="text-dark-text-muted">Search for runs by ID, project, provider, backend, or status</p>
      </div>

      {/* Search Input */}
      <div className="card">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-dark-text-muted" size={20} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Enter run ID, job ID, project, SDK, provider, backend, or status..."
            className="field w-full pl-12 py-3 text-base"
            autoFocus
          />
        </div>
        {searchTerm && (
          <p className="text-sm text-dark-text-muted mt-3">
            {isLoading ? 'Searching...' : `${filteredRuns.length} run${filteredRuns.length !== 1 ? 's' : ''} found`}
            {filteredRuns.length === 1 && ' (Press Enter to view)'}
          </p>
        )}
      </div>

      {/* Results */}
      {searchTerm && (
        <div className="card">
          {isLoading ? (
            <div className="text-center py-12 text-dark-text-muted">Searching...</div>
          ) : filteredRuns.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-dark-text-muted mb-2">No runs found</p>
              <p className="text-sm text-dark-text-muted">Try a different search term</p>
            </div>
          ) : (
            <div className="space-y-2">
              <RunsTable runs={filteredRuns} />
            </div>
          )}
        </div>
      )}

      {/* Help Text */}
      {!searchTerm && (
        <div className="card">
          <h3 className="font-semibold text-heading mb-4">How to Search</h3>
          <ul className="space-y-2 text-sm text-dark-text-muted">
            <li>• <strong className="text-dark-text">By Run ID:</strong> Enter the full or partial run ID</li>
            <li>• <strong className="text-dark-text">By Project:</strong> Search by project name</li>
            <li>• <strong className="text-dark-text">By Provider:</strong> Filter by provider (e.g., "ibm", "aws")</li>
            <li>• <strong className="text-dark-text">By Backend:</strong> Search by backend name</li>
            <li>• <strong className="text-dark-text">By Status:</strong> Filter by status (e.g., "success", "failed")</li>
          </ul>
        </div>
      )}
    </div>
  );
}
