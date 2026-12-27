import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download } from 'lucide-react';
import { Run } from '../services/api';
import { format } from 'date-fns';
import { exportRunsToCSV } from '../utils/export';
import CopyableRunId from './CopyableRunId';
import Pagination from './Pagination';
import StatusBadge from './StatusBadge';
import { useRemembered } from '../utils/pageMemory';
import { sdkLabel } from '../utils/sdk';
import { EXACT_TOOLTIP, shotsLabel } from '../utils/shots';

interface Props {
  runs: Run[];
  highlightShots?: boolean; // When true, highlight shots column and show run_id
  title?: string; // Optional title for export filename
  showDownloadButton?: boolean; // Show download button inline with heading
}

const PAGE_SIZE = 50;

export default function RunsTable({ runs, highlightShots = false, title, showDownloadButton = false }: Props) {
  const navigate = useNavigate();
  const [page, setPage] = useRemembered('page', 0);

  // Back to the first page when the list itself changes (filters, search, status slice), not on every re-render.
  const listKey = `${runs.length}:${runs[0]?.run_id ?? ''}:${runs[runs.length - 1]?.run_id ?? ''}`;
  const shownList = useRef(listKey);
  useEffect(() => {
    if (shownList.current !== listKey) setPage(0);
    shownList.current = listKey;
  }, [listKey, setPage]);

  const handleRowClick = (runId: string) => {
    navigate(`/runs/${runId}`);
  };

  const handleDownload = () => {
    const filename = title ? `qobserva-${title.toLowerCase().replace(/\s+/g, '-')}` : 'qobserva-runs';
    exportRunsToCSV(runs, filename);
  };

  return (
    <div>
      {showDownloadButton && (
        <div className="flex justify-end mb-4">
          <button
            onClick={handleDownload}
            className="btn-secondary flex items-center gap-2"
            title="Download as CSV"
          >
            <Download size={16} />
            Download CSV
          </button>
        </div>
      )}
      <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-dark-border">
            <th className="text-left py-2 px-3 text-xs font-medium text-dark-text-muted">Run ID</th>
            <th className="text-left py-2 px-3 text-xs font-medium text-dark-text-muted">Time</th>
            <th className="text-left py-2 px-3 text-xs font-medium text-dark-text-muted">Project</th>
            <th className="text-left py-2 px-3 text-xs font-medium text-dark-text-muted">SDK</th>
            <th className="text-left py-2 px-3 text-xs font-medium text-dark-text-muted">Provider</th>
            <th className="text-left py-2 px-3 text-xs font-medium text-dark-text-muted">Backend</th>
            <th className="text-left py-2 px-3 text-xs font-medium text-dark-text-muted">Job ID</th>
            <th className="text-left py-2 px-3 text-xs font-medium text-dark-text-muted">Status</th>
            <th className={`text-right py-2 px-3 text-xs font-medium ${
              highlightShots ? 'text-primary bg-primary/10' : 'text-dark-text-muted'
            }`}>
              Shots
            </th>
          </tr>
        </thead>
        <tbody>
          {runs.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((run) => (
            <tr
              key={run.run_id}
              onClick={() => handleRowClick(run.run_id)}
              className="border-b border-dark-border/60 last:border-0 hover:bg-dark-raised/70 cursor-pointer transition-colors"
            >
              <td className="py-2.5 px-3 text-sm text-dark-text">
                <CopyableRunId runId={run.run_id} />
              </td>
              <td className="py-2.5 px-3 text-sm text-dark-text">
                {format(new Date(run.created_at), 'MMM dd, HH:mm')}
              </td>
              <td className="py-2.5 px-3 text-sm text-dark-text">{run.project}</td>
              <td className="py-2.5 px-3 text-sm text-dark-text">{sdkLabel(run)}</td>
              <td className="py-2.5 px-3 text-sm text-dark-text">{run.provider}</td>
              <td className="py-2.5 px-3 text-sm text-dark-text">{run.backend_name}</td>
              <td className="py-2.5 px-3 text-sm text-dark-text" onClick={(e) => run.job_id && e.stopPropagation()}>{run.job_id ? <CopyableRunId runId={run.job_id} /> : <span className="text-dark-text-muted">—</span>}</td>
              <td className="py-2.5 px-3">
                <StatusBadge status={run.status} />
              </td>
              <td title={run.shots === 0 ? EXACT_TOOLTIP : undefined} className={`py-2.5 px-3 text-sm text-right tabular-nums font-medium ${
                highlightShots ? 'text-primary bg-primary/5' : 'text-dark-text'
              }`}>
                {shotsLabel(run.shots, run.shots === 0)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <Pagination page={page} pageSize={PAGE_SIZE} total={runs.length} onPageChange={setPage} />
    </div>
  );
}

// Export download button component for inline use with headings
export function RunsTableDownloadButton({ runs, title }: { runs: Run[]; title?: string }) {
  const handleDownload = () => {
    const filename = title ? `qobserva-${title.toLowerCase().replace(/\s+/g, '-')}` : 'qobserva-runs';
    exportRunsToCSV(runs, filename);
  };

  return (
    <button
      onClick={handleDownload}
      className="btn-secondary flex items-center gap-2 whitespace-nowrap"
      title="Download as CSV"
    >
      <Download size={16} />
      Download CSV
    </button>
  );
}
