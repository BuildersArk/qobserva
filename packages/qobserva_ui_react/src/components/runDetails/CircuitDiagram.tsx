import { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Circuit, CircuitOp, formatAngle } from '../../utils/circuit';

const ROW = 52;
const BOX = 34;
const GAP = 16;
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5];

const COLORS = { single: 'var(--chart-1)', rotation: 'var(--chart-4)', multi: 'var(--chart-2)', measure: 'var(--chart-neutral)' };
const LEGEND: Array<[keyof typeof COLORS, string]> = [
  ['single', 'Single-qubit gate'], ['rotation', 'Gate with an angle'], ['multi', 'Multi-qubit gate'], ['measure', 'Measurement or reset'],
];

const role = (op: CircuitOp): keyof typeof COLORS =>
  op.kind !== 'gate' ? 'measure' : op.qubits.length > 1 ? 'multi' : op.params.length > 0 ? 'rotation' : 'single';

const NAMES: Record<string, string> = { sdg: 'S†', si: 'S†', tdg: 'T†', ti: 'T†', sx: '√X', v: '√X', sxdg: '√X†', vi: '√X†', id: 'I', i: 'I', reset: '|0⟩' };
// What a controlled gate does to its last qubit
const TARGETS: Record<string, string> = { csx: '√X', cv: '√X', csdg: 'S†', cphase: 'P', cphaseshift: 'P', cu1: 'P', cp: 'P' };

const boxLabel = (op: CircuitOp): string => {
  const name = op.name.toLowerCase();
  if (op.controls > 0) return TARGETS[name] ?? name.slice(op.controls).toUpperCase();
  return NAMES[name] ?? (op.name.length <= 4 ? op.name.toUpperCase() : op.name);
};
const smallLabel = (op: CircuitOp): string => {
  const text = op.kind === 'measure' ? op.target ?? '' : op.params.map(formatAngle).join(', ');
  return text.length > 22 ? `${text.slice(0, 21)}…` : text;
};
const boxWidth = (op: CircuitOp): number =>
  op.kind === 'barrier' ? 4 : Math.max(BOX, boxLabel(op).length * 8.5 + 14, smallLabel(op).length * 6 + 12);

interface Placed { op: CircuitOp; step: number; x: number; width: number }

/** Each operation goes in the first free column, as SDK diagrams do; a line between qubits keeps the rows it crosses free. */
function layout(circuit: Circuit): { placed: Placed[]; width: number; edges: number[] } {
  const free = circuit.labels.map(() => 0);
  const steps = circuit.ops.map((op) => {
    const low = Math.min(...op.qubits);
    const high = Math.max(...op.qubits);
    const step = Math.max(...free.slice(low, high + 1));
    free.fill(step + 1, low, high + 1);
    return step;
  });
  const widths: number[] = Array(Math.max(...free)).fill(0);
  circuit.ops.forEach((op, i) => { widths[steps[i]] = Math.max(widths[steps[i]], boxWidth(op)); });
  let x = GAP;
  const edges = [0]; // where each column starts
  const centers = widths.map((w) => { const c = x + w / 2; x += w + GAP; edges.push(x - GAP / 2); return c; });
  return { placed: circuit.ops.map((op, i) => ({ op, step: steps[i], x: centers[steps[i]], width: boxWidth(op) })), width: x, edges };
}

const y = (row: number) => row * ROW + ROW / 2;

function Mark({ op, x, width }: Placed) {
  const color = COLORS[role(op)];
  if (op.kind === 'barrier') {
    const rows = [...op.qubits].sort((a, b) => a - b);
    return <>{rows.map((r) => <line key={r} x1={x} x2={x} y1={y(r) - ROW / 2} y2={y(r) + ROW / 2} stroke="var(--chart-axis)" strokeDasharray="4 4" />)}</>;
  }
  const name = op.name.toLowerCase();
  const small = smallLabel(op);
  const swap = ['swap', 'cswap', 'fredkin'].includes(name);
  const plus = ['cx', 'cnot', 'ccx', 'ccnot', 'toffoli'].includes(name);
  const dots = ['cz', 'ccz'].includes(name);
  const low = Math.min(...op.qubits);
  const high = Math.max(...op.qubits);
  return (
    <>
      {high > low && <line x1={x} x2={x} y1={y(low)} y2={y(high)} stroke={color} strokeWidth={2} />}
      {op.qubits.map((row, i) => {
        const cy = y(row);
        if (i < op.controls || dots) return <circle key={row} cx={x} cy={cy} r={5} fill={color} />;
        if (swap) return <path key={row} d={`M${x - 6} ${cy - 6}L${x + 6} ${cy + 6}M${x + 6} ${cy - 6}L${x - 6} ${cy + 6}`} stroke={color} strokeWidth={2.5} />;
        if (plus) {
          return (
            <g key={row}>
              <circle cx={x} cy={cy} r={12} fill={color} />
              <path d={`M${x - 7} ${cy}H${x + 7}M${x} ${cy - 7}V${cy + 7}`} stroke="rgb(var(--surface))" strokeWidth={2} />
            </g>
          );
        }
        return (
          <g key={row}>
            <rect x={x - width / 2} y={cy - BOX / 2} width={width} height={BOX} rx={6} fill="rgb(var(--surface))" />
            <rect x={x - width / 2} y={cy - BOX / 2} width={width} height={BOX} rx={6} fill={color} fillOpacity={0.14} stroke={color} strokeWidth={1.25} />
            {op.kind === 'measure' ? (
              <path d={`M${x - 8} ${cy + (small ? -1 : 5)}a8 8 0 0 1 16 0M${x} ${cy + (small ? -1 : 5)}l5 -9`} fill="none" stroke="var(--chart-text)" strokeWidth={1.5} />
            ) : (
              <text x={x} y={cy + (small ? -1 : 4.5)} textAnchor="middle" fontSize={13} fontWeight={600} fill="var(--chart-text)">
                {boxLabel(op)}
                {op.controls === 0 && op.qubits.length > 1 && <tspan fontSize={9} dy={3}>{i + 1}</tspan>}
              </text>
            )}
            {small && <text x={x} y={cy + 12} textAnchor="middle" fontSize={10} fill="var(--chart-axis)">{small}</text>}
          </g>
        );
      })}
    </>
  );
}

function describe({ op, step }: Placed, labels: string[]): string {
  const names = op.qubits.map((q) => labels[q]);
  const what = op.kind === 'measure' ? 'Measure' : op.kind === 'reset' ? 'Reset' : op.name.toUpperCase();
  const params = op.params.length > 0 ? ` (${op.params.map(formatAngle).join(', ')})` : '';
  const where = op.controls > 0
    ? `control ${names.slice(0, op.controls).join(', ')}, target ${names.slice(op.controls).join(', ')}`
    : `on ${names.join(', ')}`;
  return `${what}${params} ${where}${op.target ? `, into ${op.target}` : ''}. Column ${step + 1}`;
}

const PRINT_SCALE = 0.8;
const PRINT_ROWS = 6;

/** The same drawing for paper: a long circuit continues on further rows instead of scrolling. */
export function PrintedCircuit({ circuit, width: paper }: { circuit: Circuit; width: number }) {
  const { placed, edges } = layout(circuit);
  const labelWidth = Math.min(Math.max(...circuit.labels.map((l) => l.length)) * 7.5 + 20, 140);
  const room = paper / PRINT_SCALE - labelWidth;
  const height = circuit.labels.length * ROW;
  const rows: Array<[number, number]> = [];
  for (let from = 0; from < edges.length - 1;) {
    let to = from + 1;
    while (to < edges.length - 1 && edges[to + 1] - edges[from] <= room) to++;
    rows.push([from, to]);
    from = to;
  }
  const columns = edges.length - 1;
  const shown = rows.slice(0, PRINT_ROWS);
  return (
    <div className="space-y-3">
      {shown.map(([from, to]) => {
        const w = edges[to] - edges[from];
        return (
          <svg
            key={from} className="report-keep block" role="img" aria-label={`Circuit diagram, columns ${from + 1} to ${to}`}
            width={(labelWidth + w) * PRINT_SCALE} height={height * PRINT_SCALE} viewBox={`${edges[from] - labelWidth} 0 ${labelWidth + w} ${height}`}
          >
            {circuit.labels.map((label, i) => (
              <g key={label}>
                <text x={edges[from] - 8} y={y(i) + 4} textAnchor="end" fontSize={12} fontWeight={500} fill="var(--chart-axis)">{label}</text>
                <line x1={edges[from]} x2={edges[to]} y1={y(i)} y2={y(i)} stroke="var(--chart-axis)" strokeOpacity={0.5} />
              </g>
            ))}
            {placed.filter((p) => p.step >= from && p.step < to).map((p, i) => <Mark key={i} {...p} />)}
          </svg>
        );
      })}
      {rows.length > PRINT_ROWS && (
        <p className="text-xs text-dark-text-muted">Columns 1 to {shown[shown.length - 1][1]} of {columns}. The whole circuit is in the dashboard.</p>
      )}
      {circuit.hidden > 0 && <p className="text-xs text-dark-text-muted">{circuit.hidden.toLocaleString()} idle qubit{circuit.hidden === 1 ? '' : 's'} not shown</p>}
    </div>
  );
}

export default function CircuitDiagram({ circuit }: { circuit: Circuit }) {
  const { placed, width } = useMemo(() => layout(circuit), [circuit]);
  const [zoom, setZoom] = useState(ZOOMS.indexOf(1));
  const [active, setActive] = useState<number | null>(null);
  const scale = ZOOMS[zoom];
  const height = circuit.labels.length * ROW;
  const labelWidth = Math.min(Math.max(...circuit.labels.map((l) => l.length)) * 7.5 + 20, 140);
  const used = new Set(circuit.ops.filter((o) => o.kind !== 'barrier').map(role));

  return (
    <div className="border border-dark-border rounded-lg overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-4 py-2 border-b border-dark-border">
        <p className="text-xs text-dark-text-muted truncate" aria-live="polite">
          {active !== null ? <span className="text-heading font-medium">{describe(placed[active], circuit.labels)}</span> : 'Point at a gate to see its details'}
        </p>
        <div className="flex items-center gap-1 flex-shrink-0 text-dark-text-muted">
          <button type="button" aria-label="Zoom out" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)} className="p-1.5 rounded hover:bg-dark-raised hover:text-dark-text disabled:opacity-40"><Minus size={14} /></button>
          <span className="w-10 text-center text-xs tabular-nums">{scale * 100}%</span>
          <button type="button" aria-label="Zoom in" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)} className="p-1.5 rounded hover:bg-dark-raised hover:text-dark-text disabled:opacity-40"><Plus size={14} /></button>
        </div>
      </div>

      <div className="overflow-auto max-h-[560px] py-3">
        <div className="flex w-max min-w-full">
          {/* Qubit names stay in view while a long circuit scrolls */}
          <svg className="sticky left-0 z-10 flex-shrink-0 bg-dark-surface" width={labelWidth * scale} height={height * scale} viewBox={`0 0 ${labelWidth} ${height}`} aria-hidden="true">
            {circuit.labels.map((label, i) => (
              <text key={label} x={labelWidth - 8} y={y(i) + 4} textAnchor="end" fontSize={12} fontWeight={500} fill="var(--chart-axis)">{label}</text>
            ))}
          </svg>
          <svg
            width={width * scale} height={height * scale} viewBox={`0 0 ${width} ${height}`} className="flex-shrink-0" role="img"
            aria-label={`Circuit diagram: ${circuit.labels.length} qubits, ${circuit.ops.filter((o) => o.kind === 'gate').length} gates`}
            onMouseLeave={() => setActive(null)}
          >
            {circuit.labels.map((label, i) => <line key={label} x1={0} x2={width} y1={y(i)} y2={y(i)} stroke="var(--chart-axis)" strokeOpacity={0.5} />)}
            {placed.map((p, i) => (
              <g key={i} onMouseEnter={() => setActive(p.op.kind === 'barrier' ? null : i)} style={active === i ? { filter: `drop-shadow(0 0 5px ${COLORS[role(p.op)]})` } : undefined}>
                <Mark {...p} />
              </g>
            ))}
          </svg>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2 border-t border-dark-border text-xs text-dark-text-muted">
        {LEGEND.filter(([key]) => used.has(key)).map(([key, label]) => (
          <span key={key} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS[key] }} />{label}
          </span>
        ))}
        {circuit.hidden > 0 && <span className="ml-auto">{circuit.hidden.toLocaleString()} idle qubit{circuit.hidden === 1 ? '' : 's'} not shown</span>}
      </div>
    </div>
  );
}
