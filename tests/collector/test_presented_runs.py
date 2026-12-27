"""Names given in the dashboard and the correction of old Cirq outcomes; stored bundles must stay as recorded."""
import gzip
import json
import sqlite3
import uuid

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def make_client(tmp_path, monkeypatch):
    from qobserva_collector.api import create_app
    monkeypatch.setenv("QOBSERVA_DATA_DIR", str(tmp_path))
    monkeypatch.delenv("QOBSERVA_LOCAL_TOKEN", raising=False)
    return lambda: TestClient(create_app())


def event(agent="0.1.0", sdk="cirq", histogram=None, targets=("00", "11"), **tags):
    return {
        "schema_version": "0.1.0", "event_id": str(uuid.uuid4()), "run_id": str(uuid.uuid4()),
        "created_at": "2026-01-21T20:27:00Z", "project": "p", "tags": {"sdk": sdk, **tags},
        "software": {"sdk": {"name": sdk, "version": "1.6.1"}, "agent_version": agent, "python_version": "3.12.10"},
        "backend": {"provider": "local_sim", "name": "sim"},
        "program": {"kind": "circuit", "benchmark_params": {"target_bitstrings": list(targets)} if targets else {}},
        "execution": {"status": "success", "shots": 1024, "runtime_ms": 5},
        "artifacts": {"result_type": "counts", "counts": {"histogram": histogram or {"0": 529, "11": 495}}},
    }


def send(client, e):
    r = client.post("/v1/ingest/run-event", json=e)
    assert r.status_code == 200, r.text
    return e["run_id"]


def stored(tmp_path, run_id):
    (path,) = tmp_path.rglob(f"*/{run_id}/bundle.json.gz")
    return json.loads(gzip.decompress(path.read_bytes()))


def on_target(client, run_id):
    row = next(r for r in client.get("/v1/runs?include_summary=true").json() if r["run_id"] == run_id)
    return row["summary"]["metrics"].get("qc.quality.success_probability")


def test_old_cirq_outcomes_are_corrected_when_read(make_client, tmp_path):
    client = make_client()
    run_id = send(client, event())
    shown = client.get(f"/v1/runs/{run_id}").json()
    assert shown["artifacts"]["counts"]["histogram"] == {"00": 529, "11": 495}
    assert shown["annotations"] == {"leading_zeros_restored": True}
    assert client.get(f"/v1/runs/p/{run_id}/event").json() == shown
    for url in (f"/v1/runs/{run_id}/analysis", f"/v1/runs/p/{run_id}/analysis"):
        assert client.get(url).json()["metrics"]["qc.quality.success_probability"] == 1.0
    assert on_target(client, run_id) == 1.0
    assert stored(tmp_path, run_id)["artifacts"]["counts"]["histogram"] == {"0": 529, "11": 495}


@pytest.mark.parametrize("e", [
    event(agent="0.1.2"),                                       # recorded correctly
    event(sdk="qiskit"),
    event(targets=None),                                        # width unknown
    event(targets=("0", "11")),                                 # width unclear
    event(histogram={"0": 1, "101": 1}),                        # wider than the targets
    event(histogram={"00": 500, "11": 524}),
])
def test_other_runs_are_shown_as_recorded(make_client, e):
    client = make_client()
    run_id = send(client, e)
    shown = client.get(f"/v1/runs/{run_id}").json()
    assert shown["artifacts"] == e["artifacts"] and "annotations" not in shown


def refreshed(client):
    client.app.state.refresh.join(30)  # earlier runs are read again in the background
    return client


def test_figures_of_an_existing_database_are_refreshed_once(make_client, tmp_path):
    client = make_client()
    run_id = send(client, event())
    con = sqlite3.connect(tmp_path / "qobserva.sqlite3")  # as an earlier collector left it
    con.execute("""update runs set summary = '{"sdk":"cirq","metrics":{"qc.quality.success_probability":0.48}}'""")
    con.execute("pragma user_version = 0")
    con.commit()
    con.close()
    assert on_target(client, run_id) == 0.48
    assert on_target(refreshed(make_client()), run_id) == 1.0
    assert make_client().app.state.refresh is None  # only once


def test_failure_causes_are_added_to_an_existing_database(make_client, tmp_path):
    failed = event()
    failed["execution"].update(status="failed", error={"type": "ValueError", "message": "bad"})
    run_id = send(make_client(), failed)
    con = sqlite3.connect(tmp_path / "qobserva.sqlite3")
    con.execute('''update runs set summary = '{"sdk":"cirq","metrics":{}}' ''')
    con.execute("pragma user_version = 1")
    con.commit()
    con.close()
    (row,) = refreshed(make_client()).get("/v1/runs?include_summary=true").json()
    assert row["run_id"] == run_id and row["summary"]["error"] == {"type": "ValueError", "message": "bad"}


def test_name_rename_and_clear_an_algorithm(make_client, tmp_path):
    client = make_client()
    a, b = send(client, event(algorithm="bell")), send(client, event())
    assert client.post("/v1/runs/algorithm", json={"run_ids": [a, b], "algorithm": " ghz "}).json() == {"updated": 2, "algorithm": "ghz"}
    assert client.get("/v1/algorithms").json() == {"algorithms": [{"name": "ghz", "count": 2}]}
    assert len(client.get("/v1/runs?algorithm=ghz").json()) == 2
    shown = client.get(f"/v1/runs/{a}").json()
    assert shown["tags"]["algorithm"] == "ghz" and shown["annotations"]["recorded_algorithm"] == "bell"
    assert client.get(f"/v1/runs/{b}").json()["annotations"]["recorded_algorithm"] is None
    assert stored(tmp_path, a)["tags"]["algorithm"] == "bell"
    assert client.post("/v1/runs/algorithm", json={"run_ids": [a], "algorithm": ""}).status_code == 200
    assert "algorithm" not in client.get(f"/v1/runs/{a}").json()["tags"]
    # A name survives a restart of the collector
    assert make_client().get("/v1/algorithms").json() == {"algorithms": [{"name": "ghz", "count": 1}]}


def test_naming_rejects_bad_requests(make_client, monkeypatch):
    client = make_client()
    run_id = send(client, event())

    def post(body, **kw):
        return client.post("/v1/runs/algorithm", json=body, **kw).status_code

    assert post({"run_ids": [], "algorithm": "x"}) == 422
    assert post({"run_ids": [run_id], "algorithm": "x" * 201}) == 422
    assert post({"run_ids": ["missing"], "algorithm": "x"}) == 404
    assert post({"run_ids": [run_id], "algorithm": "x"}, headers={"Origin": "https://evil.example"}) == 403
    monkeypatch.setenv("QOBSERVA_LOCAL_TOKEN", "test-token")
    assert post({"run_ids": [run_id], "algorithm": "x"}) == 401


def test_a_moved_data_folder_still_opens_its_runs(make_client, tmp_path, monkeypatch):
    run_id = send(make_client(), event(agent="0.2.0", histogram={"00": 500, "11": 524}))
    moved = tmp_path / "moved"
    moved.mkdir()
    (tmp_path / "artifacts").rename(moved / "artifacts")
    (moved / "qobserva.sqlite3").write_bytes((tmp_path / "qobserva.sqlite3").read_bytes())
    monkeypatch.setenv("QOBSERVA_DATA_DIR", str(moved))
    from qobserva_collector.api import create_app
    client = TestClient(create_app())
    assert client.get(f"/v1/runs/{run_id}").json()["run_id"] == run_id
    assert client.get(f"/v1/runs/{run_id}/analysis").json()["metrics"]["qc.quality.success_probability"] == 1.0
