import { ReactNode } from 'react';
import logoImage from '../../assets/images/qoblogo.png';

/** One sheet, always light: what is on screen is what prints. */
export function Paper({ title, facts, children }: { title: string; facts: Array<[string, string]>; children: ReactNode }) {
  return (
    <article className="theme-light report-paper bg-dark-surface text-dark-text rounded-lg border border-dark-border shadow-card mx-auto text-[13px] leading-relaxed">
      <header className="border-b-2 border-primary pb-5">
        {/* The owl is white, so it always sits on a dark ground */}
        <div className="theme-dark flex items-center justify-between rounded-lg bg-dark-surface px-4 py-2.5 text-xs text-dark-text-muted mb-6">
          <span className="flex items-center gap-2.5">
            <span className="h-8 w-10 overflow-hidden flex items-center justify-center"><img src={logoImage} alt="" className="max-w-none w-[4.8rem]" /></span>
            <span className="text-sm font-semibold text-heading">QObserva</span>
          </span>
          <span>Created {new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>
        </div>
        <h1 className="text-[26px] leading-tight font-semibold text-heading break-words">{title}</h1>
        <dl className="flex flex-wrap gap-x-8 gap-y-1 mt-3">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0"><dt className="text-xs text-dark-text-muted">{label}</dt><dd className="font-medium text-heading break-words">{value}</dd></div>
          ))}
        </dl>
      </header>
      {children}
    </article>
  );
}

/** `lead` stays on the same page as the heading. */
export function PaperSection({ title, note, lead, children }: { title: string; note?: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <section className="mt-7">
      <div className="report-keep">
        <h2 className="text-base font-semibold text-heading">{title}</h2>
        {note && <p className="text-xs text-dark-text-muted mt-0.5">{note}</p>}
        {lead && <div className="mt-3">{lead}</div>}
      </div>
      {children && <div className={lead ? 'mt-5' : 'mt-3'}>{children}</div>}
    </section>
  );
}

export function Figures({ items }: { items: Array<[string, string, string?]> }) {
  return (
    <div className="report-keep mt-6 grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(items.length, 5)}, minmax(0, 1fr))` }}>
      {items.map(([label, value, note]) => (
        <div key={label} className="rounded-lg bg-dark-raised px-3 py-2.5">
          <p className="text-xs text-dark-text-muted">{label}</p>
          <p className="text-xl font-semibold text-heading tabular-nums leading-snug break-words">{value}</p>
          {note && <p className="text-[11px] text-dark-text-muted leading-snug">{note}</p>}
        </div>
      ))}
    </div>
  );
}

/** The first column is the name; the others are right-aligned figures unless listed in `text`. */
export function PaperTable({ head, rows, text = [] }: { head: string[]; rows: ReactNode[][]; text?: number[] }) {
  const align = (i: number) => (i === 0 || text.includes(i) ? 'text-left' : 'text-right tabular-nums');
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="border-b border-dark-text-muted/40 text-dark-text-muted">
          {head.map((h, i) => <th key={h} className={`font-medium py-1.5 px-2 first:pl-0 last:pr-0 ${align(i)}`}>{h}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, r) => (
          <tr key={r} className="border-b border-dark-border align-top">
            {row.map((cell, i) => <td key={i} className={`py-1.5 px-2 first:pl-0 last:pr-0 break-words ${align(i)} ${i === 0 ? 'text-heading font-medium' : ''}`}>{cell}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
