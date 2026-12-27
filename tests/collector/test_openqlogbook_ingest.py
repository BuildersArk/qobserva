from __future__ import annotations

import openqlogbook
from fastapi.testclient import TestClient
from qobserva_collector.api import create_app


def test_records_from_any_openqlogbook_tool_are_stored_and_shown(tmp_path, monkeypatch):
    monkeypatch.setenv("QOBSERVA_DATA_DIR", str(tmp_path))
    records: list = []

    @openqlogbook.build_recorder(project="lab", on_record=records.append)
    def bell():
        return {"00": 5, "11": 3}

    bell()
    client = TestClient(create_app())
    response = client.post("/v1/ingest/run-event", json=records[0])
    assert response.status_code == 200, response.text
    run_id = records[0]["run_id"]
    assert client.get(f"/v1/runs/{run_id}").json()["artifacts"]["counts"]["histogram"] == {"00": 5, "11": 3}
    assert client.get(f"/v1/runs/{run_id}/analysis").json()["metrics"]["qc.shots"] == 8
    assert client.get("/v1/runs").json()[0]["project"] == "lab"


def test_invalid_openqlogbook_record_is_refused(tmp_path, monkeypatch):
    monkeypatch.setenv("QOBSERVA_DATA_DIR", str(tmp_path))
    client = TestClient(create_app())
    assert client.post("/v1/ingest/run-event", json={"spec_version": "0.1.0", "record_type": "run"}).status_code in (400, 422)
    assert client.get("/v1/runs").json() == []
