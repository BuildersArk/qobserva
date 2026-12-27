"""`qobserva sync` against a real HTTP server, reading runs stored by the real collector."""

from __future__ import annotations

import json
import threading
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest

pytest.importorskip("fastapi")
from fastapi.testclient import TestClient  # noqa: E402

from qobserva_local.sync import run_sync  # noqa: E402


def _event(run_id, project="demo"):
    return {"schema_version": "0.1.0", "event_id": str(uuid.uuid4()), "run_id": run_id, "created_at": "2026-01-01T00:00:00Z",
            "project": project, "tags": {}, "software": {"sdk": {"name": "qiskit"}},
            "backend": {"provider": "local_sim", "name": "sim"}, "execution": {"shots": 8, "status": "success"},
            "artifacts": {"result_type": "counts", "counts": {"histogram": {"00": 8}}}}


@pytest.fixture
def team(tmp_path, monkeypatch):
    """Two stored runs and a server that keeps what it receives. `answers` holds replies to give first."""
    monkeypatch.setenv("QOBSERVA_DATA_DIR", str(tmp_path))
    from qobserva_collector.api import create_app
    client = TestClient(create_app())
    for run_id, project in (("one", "demo"), ("two", "other")):
        assert client.post("/v1/ingest/run-event", json=_event(run_id, project)).status_code == 200

    class Handler(BaseHTTPRequestHandler):
        received: dict = {}
        keys: set = set()
        answers: list = []

        def do_POST(self):
            event = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            self.keys.add(self.headers["Authorization"])
            if self.answers:
                status, headers, body = self.answers.pop(0)
            else:
                status, headers, body = 200, {}, {"accepted": True, "duplicate": event["run_id"] in self.received}
                self.received[event["run_id"]] = event
            data = json.dumps(body).encode()
            self.send_response(status)
            for k, v in {**headers, "Content-Length": str(len(data))}.items():
                self.send_header(k, v)
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, *_):
            pass

    Handler.received, Handler.keys, Handler.answers = {}, set(), []
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    monkeypatch.setenv("QOBSERVA_ENDPOINT", f"http://127.0.0.1:{server.server_port}/v1/ingest/run-event")
    monkeypatch.setenv("QOBSERVA_API_KEY", "qok_test")
    yield Handler
    server.shutdown()
    server.server_close()


def test_sends_every_run_once(team, capsys):
    assert run_sync() == 0
    assert set(team.received) == {"one", "two"} and team.keys == {"Bearer qok_test"}
    assert team.received["one"]["artifacts"]["counts"]["histogram"] == {"00": 8}
    assert run_sync() == 0
    assert "Sent 0 runs. 2 were already" in capsys.readouterr().out


def test_one_project(team):
    assert run_sync(project="other") == 0
    assert set(team.received) == {"two"}


def test_waits_when_asked_to(team):
    team.answers.append((429, {"Retry-After": "0"}, {"detail": "slow down"}))
    assert run_sync() == 0
    assert set(team.received) == {"one", "two"}


@pytest.mark.parametrize("answer", [(401, {}, {"detail": "Invalid API key"}), (429, {"Retry-After": "86400"}, {"detail": "plan limit"})])
def test_stops_with_the_servers_reason(team, capsys, answer):
    team.answers.append(answer)
    assert run_sync() == 1
    assert answer[2]["detail"] in capsys.readouterr().out and team.received == {}


def test_unreadable_run_is_reported_and_the_rest_sent(team, tmp_path, capsys):
    next((tmp_path / "artifacts").glob("*/one/bundle.json.gz")).write_bytes(b"broken")
    assert run_sync() == 1
    assert set(team.received) == {"two"} and "cannot read" in capsys.readouterr().out


def test_key_is_never_sent_in_clear_text(team, monkeypatch):
    assert run_sync(endpoint="http://cloud.example/v1/ingest/run-event") == 1
    monkeypatch.delenv("QOBSERVA_API_KEY")
    assert run_sync() == 1
    assert team.keys == set()
