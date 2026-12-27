import { Event } from '../../services/api';

const show = (v: number | undefined) => (v === undefined ? 'Not recorded' : v.toFixed(6));
const MAX_ROWS = 50;

export default function ExpectationComparison({ a, b }: { a: Event; b: Event }) {
  const valuesOf = (e: Event) => new Map((e.artifacts?.expectations ?? []).map((x) => [x.operator, x]));
  const A = valuesOf(a);
  const B = valuesOf(b);
  const operators = [...new Set([...A.keys(), ...B.keys()])];
  if (operators.length === 0) return null;
  return (
    <div className="card overflow-x-auto">
      <h3 className="font-semibold text-heading mb-3">Expectation values</h3>
      <table className="w-full text-sm table-fixed min-w-[560px]">
        <thead>
          <tr className="border-b border-dark-border text-xs text-dark-text-muted text-right">
            <th className="font-medium py-2 px-3 text-left">Observable</th>
            <th className="font-medium py-2 px-3">Run A</th>
            <th className="font-medium py-2 px-3">Run B</th>
            <th className="font-medium py-2 px-3">Change from A to B</th>
          </tr>
        </thead>
        <tbody>
          {operators.slice(0, MAX_ROWS).map((op) => {
            const [x, y] = [A.get(op), B.get(op)];
            return (
              <tr key={op} className="border-b border-dark-border/60 last:border-0 text-right tabular-nums">
                <td className="py-2.5 px-3 text-left font-mono text-xs break-all">{op}</td>
                {[x, y].map((v, i) => (
                  <td key={i} className="py-2.5 px-3 font-medium">
                    {show(v?.value)}{v?.stderr != null && <span className="text-dark-text-muted font-normal"> ± {v.stderr.toFixed(4)}</span>}
                  </td>
                ))}
                <td className="py-2.5 px-3">{x && y ? `${y.value >= x.value ? '+' : '−'}${Math.abs(y.value - x.value).toFixed(6)}` : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {operators.length > MAX_ROWS && <p className="text-xs text-dark-text-muted mt-3">Showing {MAX_ROWS} of {operators.length.toLocaleString()} values.</p>}
    </div>
  );
}
