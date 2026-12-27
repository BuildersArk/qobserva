"""
OpenQLogbook Run record -> QObserva run event.

This file ships, identical, in qobserva-agent (which records through OpenQLogbook and sends events that
any collector version understands) and in qobserva-collector (which also accepts OpenQLogbook records
from other tools). tests/packaging enforces that the two copies match.
"""

from __future__ import annotations

import uuid
from typing import Any, Dict

EVENT_SCHEMA_VERSION = "0.1.0"
_EVENT_ID_NAMESPACE = uuid.UUID("6f2a5a3e-4a0b-5d0f-9b54-0d6a6c1d7f10")

def is_openqlogbook_run(record: Any) -> bool:
    return isinstance(record, dict) and "spec_version" in record and "schema_version" not in record

def event_from_run(run: Dict[str, Any]) -> Dict[str, Any]:
    """The event for a valid Run record. Fields the event format requires get its usual defaults."""
    core = dict(run["execution"])
    extensions = {k: v for k, v in (run.get("extensions") or {}).items() if isinstance(v, dict)}
    job = dict(core.pop("job", None) or {})

    execution: Dict[str, Any] = {"error": None, **core}
    # Runs computed exactly, and runs whose shots are unknown, carry shots=1: the event format requires it.
    execution["shots"] = 1 if core.get("exact") else int(core.get("shots") or 1)
    for extension in extensions.values():
        for key, value in (extension.get("job") or {}).items():
            job.setdefault(key, value)
        for key, value in (extension.get("execution") or {}).items():
            execution.setdefault(key, value)
    if job:
        execution["provider_job"] = job

    environment = run.get("environment") or {}
    producer = run["producer"]
    program = run.get("program") or {}
    cost = run.get("cost") or {}
    result = dict(run["result"])

    event: Dict[str, Any] = {
        "schema_version": EVENT_SCHEMA_VERSION,
        "event_id": str(uuid.uuid5(_EVENT_ID_NAMESPACE, run["run_id"])),
        "run_id": run["run_id"],
        "created_at": core["started_at"],
        "project": run["project"],
        "tags": run.get("tags") or {},
        "actor": {k: environment[k] for k in ("host", "host_hash") if k in environment},
        "software": {
            "sdk": run.get("sdk") or {},
            "openqlogbook": {"spec_version": run["spec_version"], "producer": producer},
            **({"python_version": environment["python_version"]} if "python_version" in environment else {}),
        },
        "backend": run["backend"],
        "program": {
            "kind": program.get("kind", "circuit"),
            "benchmark_id": program.get("benchmark_id"),
            "benchmark_params": program.get("benchmark_params") or {},
            "program_hash": program.get("hash"),
            "circuit_metrics": program.get("circuit_metrics") or {},
            **({"circuit": program["circuit"]} if program.get("circuit") else {}),
        },
        "execution": execution,
        "cost": {
            "currency": cost.get("currency", "USD"),
            "estimated_cost": cost.get("amount"),
            "cost_source": cost.get("source", "unknown"),
            "provider_cost_breakdown": cost.get("breakdown") or {},
        },
        "artifacts": {"result_type": result.pop("type"), **result},
        "provider_payload": {"included": False},
    }
    # Anything another tool put in extensions beyond what the event format has a place for.
    other = {name: rest for name, ext in extensions.items()
             if (rest := {k: v for k, v in ext.items() if k not in ("job", "execution")})}
    if other:
        event["extensions"] = other
    return event
