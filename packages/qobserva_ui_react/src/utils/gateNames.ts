/** Cirq records the names of its classes, such as _PauliX and HPowGate. Shown as X and H, and added up when two become one. */
export function gateCounts(counts: Record<string, number> = {}): Record<string, number> {
  const shown: Record<string, number> = {};
  Object.entries(counts).forEach(([name, n]) => {
    const short = name.replace(/^_Pauli([XYZ])$/, '$1').replace(/^_?(\w+?)PowGate$/, '$1');
    shown[short] = (shown[short] ?? 0) + n;
  });
  return shown;
}
