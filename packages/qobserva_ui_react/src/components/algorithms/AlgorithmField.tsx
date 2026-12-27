import { useQuery } from '@tanstack/react-query';
import { apiService } from '../../services/api';

/** A name field that suggests the algorithms already in use, so one algorithm does not get two spellings. */
export default function AlgorithmField({ value, onChange, autoFocus }: { value: string; onChange: (value: string) => void; autoFocus?: boolean }) {
  const { data: algorithms = [] } = useQuery({ queryKey: ['algorithms'], queryFn: () => apiService.getAlgorithms() });
  return (
    <>
      <input
        className="field w-52" list="algorithm-names" aria-label="Algorithm name" placeholder="e.g. bell_state" maxLength={200}
        value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus}
      />
      <datalist id="algorithm-names">{algorithms.map((a) => <option key={a.name} value={a.name} />)}</datalist>
    </>
  );
}
