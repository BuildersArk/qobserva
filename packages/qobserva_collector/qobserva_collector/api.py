from __future__ import annotations

import hmac
import json
import os
import platform
from importlib import metadata
from typing import Any, Dict, List, Optional
from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from openqlogbook import validate_run

from .config import LOCAL_ORIGIN_REGEX, MAX_BODY_BYTES, is_allowed_origin, is_trusted_host, load_config
from .convert import event_from_run, is_openqlogbook_run
from .db import Base, get_engine, SessionLocal
from .models import Run
from .schema import validate_event_dict
from .storage import (
    store_event_bundle, load_event_bundle,
    store_analysis_bundle, load_analysis_bundle,
)
from .analysis import compute_metrics_and_insights, sampled_shots
from .presented import present_analysis, present_event, restore_leading_zeros
from .summary import dump_summary, refresh_summaries, run_algorithm, run_summary, upgrade_schema

def _dist_version(dist_name: str) -> str:
    try:
        return metadata.version(dist_name)
    except metadata.PackageNotFoundError:
        return "unknown"

class AlgorithmName(BaseModel):
    run_ids: List[str] = Field(min_length=1, max_length=10_000)
    algorithm: Optional[str] = Field(default=None, max_length=200)  # empty: no algorithm

def create_app() -> FastAPI:
    app = FastAPI(title="QObserva Collector", version=_dist_version("qobserva-collector"))

    # The dashboard reaches the collector through its same-origin /api proxy and the
    # agent is not a browser, so only local pages need cross-origin access. This stops
    # arbitrary websites open in the user's browser from writing to the local collector.
    cfg = load_config()
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_origin_regex=None if cfg.cors_origins else LOCAL_ORIGIN_REGEX,
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def reject_foreign_origins(request: Request, call_next):
        # CORS alone does not stop "simple" cross-site POSTs (e.g. text/plain forms),
        # so refuse any write whose browser Origin header is not allowed.
        origin = request.headers.get("origin")
        if request.method not in ("GET", "HEAD", "OPTIONS") and origin and not is_allowed_origin(origin, cfg.cors_origins):
            return JSONResponse(status_code=403, content={"detail": "Origin not allowed"})
        # With a token set, a foreign page gets nothing without it, whatever name it uses.
        if not load_config().require_token and not is_trusted_host(request.headers.get("host")):
            return JSONResponse(status_code=403, content={"detail": "Host not allowed. Add it to QOBSERVA_ALLOWED_HOSTS"})
        length = request.headers.get("content-length", "0")
        if "transfer-encoding" in request.headers or not length.isdigit():
            return JSONResponse(status_code=411, content={"detail": "Content-Length required"})
        if int(length) > MAX_BODY_BYTES:
            return JSONResponse(status_code=413, content={"detail": "Request too large"})
        return await call_next(request)

    Base.metadata.create_all(bind=get_engine())
    upgrade_schema(get_engine())
    app.state.refresh = refresh_summaries(get_engine())

    def get_db():
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    def _get_installed_version(dist_name: str) -> str:
        try:
            return metadata.version(dist_name)
        except metadata.PackageNotFoundError:
            return "unknown"

    def _dist_version_or_none(dist_name: str) -> str | None:
        try:
            return metadata.version(dist_name)
        except metadata.PackageNotFoundError:
            return None

    def _enrich_software_versions(ev: Dict[str, Any]) -> None:
        """
        Fill missing software.* version strings from this collector's environment.

        Client telemetry is preferred when present; this only backfills gaps so
        stored run artifacts and Run Details stay useful for older agents or sparse payloads.
        """
        sw = ev.get("software")
        if sw is None:
            sw = {}
            ev["software"] = sw
        if not isinstance(sw, dict):
            return
        for key, dist in (
            ("qobserva_version", "qobserva"),
            ("agent_version", "qobserva-agent"),
            ("collector_version", "qobserva-collector"),
        ):
            cur = sw.get(key)
            if cur is None or (isinstance(cur, str) and not cur.strip()):
                v = _dist_version_or_none(dist)
                if v:
                    sw[key] = v

    def auth(authorization: str | None = Header(default=None)):
        cfg = load_config()
        if not cfg.require_token:
            return True
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(status_code=401, detail="Missing token")
        token = authorization.split(" ", 1)[1].strip()
        if not hmac.compare_digest(token.encode(), (cfg.token or "").encode()):
            raise HTTPException(status_code=403, detail="Invalid token")
        return True

    @app.post("/v1/ingest/run-event")
    def ingest_run_event(event: Dict[str, Any], _auth: bool = Depends(auth), db: Session = Depends(get_db)):
        """Accepts a QObserva run event or an OpenQLogbook Run record."""
        if is_openqlogbook_run(event):
            errs = validate_run(event)
            if errs:
                raise HTTPException(status_code=400, detail={"errors": errs})
            event = event_from_run(event)
        errs = validate_event_dict(event)
        if errs:
            raise HTTPException(status_code=400, detail={"errors": errs})

        _enrich_software_versions(event)

        run_id = event["run_id"]
        if db.query(Run).filter(Run.run_id == run_id).first():
            return {"accepted": True, "run_id": run_id, "duplicate": True}

        project = event.get("project", "default")
        backend = event.get("backend", {}) or {}
        exec_ = event.get("execution", {}) or {}

        artifact_ref = store_event_bundle(project, run_id, event)
        analysis = compute_metrics_and_insights(event)
        analysis_ref = store_analysis_bundle(project, run_id, analysis)

        rec = Run(
            run_id=run_id,
            event_id=event.get("event_id", ""),
            created_at=event.get("created_at", ""),
            project=project,
            provider=backend.get("provider", "unknown"),
            backend_name=backend.get("name", "unknown"),
            status=exec_.get("status", "unknown"),
            shots=sampled_shots(exec_),  # 0 for runs computed exactly
            artifact_ref=artifact_ref,
            analysis_ref=analysis_ref,
            algorithm=run_algorithm(event),
            summary=dump_summary(run_summary(restore_leading_zeros(event) or event, present_analysis(event, analysis))),
        )
        db.add(rec)
        db.commit()

        return {"accepted": True, "run_id": run_id, "event_id": event.get("event_id")}

    @app.get("/v1/runs", dependencies=[Depends(auth)])
    def list_runs(
        project: str | None = None, 
        provider: str | None = None,
        status: str | None = None,
        start_date: str | None = None,
        end_date: str | None = None,
        algorithm: str | None = None,
        limit: int = 200,
        include_summary: bool = False,
        db: Session = Depends(get_db)
    ):
        # Columns, not objects, and JSON written here: many times faster for thousands of runs.
        q = db.query(Run.run_id, Run.event_id, Run.created_at, Run.project, Run.provider, Run.backend_name,
                     Run.status, Run.shots, Run.algorithm, Run.summary)
        if project:
            q = q.filter(Run.project == project)
        if provider:
            q = q.filter(Run.provider == provider)
        if status:
            q = q.filter(Run.status == status)
        if start_date:
            q = q.filter(Run.created_at >= start_date)
        if end_date:
            q = q.filter(Run.created_at <= end_date)
        if algorithm:
            q = q.filter(Run.algorithm == algorithm)

        rows = q.order_by(Run.id.desc()).limit(limit).all()

        def row(r: Any) -> Dict[str, Any]:
            summary = json.loads(r.summary) if r.summary else None
            d = {
                "run_id": r.run_id,
                "event_id": r.event_id,
                "created_at": r.created_at,
                "project": r.project,
                "provider": r.provider,
                "backend_name": r.backend_name,
                "status": r.status,
                "shots": r.shots,
                # Which SDK and algorithm the run used, for the runs tables (collector 0.1.6+).
                "sdk": summary.get("sdk") if isinstance(summary, dict) else None,
                "job_id": summary.get("job_id") if isinstance(summary, dict) else None,
                "algorithm": r.algorithm,
            }
            if include_summary:
                d["summary"] = summary
            return d

        return Response(json.dumps([row(r) for r in rows], separators=(",", ":")), media_type="application/json")

    @app.get("/v1/filters", dependencies=[Depends(auth)])
    def filter_options(db: Session = Depends(get_db)):
        """What the stored runs can be filtered by."""
        def values(column: Any) -> List[str]:
            return sorted((v for (v,) in db.query(column).distinct() if v), key=str.lower)
        return {"projects": values(Run.project), "providers": values(Run.provider), "statuses": values(Run.status)}

    @app.get("/v1/runs/{run_id}", dependencies=[Depends(auth)])
    def get_run(run_id: str, db: Session = Depends(get_db)):
        r = db.query(Run).filter(Run.run_id == run_id).first()
        if not r:
            raise HTTPException(status_code=404, detail="Not found")
        return present_event(load_event_bundle(r.artifact_ref), r.algorithm)
    
    @app.get("/v1/runs/{project}/{run_id}/event", dependencies=[Depends(auth)])
    def get_run_event(project: str, run_id: str, db: Session = Depends(get_db)):
        """Get event data for a specific run."""
        r = db.query(Run).filter(Run.run_id == run_id, Run.project == project).first()
        if not r:
            raise HTTPException(status_code=404, detail="Run not found")
        return present_event(load_event_bundle(r.artifact_ref), r.algorithm)
    
    @app.get("/v1/runs/{project}/{run_id}/analysis", dependencies=[Depends(auth)])
    def get_project_run_analysis(project: str, run_id: str, db: Session = Depends(get_db)):
        """Get analysis data for a specific run."""
        r = db.query(Run).filter(Run.run_id == run_id, Run.project == project).first()
        if not r:
            raise HTTPException(status_code=404, detail="Run not found")
        return present_analysis(load_event_bundle(r.artifact_ref), load_analysis_bundle(r.analysis_ref))
    
    @app.get("/v1/health")
    def health():
        """Health check endpoint. pid lets `qobserva up` confirm it reached the collector it started."""
        return {"status": "ok", "pid": os.getpid()}
    
    @app.get("/v1/settings", dependencies=[Depends(auth)])
    def get_settings(request: Request, db: Session = Depends(get_db)):
        """Get QObserva settings including data directory."""
        cfg = load_config()
        return {
            "data_dir": cfg.data_dir,
            "data_dir_source": "QOBSERVA_DATA_DIR environment variable" if os.getenv("QOBSERVA_DATA_DIR") else "default (platform-specific user data directory)",
            "runs": db.query(func.count(Run.id)).scalar(),
            "endpoint": f"{request.base_url}v1/ingest/run-event",
            "token_required": cfg.require_token,
            "python_version": platform.python_version(),
            "qobserva_version": _get_installed_version("qobserva"),
            "qobserva_agent_version": _get_installed_version("qobserva-agent"),
            "qobserva_collector_version": _get_installed_version("qobserva-collector"),
            "qobserva_local_version": _get_installed_version("qobserva-local"),
        }

    @app.get("/v1/runs/{run_id}/analysis", dependencies=[Depends(auth)])
    def get_run_analysis(run_id: str, db: Session = Depends(get_db)):
        r = db.query(Run).filter(Run.run_id == run_id).first()
        if not r:
            raise HTTPException(status_code=404, detail="Not found")
        return present_analysis(load_event_bundle(r.artifact_ref), load_analysis_bundle(r.analysis_ref))

    @app.post("/v1/runs/algorithm", dependencies=[Depends(auth)])
    def name_algorithm(body: AlgorithmName, db: Session = Depends(get_db)):
        """Set the algorithm of stored runs. The recorded events keep the tag they were sent with."""
        name = (body.algorithm or "").strip() or None
        updated = 0
        for i in range(0, len(body.run_ids), 500):
            updated += (
                db.query(Run)
                .filter(Run.run_id.in_(body.run_ids[i:i + 500]))
                .update({Run.algorithm: name}, synchronize_session=False)
            )
        if not updated:
            raise HTTPException(status_code=404, detail="Runs not found")
        db.commit()
        return {"updated": updated, "algorithm": name}

    @app.get("/v1/algorithms", dependencies=[Depends(auth)])
    def get_algorithms(
        limit: int = 1000,
        db: Session = Depends(get_db)
    ):
        """Get list of unique algorithms (with run counts) among the latest `limit` runs."""
        latest = db.query(Run.id, Run.algorithm).order_by(Run.id.desc()).limit(limit).subquery()
        rows = (
            db.query(latest.c.algorithm, func.count())
            .filter(latest.c.algorithm.isnot(None))
            .group_by(latest.c.algorithm)
            .order_by(latest.c.algorithm)
            .all()
        )
        return {"algorithms": [{"name": name, "count": count} for name, count in rows]}

    return app
