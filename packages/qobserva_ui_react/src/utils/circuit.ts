import type { CircuitText } from '../services/api';

/**
 * Reads the circuit source stored with a run (OpenQASM 2, OpenQASM 3 or Quil) so it can be drawn.
 * It returns null for anything it does not fully understand (loops, conditions, gate modifiers, pulses):
 * the SDK's own text diagram is shown then, never a drawing that could be wrong.
 */

export interface CircuitOp {
  kind: 'gate' | 'measure' | 'reset' | 'barrier';
  name: string;
  params: string[];
  qubits: number[]; // rows, in the order the source gives them
  controls: number; // how many of the first qubits are controls
  target?: string; // the classical bit a measurement writes to
}

export interface Circuit {
  labels: string[]; // one per row
  ops: CircuitOp[];
  hidden: number; // qubits left out because nothing happens on them
}

interface RawOp extends Omit<CircuitOp, 'qubits' | 'controls'> { on: string[]; delayed?: boolean }

const CONTROLS: Record<string, number> = {
  cx: 1, cnot: 1, cy: 1, cz: 1, ch: 1, cs: 1, csdg: 1, ct: 1, csx: 1, cv: 1, crx: 1, cry: 1, crz: 1, cp: 1, cu: 1, cu1: 1, cu3: 1,
  cphase: 1, cphaseshift: 1, cswap: 1, ccx: 2, ccnot: 2, ccz: 2, toffoli: 2, fredkin: 1,
};

// Statements that change what runs, or that describe pulses. They cannot be drawn as a list of gates.
const NOT_DRAWABLE = new Set([
  'if', 'else', 'for', 'while', 'switch', 'def', 'defcal', 'defcalgrammar', 'cal', 'extern', 'box', 'let', 'return', 'end', 'break',
  'continue', 'opaque', 'gate', 'const', 'int', 'uint', 'float', 'angle', 'bool', 'complex', 'duration', 'stretch', 'array', 'output', 'pragma',
]);

const splitTopLevel = (text: string): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let part = '';
  for (const ch of text) {
    if (ch === ',' && depth === 0) { parts.push(part.trim()); part = ''; continue; }
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    part += ch;
  }
  return part.trim() ? [...parts, part.trim()] : parts;
};

class NotDrawable extends Error {}

function readQasm(text: string): { ops: RawOp[]; order: string[]; labels: Map<string, string> } {
  const ops: RawOp[] = [];
  const registers = new Map<string, number>();
  // Cirq names its qubits in a comment, in register order.
  const cirqQubits = text.match(/^\/\/ Qubits: \[(.*)\]\s*$/m)?.[1];
  const code = text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '')
    .replace(/^\s*#pragma braket result .*$/gm, '') // what to compute, not a gate
    .replace(/\bgate\s+\w+\s*(\([^)]*\))?[^{;]*\{[^{}]*\}/g, ''); // definitions: such gates are drawn by name
  if (/[{}@#]/.test(code)) throw new NotDrawable();

  const operand = (item: string): string[] => {
    const one = item.match(/^(?:\$(\d+)|([A-Za-z_]\w*)\[(\d+)\])$/);
    if (one) {
      if (one[2] !== undefined && !(Number(one[3]) < (registers.get(one[2]) ?? 0))) throw new NotDrawable();
      return [item];
    }
    const size = registers.get(item);
    if (size === undefined) throw new NotDrawable();
    return Array.from({ length: size }, (_, i) => `${item}[${i}]`);
  };
  const measure = (from: string, to?: string) => {
    const qubits = operand(from);
    qubits.forEach((q, i) => ops.push({ kind: 'measure', name: 'measure', params: [], on: [q], target: to && (qubits.length > 1 ? `${to}[${i}]` : to) }));
  };

  for (const raw of code.split(';')) {
    const s = raw.trim().replace(/\s+/g, ' ');
    if (!s || /^(OPENQASM|include|creg|bit|input)\b/.test(s) && !s.includes('measure') || /^gphase\s*\(/.test(s)) continue;
    let m = s.match(/^qubit(?:\[(\d+)\])? (\w+)$/);
    if (m) { registers.set(m[2], Number(m[1] ?? 1)); continue; }
    m = s.match(/^qreg (\w+)\[(\d+)\]$/);
    if (m) { registers.set(m[1], Number(m[2])); continue; }
    m = s.match(/^measure (\S+?)(?: ?-> ?(\S+))?$/);
    if (m) { measure(m[1], m[2]); continue; }
    m = s.match(/^(?:bit(?:\[\d+\])? )?([\w[\]]+) ?= ?measure (\S+)$/);
    if (m) { measure(m[2], m[1]); continue; }
    m = s.match(/^barrier(?: (.+))?$/);
    if (m) { ops.push({ kind: 'barrier', name: 'barrier', params: [], on: m[1] ? splitTopLevel(m[1]).flatMap(operand) : [] }); continue; }
    m = s.match(/^reset (\S+)$/);
    if (m) { operand(m[1]).forEach((q) => ops.push({ kind: 'reset', name: 'reset', params: [], on: [q] })); continue; }
    m = s.match(/^delay ?\[[^\]]*\] (.+)$/);
    if (m) { ops.push({ kind: 'barrier', name: 'delay', params: [], on: splitTopLevel(m[1]).flatMap(operand), delayed: true }); continue; }
    m = s.match(/^([A-Za-z_]\w*) ?(?:\((.*)\))? ?((?:\$|[A-Za-z_])[^()]*)$/);
    if (!m || NOT_DRAWABLE.has(m[1])) throw new NotDrawable();
    const args = splitTopLevel(m[3]);
    const params = m[2] ? splitTopLevel(m[2]) : [];
    const operands = args.map(operand);
    if (args.length === 1) operands[0].forEach((q) => ops.push({ kind: 'gate', name: m![1], params, on: [q] }));
    else if (operands.every((o) => o.length === 1)) ops.push({ kind: 'gate', name: m[1], params, on: operands.flat() });
    else throw new NotDrawable();
  }

  const labels = new Map<string, string>();
  const order = [...registers].flatMap(([name, size]) => Array.from({ length: size }, (_, i) => {
    labels.set(`${name}[${i}]`, registers.size === 1 && size > 1 ? `${name}${i}` : size === 1 ? name : `${name}[${i}]`);
    return `${name}[${i}]`;
  }));
  const names = cirqQubits?.split(/, (?![^(]*\))/);
  if (names?.length === order.length) order.forEach((q, i) => labels.set(q, names[i]));
  const physical = [...new Set(ops.flatMap((o) => o.on).filter((q) => q.startsWith('$')))].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  physical.forEach((q) => labels.set(q, `q${q.slice(1)}`));
  return { ops, order: [...order, ...physical], labels };
}

function readQuil(text: string): { ops: RawOp[]; order: string[]; labels: Map<string, string> } {
  const ops: RawOp[] = [];
  for (const raw of text.split('\n')) {
    const s = raw.replace(/#.*$/, '').trim().replace(/\s+/g, ' ');
    if (!s || /^(DECLARE|PRAGMA|HALT)\b/.test(s)) continue;
    let m = s.match(/^MEASURE (\d+)(?: (\S+))?$/);
    if (m) { ops.push({ kind: 'measure', name: 'measure', params: [], on: [m[1]], target: m[2] }); continue; }
    m = s.match(/^(RESET|FENCE)((?: \d+)*)$/);
    if (m) { ops.push({ kind: m[1] === 'RESET' ? 'reset' : 'barrier', name: m[1].toLowerCase(), params: [], on: m[2].trim() ? m[2].trim().split(' ') : [] }); continue; }
    m = s.match(/^([A-Za-z][\w-]*)(?:\((.*)\))?((?: \d+)+)$/);
    if (!m || /^(DEF|DELAY|PULSE|CAPTURE|JUMP|LABEL|SHIFT|SET|SWAP-PHASES|NONBLOCKING|RAW)/.test(m[1]) && m[1] !== 'SWAP') throw new NotDrawable();
    ops.push({ kind: 'gate', name: m[1].toLowerCase(), params: m[2] ? splitTopLevel(m[2]) : [], on: m[3].trim().split(' ') });
  }
  const order = [...new Set(ops.flatMap((o) => o.on))].sort((a, b) => Number(a) - Number(b));
  return { ops, order, labels: new Map(order.map((q) => [q, `q${q}`])) };
}

export function parseCircuit(format: string | undefined, text: string): Circuit | null {
  try {
    const { ops, order, labels } = format === 'quil' ? readQuil(text) : readQasm(text);
    // Providers fill idle device qubits with delays and pairs of X or Y pulses that cancel out (dynamical
    // decoupling). Those qubits do no work, so they are left out, as in the recorded circuit metrics.
    const on = new Map<string, RawOp[]>();
    ops.forEach((o) => o.on.forEach((q) => on.set(q, [...(on.get(q) ?? []), o])));
    const working = order.filter((q) => {
      const all = on.get(q) ?? [];
      const real = all.filter((o) => o.kind !== 'barrier').map((o) => o.name);
      const cancels = real.every((n) => n === 'x' || n === 'y') && ['x', 'y'].every((n) => real.filter((r) => r === n).length % 2 === 0);
      return real.length > 0 && !(cancels && all.some((o) => o.delayed));
    });
    const row = new Map(working.map((q, i) => [q, i]));
    const drawn = ops.flatMap((o): CircuitOp[] => {
      if (o.delayed) return [];
      const qubits = o.kind === 'barrier' && o.on.length === 0 ? working.map((_, i) => i) : o.on.flatMap((q) => row.get(q) ?? []);
      if (o.kind === 'reset' && o.on.length === 0) return working.map((_, i) => ({ kind: 'reset', name: 'reset', params: [], qubits: [i], controls: 0 }));
      if (qubits.length === 0) return [];
      // Qiskit exports a custom gate as gate_<name>_<long id>
      const name = o.name.replace(/^gate_(.+)_\d{6,}$/, '$1');
      return [{ kind: o.kind, name, params: o.params, qubits, target: o.target, controls: o.kind === 'gate' ? CONTROLS[o.name.toLowerCase()] ?? 0 : 0 }];
    });
    if (drawn.some((o) => o.controls >= o.qubits.length || new Set(o.qubits).size !== o.qubits.length)) return null;
    return drawn.length > 0 ? { labels: working.map((q) => labels.get(q) ?? q), ops: drawn, hidden: order.length - working.length } : null;
  } catch (err) {
    if (err instanceof NotDrawable) return null;
    throw err;
  }
}

// Beyond this a drawing is neither readable nor quick to show.
const MAX_QUBITS = 64;
const MAX_OPS = 1500;

/** The circuit recorded with a run, when it can be drawn. */
export function drawableCircuit(text?: CircuitText): Circuit | null {
  if (!text?.source || text.source.truncated) return null;
  const circuit = parseCircuit(text.format, text.source.text);
  return circuit && circuit.labels.length <= MAX_QUBITS && circuit.ops.length <= MAX_OPS ? circuit : null;
}

/** The value of an angle such as "pi*0.5" or "-3*pi/4"; undefined when it contains a named parameter. */
export function angleValue(text: string): number | undefined {
  const tokens = text.replace(/π/g, 'pi').match(/\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?|[A-Za-z_]\w*|\S/g) ?? [];
  let i = 0;
  const unary = (): number => {
    const t = tokens[i++];
    if (t === '-') return -unary();
    if (t === '+') return unary();
    if (t === '(') {
      const v = sum();
      return tokens[i++] === ')' ? v : NaN;
    }
    return t === 'pi' ? Math.PI : t === undefined ? NaN : Number(t);
  };
  const product = (): number => {
    let v = unary();
    while (tokens[i] === '*' || tokens[i] === '/') v = tokens[i++] === '*' ? v * unary() : v / unary();
    return v;
  };
  const sum = (): number => {
    let v = product();
    while (tokens[i] === '+' || tokens[i] === '-') v = tokens[i++] === '+' ? v + product() : v - product();
    return v;
  };
  const value = sum();
  return i === tokens.length && Number.isFinite(value) ? value : undefined;
}

/** "pi*0.5" becomes "π/2"; other numbers keep three decimals; named parameters stay as written. */
export function formatAngle(text: string): string {
  const value = angleValue(text);
  if (value === undefined) return text.replace(/\bpi\b/g, 'π');
  if (Math.abs(value) < 1e-10) return '0';
  for (const d of [1, 2, 3, 4, 6, 8, 16]) {
    const n = Math.round((value / Math.PI) * d);
    if (n !== 0 && Math.abs(n) <= 32 && Math.abs((n * Math.PI) / d - value) < 1e-7) {
      return `${n < 0 ? '−' : ''}${Math.abs(n) === 1 ? '' : Math.abs(n)}π${d === 1 ? '' : `/${d}`}`;
    }
  }
  const short = Number(value.toFixed(3));
  return (short === 0 ? value.toExponential(1) : String(short)).replace('-', '−');
}
