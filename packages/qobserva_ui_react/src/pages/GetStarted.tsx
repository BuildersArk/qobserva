import { ReactNode, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { apiService } from '../services/api';
import { QUICK_STARTS } from '../utils/quickStart';
import { useHost } from '../utils/host';
import { sdkLabel } from '../utils/sdk';
import CopyBlock from '../components/CopyBlock';

const DEFAULT_ENDPOINT = 'http://127.0.0.1:8080/v1/ingest/run-event';

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className="flex-shrink-0 h-7 w-7 rounded-full bg-primary/10 text-primary text-sm font-semibold flex items-center justify-center">{n}</span>
      <div className="flex-1 min-w-0 space-y-2.5 pt-0.5">
        <h2 className="font-semibold text-heading">{title}</h2>
        {children}
      </div>
    </li>
  );
}

interface Props {
  place?: string; // where the runs go
  connect?: { title: string; content: ReactNode }; // an extra step before running the program
}

/** Shown on Home until the first run arrives, and from Settings at any time. */
export default function GetStarted({ place = 'the data stays on this computer', connect }: Props) {
  const { unavailable } = useHost();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [sdk, setSdk] = useState(QUICK_STARTS[0]);
  const [seen, setSeen] = useState<string | null>(null); // the newest run when the page opened
  const { data: newest, isError } = useQuery({
    queryKey: ['newest-run'],
    queryFn: async () => {
      const [run] = await apiService.getRuns({ limit: 1 });
      setSeen((before) => before ?? run?.run_id ?? '');
      return run ?? null;
    },
    refetchInterval: 2500,
    gcTime: 0,
  });
  const { data: settings } = useQuery({ queryKey: ['settings'], queryFn: () => apiService.getSettings() });
  const arrived = newest && seen !== null && newest.run_id !== seen ? newest : null;
  const otherEndpoint = settings?.endpoint?.startsWith('http://127.0.0.1:') && settings.endpoint !== DEFAULT_ENDPOINT ? settings.endpoint : null;

  const open = (path: string) => {
    ['runs', 'filters', 'algorithms'].forEach((key) => client.invalidateQueries({ queryKey: [key] }));
    navigate(path);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 py-4">
      <div>
        <h1 className="text-2xl font-semibold text-heading mb-1.5">Record your first run</h1>
        <p className="text-dark-text-muted">Add one decorator to the function that runs your circuit. Your code and its results stay the same, and {place}.</p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="SDK">
        {QUICK_STARTS.map((q) => (
          <button
            key={q.sdk} type="button" aria-pressed={q === sdk} onClick={() => setSdk(q)}
            className={`px-3.5 py-2 rounded-lg border text-sm font-medium transition-colors ${
              q === sdk ? 'bg-primary-dark border-primary-dark text-white' : 'bg-dark-surface border-dark-border text-dark-text hover:border-primary/60'
            }`}
          >
            {q.name}
          </button>
        ))}
      </div>

      <ol className="card space-y-7">
        <Step n={1} title={`Install QObserva for ${sdk.name}`}>
          <CopyBlock key={sdk.sdk} label="the install command" text={`pip install qobserva "qobserva-agent[${sdk.extra}]"`} />
          {sdk.note && <p className="text-xs text-dark-text-muted">{sdk.note}</p>}
        </Step>
        <Step n={2} title="Save this as first_run.py">
          <CopyBlock key={sdk.sdk} label="the program" text={sdk.code} />
        </Step>
        {connect && <Step n={3} title={connect.title}>{connect.content}</Step>}
        <Step n={connect ? 4 : 3} title="Run it">
          {settings?.token_required && (
            <p className="text-xs text-dark-text-muted">This collector needs a token: set <code className="font-mono text-dark-text">QOBSERVA_LOCAL_TOKEN</code> to the same value in the terminal you run it from.</p>
          )}
          {otherEndpoint && (
            <p className="text-xs text-dark-text-muted">This collector uses another port: first set <code className="font-mono text-dark-text">QOBSERVA_ENDPOINT={otherEndpoint}</code> in the same terminal.</p>
          )}
          <CopyBlock label="the run command" text="python first_run.py" />
        </Step>
      </ol>

      <div className={`card flex flex-wrap items-center gap-3 ${arrived ? '!border-success/60' : ''}`} role="status">
        {arrived ? (
          <>
            <CheckCircle2 className="text-success" size={20} />
            <div className="flex-1">
              <p className="font-semibold text-heading">Run received</p>
              <p className="text-sm text-dark-text-muted">{sdkLabel(arrived)} on {arrived.backend_name}, {arrived.status}</p>
            </div>
            <button type="button" className="btn-secondary" onClick={() => open('/')}>Go to Home</button>
            <button type="button" className="btn-primary inline-flex items-center gap-1.5" onClick={() => open(`/runs/${arrived.run_id}`)}>
              Open the run <ArrowRight size={15} />
            </button>
          </>
        ) : isError ? (
          <p className="text-sm text-error">{unavailable}</p>
        ) : (
          <>
            <span className="relative flex h-2.5 w-2.5">
              <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary" />
            </span>
            <p className="text-sm text-dark-text-muted">Waiting for your run. It appears here within a few seconds.</p>
          </>
        )}
      </div>
    </div>
  );
}
