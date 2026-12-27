"""`@observe_run`: records a run with OpenQLogbook and delivers it to the QObserva collector."""

from __future__ import annotations

import os
from importlib import metadata
from typing import Any, Dict, Optional

from openqlogbook import Producer, build_recorder

from .convert import event_from_run
from .emitter import emit

def _package_version(dist_name: str) -> str | None:
    try:
        return metadata.version(dist_name)
    except metadata.PackageNotFoundError:
        return None

def observe_run(
    project: str,
    tags: Optional[Dict[str, str]] = None,
    capture_program: str = "full",
    await_result: bool = False,
    measurement_key: Optional[str] = None,
    benchmark_id: Optional[str] = None,
    benchmark_params: Optional[Dict[str, Any]] = None,
    endpoint: str | None = None,
    api_key: str | None = None,
    backend: Any = None,
    provider: str | None = None,
    circuit: Any = None,
):
    """
    Decorator to instrument quantum program runs with QObserva telemetry.
    
    **IMPORTANT: Always include SDK tag for reliable adapter selection!**
    
    Args:
        project: Project name (user-defined, used for grouping runs)
        tags: Dictionary of tags. **REQUIRED: Include "sdk" tag** (e.g., {"sdk": "qiskit"})
        capture_program: What to record about the circuit. "full" (default): metrics, a hash, the circuit
            as OpenQASM/Quil and a text diagram (stored by your collector; local by default).
            "hash": metrics and a hash only (the 0.1.7 behavior). "none": nothing about the circuit.
        await_result: If True, await async results (e.g., Task.result())
        measurement_key: Framework-specific measurement key (e.g., for Cirq)
        benchmark_id: Optional benchmark identifier
        benchmark_params: Optional benchmark parameters
        endpoint: Optional custom collector endpoint
        api_key: Optional API key for authentication
        backend: Optional backend the run executed on, when the SDK result does not say
            (e.g. Qiskit V2 primitive results carry no backend). Either an SDK backend
            object (AerSimulator(), service.backend("ibm_brisbane"), ...) or a name string.
        provider: Optional provider label to record (e.g. "ibm", "aws_braket", "local_sim").
        circuit: Optional circuit the run executes (Qiskit QuantumCircuit, Cirq Circuit, Braket Circuit
            or pyQuil Program), to record its qubits, depth and gate counts. Not needed for IBM Runtime
            jobs or PennyLane QNodes, whose circuits are read automatically. capture_program="none"
            turns circuit metrics off.
    
    Example:
        @observe_run(
            project="my_project",
            tags={"sdk": "qiskit", "algorithm": "vqe"}  # ← SDK tag is REQUIRED!
        )
        def my_quantum_algorithm():
            # Your code here
            return result
    
    Supported SDK values: "qiskit", "braket", "cirq", "pennylane", "pyquil", "dwave"
    """
    producer = Producer(name="qobserva-agent", version=_package_version("qobserva-agent"), label="QObserva",
                        decorator="@observe_run", docs_url="https://qobserva.com/docs.html")

    def deliver(run: Dict[str, Any]) -> None:
        event = event_from_run(run)
        for key, dist in (("agent_version", "qobserva-agent"), ("qobserva_version", "qobserva"),
                          ("collector_version", "qobserva-collector")):
            version = _package_version(dist)
            if version:
                event["software"][key] = version
        emit(event, endpoint=endpoint, api_key=api_key)

    return build_recorder(
        project, deliver, producer=producer, tags=tags, capture_program=capture_program, await_result=await_result,
        measurement_key=measurement_key, benchmark_id=benchmark_id, benchmark_params=benchmark_params,
        backend=backend, provider=provider, circuit=circuit,
        host_mode=os.getenv("QOBSERVA_HOST_MODE") or "hash")
