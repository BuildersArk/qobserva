"""A web page the user visits must not be able to read or fill the local collector."""
import json

import pytest
from fastapi.testclient import TestClient
from qobserva_collector.api import create_app
from qobserva_collector.config import MAX_BODY_BYTES, is_trusted_host


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("QOBSERVA_DATA_DIR", str(tmp_path))
    for name in ("QOBSERVA_LOCAL_TOKEN", "QOBSERVA_ALLOWED_HOSTS", "QOBSERVA_CORS_ORIGINS"):
        monkeypatch.delenv(name, raising=False)
    return TestClient(create_app())


@pytest.mark.parametrize("host", [
    None, "localhost", "localhost:3000", "LOCALHOST.", "127.0.0.1:8080", "[::1]:8080", "[::1]", "192.168.1.20:3000",
    "collector:8080", "my-laptop:3000", "app.localhost:3000",
])
def test_names_of_this_machine_are_trusted(host, monkeypatch):
    monkeypatch.delenv("QOBSERVA_ALLOWED_HOSTS", raising=False)
    assert is_trusted_host(host)


@pytest.mark.parametrize("host", ["evil.example", "evil.example:8080", "127.0.0.1.evil.example", "localhost.evil.example:80", "[evil.example]"])
def test_domain_names_are_not(host, monkeypatch):
    monkeypatch.delenv("QOBSERVA_ALLOWED_HOSTS", raising=False)
    assert not is_trusted_host(host)


def test_a_site_pointing_its_domain_here_cannot_read_runs(client, monkeypatch):
    assert client.get("/v1/runs", headers={"Host": "evil.example:8080"}).status_code == 403
    monkeypatch.setenv("QOBSERVA_ALLOWED_HOSTS", "lab.example, other.example")
    assert client.get("/v1/runs", headers={"Host": "lab.example:8080"}).status_code == 200


def test_with_a_token_any_host_works_but_only_with_the_token(client, monkeypatch):
    monkeypatch.setenv("QOBSERVA_LOCAL_TOKEN", "test-token")
    host = {"Host": "lab.example"}
    assert client.get("/v1/runs", headers=host).status_code == 401
    assert client.get("/v1/runs", headers={**host, "Authorization": "Bearer wrong"}).status_code == 403
    assert client.get("/v1/runs", headers={**host, "Authorization": "Bearer test-token"}).status_code == 200


def test_oversized_requests_are_refused_unread(client):
    r = client.post("/v1/ingest/run-event", content=b"{}", headers={"Content-Length": str(MAX_BODY_BYTES + 1)})
    assert r.status_code == 413
    assert client.post("/v1/ingest/run-event", content=iter([b"{}"])).status_code == 411


def test_filter_options_and_failure_cause(client):
    def event(run_id, **execution):
        return {
            "schema_version": "0.1.0", "event_id": run_id, "run_id": run_id, "created_at": "2026-01-06T00:00:00Z",
            "project": f"p-{run_id}", "backend": {"provider": "local_sim", "name": "sim"},
            "execution": {"shots": 10, "status": "success", **execution},
            "artifacts": {"result_type": "counts", "counts": {"histogram": {"00": 10}}},
        }
    client.post("/v1/ingest/run-event", json=event("b"))
    client.post("/v1/ingest/run-event", json=event("a", status="failed", error={"type": "ValueError", "message": "x" * 500}))
    assert client.get("/v1/filters").json() == {
        "projects": ["p-a", "p-b"], "providers": ["local_sim"], "statuses": ["failed", "success"]}
    failed, ok = client.get("/v1/runs?include_summary=true").json()
    assert failed["summary"]["error"] == {"type": "ValueError", "message": "x" * 200}
    assert "error" not in ok["summary"]
    assert json.loads(client.get("/v1/runs").text)[0].keys() >= {"run_id", "sdk", "job_id", "algorithm", "shots"}
