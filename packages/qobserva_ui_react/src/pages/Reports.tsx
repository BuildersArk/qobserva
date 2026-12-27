import { ReactNode, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { endOfDay, format, startOfDay, startOfMonth, subDays } from 'date-fns';
import { Download, Printer } from 'lucide-react';
import { apiService, Run } from '../services/api';
import RunReport, { RUN_SECTIONS, RunSectionKey, runTitle } from '../components/report/RunReport';
import RunsReport, { unavailable } from '../components/report/RunsReport';
import { useRemembered } from '../utils/pageMemory';
import { downloadReportData, SectionKey, SECTIONS, TEMPLATES } from '../utils/report';
import { sdkLabel } from '../utils/sdk';
import { useRuns } from '../utils/useRuns';

const PERIODS: Array<[string, string]> = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['month', 'This month'], ['all', 'All time'], ['custom', 'Custom dates']];

function periodRange(period: string, from: string, to: string): { start?: Date; end?: Date } {
  const now = new Date();
  if (period === 'all') return {};
  if (period === 'month') return { start: startOfMonth(now), end: now };
  if (period === 'custom') return { start: from ? startOfDay(new Date(`${from}T00:00`)) : undefined, end: to ? endOfDay(new Date(`${to}T00:00`)) : undefined };
  return { start: startOfDay(subDays(now, Number(period) - 1)), end: now };
}

const within = (r: Run, start?: Date, end?: Date) => {
  const t = new Date(r.created_at).getTime();
  return (!start || t >= start.getTime()) && (!end || t <= end.getTime());
};

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-sm"><span className="block font-medium text-dark-text-muted mb-1.5">{label}</span>{children}</label>;
}

function Checks<K extends string>({ options, chosen, onChange, missing = {} }: { options: Array<[K, string]>; chosen: K[]; onChange: (keys: K[]) => void; missing?: Partial<Record<K, string>> }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-dark-text-muted mb-1.5">Sections</legend>
      <div className="space-y-1.5">
        {options.map(([key, label]) => (
          <label key={key} className={`flex items-baseline gap-2 text-sm ${missing[key] ? 'text-dark-text-muted' : 'cursor-pointer'}`}>
            <input type="checkbox" className="accent-primary translate-y-0.5" disabled={!!missing[key]} checked={chosen.includes(key) && !missing[key]} onChange={(e) => onChange(e.target.checked ? [...chosen, key] : chosen.filter((k) => k !== key))} />
            <span>{label}{missing[key] && <span className="block text-xs">{missing[key]}</span>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Controls on the left, the paper on the right. Printing hides everything but the paper. */
function Workbench({ heading, text, title, onTitle, defaultTitle, controls, extra, ready, children }: {
  heading: string; text: string; title: string; onTitle: (t: string) => void; defaultTitle: string; controls: ReactNode; extra?: ReactNode; ready: boolean; children: ReactNode;
}) {
  const name = title.trim() || defaultTitle;
  // Browsers suggest the page title as the PDF's file name
  useEffect(() => {
    const before = document.title;
    document.title = name;
    return () => { document.title = before; };
  }, [name]);
  return (
    <div className="space-y-5 print:space-y-0">
      <div className="print:hidden">
        <h1 className="text-2xl font-semibold text-heading mb-1">{heading}</h1>
        <p className="text-sm text-dark-text-muted">{text}</p>
      </div>
      <div className="flex flex-col xl:flex-row items-start gap-6">
        <div className="card w-full xl:w-72 flex-shrink-0 space-y-5 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] overflow-y-auto print:hidden">
          <div className="space-y-2">
            <button type="button" disabled={!ready} onClick={() => window.print()} className="btn-primary w-full inline-flex items-center justify-center gap-2"><Printer size={16} /> Print or save as PDF</button>
            {extra}
          </div>
          <Field label="Title"><input className="field w-full" value={title} placeholder={defaultTitle} maxLength={120} onChange={(e) => onTitle(e.target.value)} /></Field>
          {controls}
        </div>
        <div className="flex-1 min-w-0 w-full overflow-x-auto print:overflow-visible">{children}</div>
      </div>
    </div>
  );
}

function SingleRun({ runId }: { runId: string }) {
  const { data, isLoading } = useQuery({ queryKey: ['run', runId], queryFn: () => apiService.getRun(runId) });
  const [title, setTitle] = useRemembered('title', '');
  const [sections, setSections] = useRemembered<RunSectionKey[]>('sections', ['results', 'history', 'circuit', 'statistics', 'execution', 'versions']);
  const defaultTitle = data ? runTitle(data.event) : 'Run report';
  return (
    <Workbench
      heading="Run report" text="One run on paper, with what someone else needs to understand and repeat it"
      title={title} onTitle={setTitle} defaultTitle={defaultTitle} ready={!!data}
      controls={<Checks options={RUN_SECTIONS} chosen={sections} onChange={setSections} />}
    >
      {data ? <RunReport title={title.trim() || defaultTitle} event={data.event} analysis={data.analysis} sections={new Set(sections)} />
        : <p className="card text-dark-text-muted">{isLoading ? 'Loading...' : 'Run not found'}</p>}
    </Workbench>
  );
}

// A date without a time already is a local day; Date would read it as midnight UTC
const localDay = (iso: string | null) => (!iso || isNaN(Date.parse(iso)) ? '' : iso.length === 10 ? iso : format(new Date(iso), 'yyyy-MM-dd'));

function ManyRuns({ params }: { params: URLSearchParams }) {
  const { data: runs = [], isLoading, isError } = useRuns();
  const dated = params.has('startDate') || params.has('endDate');
  const asked = TEMPLATES.find((t) => t.key === params.get('report')) ?? TEMPLATES[0];
  const [template, setTemplate] = useRemembered('template', asked.key);
  const [sections, setSections] = useRemembered<SectionKey[]>('sections', asked.sections);
  const [title, setTitle] = useRemembered('title', '');
  const [project, setProject] = useRemembered('project', params.get('project') ?? '');
  const [sdk, setSdk] = useRemembered('sdk', '');
  const [algorithm, setAlgorithm] = useRemembered('algorithm', '');
  const [period, setPeriod] = useRemembered('period', dated ? 'custom' : 'all');
  const [from, setFrom] = useRemembered('from', localDay(params.get('startDate')));
  const [to, setTo] = useRemembered('to', localDay(params.get('endDate')));

  const choices = useMemo(() => {
    const values = (f: (r: Run) => string | null | undefined) => [...new Set(runs.map(f).filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b));
    return { projects: values((r) => r.project), sdks: values(sdkLabel), algorithms: values((r) => r.algorithm) };
  }, [runs]);

  const { chosen, before, periodText } = useMemo(() => {
    const matching = runs.filter((r) => (!project || r.project === project) && (!sdk || sdkLabel(r) === sdk) && (!algorithm || r.algorithm === algorithm));
    const { start, end } = periodRange(period, from, to);
    const chosen = matching.filter((r) => within(r, start, end));
    const length = start && end ? end.getTime() - start.getTime() : 0;
    const before = start && length > 0 ? matching.filter((r) => within(r, new Date(start.getTime() - length), new Date(start.getTime() - 1))) : null;
    const times = chosen.map((r) => r.created_at).sort();
    const [a, b] = [start ?? (times[0] ? new Date(times[0]) : undefined), end ?? (times.length ? new Date(times[times.length - 1]) : undefined)];
    return { chosen, before, periodText: a && b ? `${format(a, 'MMM d, yyyy')} to ${format(b, 'MMM d, yyyy')}` : 'All time' };
  }, [runs, project, sdk, algorithm, period, from, to]);

  const missing = useMemo(() => unavailable(chosen), [chosen]);
  const defaultTitle = `${algorithm || project || 'Quantum runs'}: ${TEMPLATES.find((t) => t.key === template)?.name.toLowerCase() ?? 'custom'} report`;
  const name = title.trim() || defaultTitle;
  const select = (label: string, value: string, set: (v: string) => void, all: string, options: string[]) => (
    <Field label={label}>
      <select className="field w-full" value={value} onChange={(e) => set(e.target.value)}>
        <option value="">{all}</option>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </Field>
  );

  return (
    <Workbench
      heading="Reports" text="Choose what to include. The preview is what you get."
      title={title} onTitle={setTitle} defaultTitle={defaultTitle} ready={chosen.length > 0}
      extra={(
        <button type="button" disabled={chosen.length === 0} onClick={() => downloadReportData(chosen, name.replace(/[^\w.-]+/g, '-').replace(/^-|-$/g, '') || 'report')} className="btn-secondary w-full inline-flex items-center justify-center gap-2 disabled:opacity-50">
          <Download size={16} /> Data as CSV ({chosen.length.toLocaleString()})
        </button>
      )}
      controls={(
        <>
          <fieldset>
            <legend className="text-sm font-medium text-dark-text-muted mb-1.5">Report</legend>
            <div className="space-y-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.key} type="button" aria-pressed={template === t.key} onClick={() => { setTemplate(t.key); setSections(t.sections); }}
                  className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${template === t.key ? 'border-primary bg-primary/10' : 'border-dark-border hover:border-primary/60'}`}
                >
                  <span className={`block text-sm font-medium ${template === t.key ? 'text-primary' : 'text-heading'}`}>{t.name}</span>
                  <span className="block text-xs text-dark-text-muted">{t.text}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <Field label="Period">
            <select className="field w-full" value={period} onChange={(e) => setPeriod(e.target.value)}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </Field>
          {period === 'custom' && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="From"><input type="date" className="field w-full !px-2 qobserva-date-input" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} /></Field>
              <Field label="To"><input type="date" className="field w-full !px-2 qobserva-date-input" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></Field>
            </div>
          )}
          {select('Project', project, setProject, 'All projects', choices.projects)}
          {select('SDK', sdk, setSdk, 'All SDKs', choices.sdks)}
          {select('Algorithm', algorithm, setAlgorithm, 'All algorithms', choices.algorithms)}
          <Checks options={SECTIONS} chosen={sections} onChange={setSections} missing={missing} />
        </>
      )}
    >
      {isLoading || isError ? <p className="card text-dark-text-muted">{isError ? 'The collector is not answering.' : 'Loading...'}</p> : (
        <RunsReport
          title={name} runs={chosen} before={before} sections={new Set(sections)}
          scope={[['Period', periodText], ['Project', project || 'All'], ['SDK', sdk || 'All'], ['Algorithm', algorithm || 'All']]}
        />
      )}
    </Workbench>
  );
}

export default function Reports() {
  const [params] = useSearchParams();
  const run = params.get('run');
  return run ? <SingleRun key={run} runId={run} /> : <ManyRuns params={params} />;
}
