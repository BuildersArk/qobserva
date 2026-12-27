import { useNavigate } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { Event } from '../../services/api';
import { format } from 'date-fns';
import CopyableRunId from '../CopyableRunId';

interface Props {
  event: Event;
  runId: string;
  label: string;
}

export default function RunInfoHeader({ event, runId, label }: Props) {
  const navigate = useNavigate();

  return (
    <div className="card">
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h3 className="font-semibold text-heading">{label}</h3>
            <div className="flex items-center gap-2">
              <CopyableRunId runId={runId} />
              <button
                onClick={() => navigate(`/runs/${runId}`)}
                className="flex items-center gap-1 text-primary hover:text-primary/80 text-sm transition-colors"
                title="View run details"
              >
                <ExternalLink size={14} />
              </button>
            </div>
          </div>
          <dl className="grid grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-2 text-sm">
            {[
              ['Project', event.project],
              ['Provider', event.backend.provider],
              ['Backend', event.backend.name],
              ['SDK', [event.software?.sdk?.name ?? event.tags?.sdk, event.software?.sdk?.version].filter(Boolean).join(' ') || 'Not recorded'],
              ['Algorithm', event.tags?.algorithm ?? 'Not tagged'],
              ['Time', event.created_at ? format(new Date(event.created_at), 'MMM dd, HH:mm') : 'Not recorded'],
            ].map(([name, value]) => (
              <div key={name} className="min-w-0">
                <dt className="text-xs text-dark-text-muted">{name}</dt>
                <dd className="font-medium truncate" title={value}>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
