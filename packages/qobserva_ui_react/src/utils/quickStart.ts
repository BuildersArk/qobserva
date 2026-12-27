// The first program for each SDK. release_testing/check_quick_start.py runs every one of these as it is
// written here, so keep the shape: name, then a template literal without interpolation.
export interface QuickStart {
  sdk: string;
  name: string;
  extra: string;
  note?: string;
  code: string;
}

export const QUICK_STARTS: QuickStart[] = [
  {
    sdk: 'qiskit', name: 'Qiskit', extra: 'qiskit',
    code: `from qobserva import observe_run
from qiskit import QuantumCircuit
from qiskit.primitives import StatevectorSampler

circuit = QuantumCircuit(2)
circuit.h(0)
circuit.cx(0, 1)
circuit.measure_all()

@observe_run(
    project="first_run",
    tags={"sdk": "qiskit", "algorithm": "bell_state"},
    benchmark_params={"target_bitstrings": ["00", "11"]},
    backend="statevector_sampler", provider="local_sim",
    circuit=circuit,
)
def bell():
    return StatevectorSampler().run([circuit], shots=1024).result()

bell()
`,
  },
  {
    sdk: 'braket', name: 'Braket', extra: 'braket',
    code: `from qobserva import observe_run
from braket.circuits import Circuit
from braket.devices import LocalSimulator

circuit = Circuit().h(0).cnot(0, 1)

@observe_run(
    project="first_run",
    tags={"sdk": "braket", "algorithm": "bell_state"},
    benchmark_params={"target_bitstrings": ["00", "11"]},
    circuit=circuit,
)
def bell():
    return LocalSimulator().run(circuit, shots=1024).result()

bell()
`,
  },
  {
    sdk: 'cirq', name: 'Cirq', extra: 'cirq',
    note: 'measurement_key must match the key used in cirq.measure.',
    code: `from qobserva import observe_run
import cirq

a, b = cirq.LineQubit.range(2)
circuit = cirq.Circuit(cirq.H(a), cirq.CNOT(a, b), cirq.measure(a, b, key="result"))

@observe_run(
    project="first_run",
    tags={"sdk": "cirq", "algorithm": "bell_state"},
    benchmark_params={"target_bitstrings": ["00", "11"]},
    measurement_key="result", circuit=circuit,
)
def bell():
    return cirq.Simulator().run(circuit, repetitions=1024)

bell()
`,
  },
  {
    sdk: 'pennylane', name: 'PennyLane', extra: 'pennylane',
    code: `from qobserva import observe_run
import pennylane as qml

@observe_run(
    project="first_run",
    tags={"sdk": "pennylane", "algorithm": "bell_state"},
    benchmark_params={"target_bitstrings": ["00", "11"]},
)
@qml.set_shots(1024)
@qml.qnode(qml.device("default.qubit", wires=2))
def bell():
    qml.Hadamard(wires=0)
    qml.CNOT(wires=[0, 1])
    return qml.counts()

bell()
`,
  },
  {
    sdk: 'pyquil', name: 'pyQuil', extra: 'pyquil',
    note: 'Needs Python 3.11 or 3.12 and the Rigetti simulator, for example: docker run -d -p 5000:5000 rigetti/qvm -S and docker run -d -p 5555:5555 rigetti/quilc -R',
    code: `from qobserva import observe_run
from pyquil import Program, get_qc
from pyquil.gates import CNOT, H, MEASURE

program = Program(H(0), CNOT(0, 1))
ro = program.declare("ro", "BIT", 2)
program += [MEASURE(0, ro[0]), MEASURE(1, ro[1])]
program.wrap_in_numshots_loop(1024)

@observe_run(
    project="first_run",
    tags={"sdk": "pyquil", "algorithm": "bell_state"},
    benchmark_params={"target_bitstrings": ["00", "11"]},
    backend="2q-qvm", provider="local_sim",
    circuit=program,
)
def bell():
    computer = get_qc("2q-qvm")
    return computer.run(computer.compile(program))

bell()
`,
  },
  {
    sdk: 'dwave', name: 'D-Wave', extra: 'dwave',
    code: `from qobserva import observe_run
import dimod

@observe_run(
    project="first_run",
    tags={"sdk": "dwave", "algorithm": "qubo"},
    backend="ExactSolver", provider="local_sim",
)
def solve():
    qubo = {(0, 0): -1, (0, 1): 1, (1, 2): 1}
    return dimod.ExactSolver().sample_qubo(qubo)

solve()
`,
  },
];
