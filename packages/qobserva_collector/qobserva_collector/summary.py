from __future__ import annotations

import json
import logging
import threading
from typing import Any, Dict, Optional

from sqlalchemy import inspect, or_, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from .models import Run
from .storage import load_analysis_bundle, load_event_bundle

log = logging.getLogger("qobserva_collector")

# Analysis metrics the dashboard charts read for many runs at once.
SUMMARY_METRICS = (
    "qc.circuit.num_qubits",
    "qc.circuit.depth_post",
    "qc.quality.success_probability",
    "qc.cost.estimated_usd",
    "qc.optimization.energy",
)
# program.benchmark_params values shown on the Algorithm Analytics page.
SUMMARY_BENCHMARK_PARAMS = ("energy", "expected_success_rate", "approximation_ratio")

def _str_or_none(value: Any) -> Optional[str]:
    return value if isinstance(value, str) and value.strip() else None

def run_algorithm(event: Dict[str, Any]) -> Optional[str]:
    tags = event.get("tags") or {}
    return _str_or_none(tags.get("algorithm")) if isinstance(tags, dict) else None

def run_summary(event: Dict[str, Any], analysis: Dict[str, Any]) -> Dict[str, Any]:
    """
    The few per-run fields the dashboard aggregates across many runs, so list views can
    get them from /v1/runs?include_summary=true instead of fetching every run's bundle.
    """
    software = event.get("software") or {}
    sdk = software.get("sdk") if isinstance(software, dict) else None
    tags = event.get("tags") or {}
    execution = event.get("execution") or {}
    program = event.get("program") or {}
    params = program.get("benchmark_params") if isinstance(program, dict) else None
    metrics = (analysis or {}).get("metrics") or {}

    provider_job = execution.get("provider_job") if isinstance(execution, dict) else None
    artifacts = event.get("artifacts") or {}
    pending = artifacts.get("pending_job") if isinstance(artifacts, dict) else None
    job_id = next((j.get("job_id") for j in (provider_job, pending) if isinstance(j, dict) and j.get("job_id")), None)

    summary = {
        # The provider's own job/task id (IBM job id, Braket task, D-Wave problem), for correlating runs
        "job_id": _str_or_none(job_id),
        "sdk": (_str_or_none(sdk.get("name")) if isinstance(sdk, dict) else None)
               or (_str_or_none(tags.get("sdk")) if isinstance(tags, dict) else None),
        "runtime_ms": execution.get("runtime_ms") if isinstance(execution, dict) else None,
        "metrics": {k: metrics[k] for k in SUMMARY_METRICS if metrics.get(k) is not None},
        "benchmark_params": {k: params[k] for k in SUMMARY_BENCHMARK_PARAMS
                             if isinstance(params, dict) and params.get(k) is not None},
    }
    error = execution.get("error") if isinstance(execution, dict) else None
    if isinstance(error, dict) and (error.get("type") or error.get("message")):
        # Why a run failed, for reports; the full message stays in the run itself
        summary["error"] = {k: str(error.get(k) or "")[:200] for k in ("type", "message")}
    return summary

def dump_summary(summary: Dict[str, Any]) -> str:
    return json.dumps(summary, separators=(",", ":"))

def upgrade_schema(engine: Engine) -> None:
    """
    Add the algorithm/summary columns to databases created by collector 0.1.4 and older,
    then fill them once from the stored bundles.
    """
    columns = {c["name"] for c in inspect(engine).get_columns("runs")}
    with engine.begin() as conn:
        if "algorithm" not in columns:
            conn.execute(text("ALTER TABLE runs ADD COLUMN algorithm VARCHAR(200)"))
        if "summary" not in columns:
            conn.execute(text("ALTER TABLE runs ADD COLUMN summary TEXT"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_runs_algorithm ON runs (algorithm)"))

    with Session(bind=engine) as db:
        pending = db.query(Run).filter(Run.summary.is_(None)).all()
        if pending:
            log.info("Indexing %d stored runs for the dashboard (one time)...", len(pending))
        for r in pending:
            try:
                event = load_event_bundle(r.artifact_ref)
            except Exception:
                event = {}
            try:
                analysis = load_analysis_bundle(r.analysis_ref)
            except Exception:
                analysis = {}
            r.algorithm = run_algorithm(event)
            r.summary = dump_summary(run_summary(event, analysis))
        db.commit()

SUMMARY_VERSION = 3

def refresh_summaries(engine: Engine) -> Optional[threading.Thread]:
    """
    Once per database: index again the runs whose summary changed since it was written. These are old Cirq
    runs (lost leading zeros), runs that did not succeed (error), D-Wave runs (energy) and runs with a circuit
    (number of qubits). It reads their files, which takes a while for thousands of runs, so it happens in the
    background; if it is interrupted, the next start does it again.
    """
    with engine.connect() as conn:
        if (conn.execute(text("PRAGMA user_version")).scalar() or 0) >= SUMMARY_VERSION:
            return None
    thread = threading.Thread(target=_refresh_summaries, args=(engine,), name="qobserva-refresh", daemon=True)
    thread.start()
    return thread

def _refresh_summaries(engine: Engine) -> None:
    from .presented import present_analysis, restore_leading_zeros
    changed = or_(Run.status != "success", *(Run.summary.contains(f'"sdk":"{sdk}', autoescape=True) for sdk in ("cirq", "dwave")),
                  Run.summary.contains("qc.circuit."))
    try:
        with Session(bind=engine) as db:
            todo = db.query(Run.run_id, Run.artifact_ref, Run.analysis_ref).filter(changed).order_by(Run.created_at.desc()).all()
        for start in range(0, len(todo), 50):
            summaries = {}
            for r in todo[start:start + 50]:
                try:
                    event = load_event_bundle(r.artifact_ref)
                    analysis = present_analysis(event, load_analysis_bundle(r.analysis_ref))
                    summaries[r.run_id] = dump_summary(run_summary(restore_leading_zeros(event) or event, analysis))
                except Exception:
                    log.warning("Could not re-read run %s; its figures stay as they were", r.run_id, exc_info=True)
            with Session(bind=engine) as db:  # short, so that new runs can be stored in between
                for run_id, summary in summaries.items():
                    db.query(Run).filter(Run.run_id == run_id).update({"summary": summary}, synchronize_session=False)
                db.commit()
        with engine.begin() as conn:
            conn.execute(text(f"PRAGMA user_version = {SUMMARY_VERSION}"))
    except Exception:
        log.warning("Could not refresh the figures of earlier runs; the next start tries again", exc_info=True)
