import { useState } from 'react';
import { format } from 'date-fns';
import { Run } from '../../services/api';
import { useHost } from '../../utils/host';
import { sdkLabel } from '../../utils/sdk';
import StatusBadge from '../StatusBadge';
import AlgorithmField from './AlgorithmField';
import { useNameAlgorithm } from './useNameAlgorithm';

/** Runs without an algorithm, to be named together so that they join the comparison. */
export default function UnnamedRuns({ runs, onNamed }: { runs: Run[]; onNamed: (name: string) => void }) {
  const unnamed = runs.filter((r) => !r.algorithm);
  const [open, setOpen] = useState(false);
  const [project, setProject] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [name, setName] = useState('');
  const save = useNameAlgorithm();
  const { canEdit } = useHost();
  if (unnamed.length === 0 || !canEdit) return null;

  const projects = [...new Set(unnamed.map((r) => r.project))].sort();
  const shown = unnamed.filter((r) => !project || r.project === project);
  const chosen = shown.filter((r) => picked.has(r.run_id)).map((r) => r.run_id);
  const toggle = (id: string) => setPicked((old) => {
    const next = new Set(old);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  return (
    <div className="card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-heading">{unnamed.length.toLocaleString()} run{unnamed.length === 1 ? ' has' : 's have'} no algorithm</h3>
          <p className="text-xs text-dark-text-muted mt-0.5">Name them to include them in the comparison. The recorded data does not change.</p>
        </div>
        <button type="button" className="btn-secondary" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Name runs'}</button>
      </div>
      {open && (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate({ runIds: chosen, name: name.trim() }, { onSuccess: () => { onNamed(name.trim()); setPicked(new Set()); setName(''); setOpen(false); } });
          }}
        >
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <select className="field" aria-label="Project" value={project} onChange={(e) => { setProject(e.target.value); setPicked(new Set()); }}>
              <option value="">All projects</option>
              {projects.map((p) => <option key={p}>{p}</option>)}
            </select>
            <AlgorithmField value={name} onChange={setName} />
            <button type="submit" className="btn-primary" disabled={chosen.length === 0 || !name.trim() || save.isPending}>
              {chosen.length === 0 ? 'Select runs to name' : `Name ${chosen.length.toLocaleString()} run${chosen.length === 1 ? '' : 's'}`}
            </button>
            {save.isError && <span role="alert" className="text-sm text-error">Could not save the name. Try again.</span>}
          </div>
          <div className="overflow-auto max-h-96 border border-dark-border rounded-lg">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-dark-raised text-xs text-dark-text-muted text-left">
                <tr>
                  <th className="py-2 px-3 w-10">
                    <input
                      type="checkbox" aria-label="Select all" className="accent-primary" checked={shown.length > 0 && chosen.length === shown.length}
                      onChange={(e) => setPicked(new Set(e.target.checked ? shown.map((r) => r.run_id) : []))}
                    />
                  </th>
                  {['Time', 'Project', 'SDK', 'Backend', 'Shots', 'Status'].map((h) => <th key={h} className="font-medium py-2 px-3">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.run_id} onClick={() => toggle(r.run_id)} className="border-t border-dark-border/60 cursor-pointer hover:bg-dark-raised/70">
                    <td className="py-2 px-3">
                      <input type="checkbox" aria-label={`Select run ${r.run_id}`} className="accent-primary" checked={picked.has(r.run_id)} onClick={(e) => e.stopPropagation()} onChange={() => toggle(r.run_id)} />
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">{format(new Date(r.created_at), 'MMM d, yyyy HH:mm')}</td>
                    <td className="py-2 px-3">{r.project}</td>
                    <td className="py-2 px-3">{sdkLabel(r)}</td>
                    <td className="py-2 px-3">{r.backend_name}</td>
                    <td className="py-2 px-3 tabular-nums">{r.shots === 0 ? 'Exact' : r.shots.toLocaleString()}</td>
                    <td className="py-2 px-3"><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </form>
      )}
    </div>
  );
}
