import { ReactNode, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronRight, Copy, Moon, Sun } from 'lucide-react';
import { apiService, Settings as SettingsData } from '../services/api';
import CopyBlock from '../components/CopyBlock';
import { setTheme, useTheme } from '../utils/theme';

function Section({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="card grid gap-5 lg:grid-cols-[18rem_1fr]">
      <div>
        <h2 className="font-semibold text-heading">{title}</h2>
        <p className="text-sm text-dark-text-muted mt-1">{text}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Facts({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <dl className="divide-y divide-dark-border/60 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex flex-wrap gap-x-6 gap-y-1 py-2.5 first:pt-0 last:pb-0">
          <dt className="w-40 text-dark-text-muted">{label}</dt>
          <dd className="flex-1 min-w-0 break-words text-dark-text">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function HowTo({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group mt-4 border-t border-dark-border/60 pt-3">
      <summary className="flex items-center gap-1.5 cursor-pointer list-none text-sm font-medium text-primary">
        <ChevronRight size={15} className="transition-transform group-open:rotate-90" /> {title}
      </summary>
      <div className="mt-3 space-y-3 text-sm text-dark-text-muted">{children}</div>
    </details>
  );
}

const Code = ({ children }: { children: ReactNode }) => <code className="font-mono text-[13px] text-dark-text">{children}</code>;

function versions(s: SettingsData): Array<[string, string]> {
  return [
    ['QObserva', s.qobserva_version], ['Agent', s.qobserva_agent_version], ['Collector', s.qobserva_collector_version],
    ['Local', s.qobserva_local_version], ['Python', s.python_version],
  ].map(([name, v]) => [name!, v && v !== 'unknown' ? v : 'Not installed here']);
}

export default function Settings() {
  const theme = useTheme();
  const [copied, setCopied] = useState(false);
  const { data: settings, isLoading } = useQuery({ queryKey: ['settings'], queryFn: () => apiService.getSettings(), staleTime: 0 });
  const docker = settings?.data_dir === '/data';
  const onThisMachine = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

  const copyVersions = async (s: SettingsData) => {
    try {
      await navigator.clipboard.writeText(versions(s).map(([name, v]) => `${name}: ${v}`).join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Copying is blocked in this browser; the versions are on screen
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-heading mb-1">Settings</h1>
        <p className="text-sm text-dark-text-muted">Your copy of QObserva on this computer</p>
      </div>

      <Section title="Appearance" text="Saved in this browser.">
        <div className="flex gap-3" role="group" aria-label="Theme">
          {([['dark', 'Dark', Moon], ['light', 'Light', Sun]] as const).map(([value, label, Icon]) => (
            <button
              key={value} type="button" aria-pressed={theme === value} onClick={() => setTheme(value)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
                theme === value ? 'border-primary bg-primary/10 text-primary' : 'border-dark-border text-dark-text hover:border-primary/60'
              }`}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>
      </Section>

      {isLoading ? (
        <div className="card text-dark-text-muted">Loading...</div>
      ) : !settings ? (
        <div className="card text-dark-text-muted">The collector is not answering. Check that <Code>qobserva up</Code> is still running.</div>
      ) : (
        <>
          <Section title="Record runs" text="How your programs reach this collector.">
            <Facts rows={[
              ['Runs stored', (settings.runs ?? 0).toLocaleString()],
              ...(docker || !settings.endpoint ? [] : [['Endpoint', <Code>{settings.endpoint}</Code>] as [string, ReactNode]]),
            ]} />
            <Link to="/get-started" className="btn-secondary inline-flex items-center gap-1.5 mt-4">Example programs for each SDK <ChevronRight size={15} /></Link>
          </Section>

          <Section title="Data" text="Runs are stored on this computer and sent nowhere else.">
            <p className="text-sm text-dark-text-muted mb-2">{docker ? 'Folder in the container (Docker volume docker_qobserva_data)' : 'Folder'}</p>
            <CopyBlock label="the folder" text={settings.data_dir} />
            <HowTo title="Back up or move your data">
              <p>Everything is in this folder: the index (<Code>qobserva.sqlite3</Code>) and one folder per run under <Code>artifacts</Code>.</p>
              {docker ? (
                <>
                  <p>Copy it out of the container:</p>
                  <CopyBlock label="the command" text="docker cp docker-collector-1:/data ./qobserva-backup" />
                  <p>To store it elsewhere, change the volume in <Code>docker/docker-compose.yml</Code> and restart.</p>
                </>
              ) : (
                <ol className="list-decimal list-inside space-y-1.5">
                  <li>Stop QObserva with <Code>qobserva down</Code>.</li>
                  <li>Copy the whole folder. That copy is your backup.</li>
                  <li>To use another folder, set <Code>QOBSERVA_DATA_DIR</Code> to it before <Code>qobserva up</Code>.</li>
                </ol>
              )}
            </HowTo>
          </Section>

          <Section title="Access" text="Who can open this dashboard and send runs.">
            <Facts rows={[
              ['Dashboard', onThisMachine ? 'Opened from this computer' : `Opened from another computer, as ${window.location.hostname}`],
              ['Token', settings.token_required ? 'On: programs must send it' : 'Off: programs on this computer can send runs without one'],
            ]} />
            <HowTo title={settings.token_required ? 'Change or turn off the token' : 'Require a token'}>
              <p>Set <Code>QOBSERVA_LOCAL_TOKEN</Code> to a long random value, both before <Code>qobserva up</Code> and where your programs run. If you let other computers open the dashboard, it asks them for the token as the password. Remove the variable and restart to turn it off.</p>
            </HowTo>
          </Section>

          <Section title="Versions" text="Include these when you report a problem.">
            <Facts rows={versions(settings)} />
            <div className="flex flex-wrap items-center gap-3 mt-4">
              <button type="button" className="btn-secondary inline-flex items-center gap-1.5" onClick={() => copyVersions(settings)}>
                {copied ? <Check size={15} className="text-success" /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy versions'}
              </button>
              <a className="text-sm text-primary hover:underline" href="https://github.com/BuildersArk/qobserva/issues" target="_blank" rel="noopener noreferrer">Report a problem</a>
              <a className="text-sm text-primary hover:underline" href="https://qobserva.com/docs.html" target="_blank" rel="noopener noreferrer">Documentation</a>
            </div>
          </Section>
        </>
      )}
    </div>
  );
}
