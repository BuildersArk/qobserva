import { useState } from 'react';
import { Pencil } from 'lucide-react';
import type { Event } from '../../services/api';
import { useHost } from '../../utils/host';
import AlgorithmField from './AlgorithmField';
import { useNameAlgorithm } from './useNameAlgorithm';

/** The run's algorithm, editable in place. */
export default function AlgorithmEditor({ event }: { event: Event }) {
  const current = event.tags?.algorithm ?? '';
  const [draft, setDraft] = useState<string | null>(null);
  const save = useNameAlgorithm();
  const { canEdit } = useHost();
  const recorded = event.annotations?.recorded_algorithm;

  if (!canEdit) return current ? <span className="text-dark-text font-medium">{current}</span> : <span>No algorithm</span>;
  if (draft === null) {
    return (
      <button
        type="button" onClick={() => { save.reset(); setDraft(current); }}
        title={recorded ? `Recorded as ${recorded}. Click to change` : 'Click to change'}
        className="inline-flex items-center gap-1.5 rounded-md border border-dark-border px-2 py-0.5 hover:border-primary/60 hover:text-dark-text"
      >
        {current ? <span className="text-dark-text font-medium">{current}</span> : 'Add algorithm'}
        <Pencil size={12} />
      </button>
    );
  }
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => { e.preventDefault(); save.mutate({ runIds: [event.run_id], name: draft.trim() }, { onSuccess: () => setDraft(null) }); }}
      onKeyDown={(e) => { if (e.key === 'Escape') setDraft(null); }}
    >
      <AlgorithmField value={draft} onChange={setDraft} autoFocus />
      <button type="submit" className="btn-primary !py-1.5" disabled={save.isPending || draft.trim() === current}>Save</button>
      <button type="button" className="btn-secondary !py-1.5" onClick={() => setDraft(null)}>Cancel</button>
      {save.isError && <span role="alert" className="text-error">Could not save the name. Try again.</span>}
    </form>
  );
}
