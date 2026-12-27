import{z as j,a as b,u as h,j as e,Z as N,_ as S}from"./vendor-DzIxmUMM.js";import{u as w,d as C,b as f}from"./index-mRsCUQd_.js";import{C as u}from"./CopyBlock-CMvjUrRo.js";import{c as E}from"./react-DE29EUVx.js";const g=[{sdk:"qiskit",name:"Qiskit",extra:"qiskit",code:`from qobserva import observe_run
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
`},{sdk:"braket",name:"Braket",extra:"braket",code:`from qobserva import observe_run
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
`},{sdk:"cirq",name:"Cirq",extra:"cirq",note:"measurement_key must match the key used in cirq.measure.",code:`from qobserva import observe_run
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
`},{sdk:"pennylane",name:"PennyLane",extra:"pennylane",code:`from qobserva import observe_run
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
`},{sdk:"pyquil",name:"pyQuil",extra:"pyquil",note:"Needs Python 3.11 or 3.12 and the Rigetti simulator, for example: docker run -d -p 5000:5000 rigetti/qvm -S and docker run -d -p 5555:5555 rigetti/quilc -R",code:`from qobserva import observe_run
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
`},{sdk:"dwave",name:"D-Wave",extra:"dwave",code:`from qobserva import observe_run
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
`}],R="http://127.0.0.1:8080/v1/ingest/run-event";function n({n:o,title:s,children:l}){return e.jsxs("li",{className:"flex gap-4",children:[e.jsx("span",{className:"flex-shrink-0 h-7 w-7 rounded-full bg-primary/10 text-primary text-sm font-semibold flex items-center justify-center",children:o}),e.jsxs("div",{className:"flex-1 min-w-0 space-y-2.5 pt-0.5",children:[e.jsx("h2",{className:"font-semibold text-heading",children:s}),l]})]})}function L({place:o="the data stays on this computer",connect:s}){const{unavailable:l}=w(),k=E(),v=j(),[r,_]=b.useState(g[0]),[d,y]=b.useState(null),{data:c,isError:q}=h({queryKey:["newest-run"],queryFn:async()=>{const[t]=await f.getRuns({limit:1});return y(m=>m??t?.run_id??""),t??null},refetchInterval:2500,gcTime:0}),{data:i}=h({queryKey:["settings"],queryFn:()=>f.getSettings()}),a=c&&d!==null&&c.run_id!==d?c:null,p=i?.endpoint?.startsWith("http://127.0.0.1:")&&i.endpoint!==R?i.endpoint:null,x=t=>{["runs","filters","algorithms"].forEach(m=>v.invalidateQueries({queryKey:[m]})),k(t)};return e.jsxs("div",{className:"max-w-3xl mx-auto space-y-6 py-4",children:[e.jsxs("div",{children:[e.jsx("h1",{className:"text-2xl font-semibold text-heading mb-1.5",children:"Record your first run"}),e.jsxs("p",{className:"text-dark-text-muted",children:["Add one decorator to the function that runs your circuit. Your code and its results stay the same, and ",o,"."]})]}),e.jsx("div",{className:"flex flex-wrap gap-2",role:"group","aria-label":"SDK",children:g.map(t=>e.jsx("button",{type:"button","aria-pressed":t===r,onClick:()=>_(t),className:`px-3.5 py-2 rounded-lg border text-sm font-medium transition-colors ${t===r?"bg-primary-dark border-primary-dark text-white":"bg-dark-surface border-dark-border text-dark-text hover:border-primary/60"}`,children:t.name},t.sdk))}),e.jsxs("ol",{className:"card space-y-7",children:[e.jsxs(n,{n:1,title:`Install QObserva for ${r.name}`,children:[e.jsx(u,{label:"the install command",text:`pip install qobserva "qobserva-agent[${r.extra}]"`},r.sdk),r.note&&e.jsx("p",{className:"text-xs text-dark-text-muted",children:r.note})]}),e.jsx(n,{n:2,title:"Save this as first_run.py",children:e.jsx(u,{label:"the program",text:r.code},r.sdk)}),s&&e.jsx(n,{n:3,title:s.title,children:s.content}),e.jsxs(n,{n:s?4:3,title:"Run it",children:[i?.token_required&&e.jsxs("p",{className:"text-xs text-dark-text-muted",children:["This collector needs a token: set ",e.jsx("code",{className:"font-mono text-dark-text",children:"QOBSERVA_LOCAL_TOKEN"})," to the same value in the terminal you run it from."]}),p&&e.jsxs("p",{className:"text-xs text-dark-text-muted",children:["This collector uses another port: first set ",e.jsxs("code",{className:"font-mono text-dark-text",children:["QOBSERVA_ENDPOINT=",p]})," in the same terminal."]}),e.jsx(u,{label:"the run command",text:"python first_run.py"})]})]}),e.jsx("div",{className:`card flex flex-wrap items-center gap-3 ${a?"!border-success/60":""}`,role:"status",children:a?e.jsxs(e.Fragment,{children:[e.jsx(N,{className:"text-success",size:20}),e.jsxs("div",{className:"flex-1",children:[e.jsx("p",{className:"font-semibold text-heading",children:"Run received"}),e.jsxs("p",{className:"text-sm text-dark-text-muted",children:[C(a)," on ",a.backend_name,", ",a.status]})]}),e.jsx("button",{type:"button",className:"btn-secondary",onClick:()=>x("/"),children:"Go to Home"}),e.jsxs("button",{type:"button",className:"btn-primary inline-flex items-center gap-1.5",onClick:()=>x(`/runs/${a.run_id}`),children:["Open the run ",e.jsx(S,{size:15})]})]}):q?e.jsx("p",{className:"text-sm text-error",children:l}):e.jsxs(e.Fragment,{children:[e.jsxs("span",{className:"relative flex h-2.5 w-2.5",children:[e.jsx("span",{className:"motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-60"}),e.jsx("span",{className:"relative inline-flex rounded-full h-2.5 w-2.5 bg-primary"})]}),e.jsx("p",{className:"text-sm text-dark-text-muted",children:"Waiting for your run. It appears here within a few seconds."})]})})]})}export{L as default};
