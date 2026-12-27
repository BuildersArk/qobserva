"""`qobserva up` / `qobserva down` only act on the QObserva processes they started."""

from __future__ import annotations

import json
import subprocess
import sys
import time
from urllib.parse import urlparse

import psutil
import pytest

from qobserva_local import pids, process

def _sleeper(seconds: int = 30) -> subprocess.Popen:
    """An unrelated program (not QObserva)."""
    return subprocess.Popen([sys.executable, "-c", f"import time; time.sleep({seconds})"])

def _reap(proc: subprocess.Popen) -> None:
    """Stop a test subprocess and collect its exit status (no ResourceWarning)."""
    if proc.poll() is None:
        proc.kill()
    proc.wait(timeout=10)

@pytest.fixture
def data_dir(tmp_path, monkeypatch):
    monkeypatch.setenv("QOBSERVA_DATA_DIR", str(tmp_path / "data"))
    return tmp_path / "data"

def test_pid_file_records_start_time(data_dir):
    pids.write_pid("collector", psutil.Process().pid)
    data = json.loads(pids.pid_path("collector").read_text())
    assert data["pid"] == psutil.Process().pid
    assert data["create_time"] == pytest.approx(psutil.Process().create_time())
    assert pids.qobserva_process("collector").pid == psutil.Process().pid

def test_down_leaves_a_reused_pid_alone(data_dir):
    other = _sleeper()
    try:
        # The pid file says QObserva started at another time: the pid now belongs to another program.
        pids.pid_path("collector").write_text(json.dumps({"pid": other.pid, "create_time": 1_000_000.0}))
        assert pids.qobserva_process("collector") is None
        assert process.stop_pid("collector") is False
        assert other.poll() is None, "an unrelated process was stopped"
        assert not pids.pid_path("collector").exists(), "stale pid file should be removed"
    finally:
        _reap(other)

def test_down_leaves_unrelated_process_from_old_style_pid_file_alone(data_dir):
    other = _sleeper()
    try:
        pids.pid_path("ui").write_text(str(other.pid))  # qobserva-local 0.1.3 format
        assert process.stop_pid("ui") is False
        assert other.poll() is None
    finally:
        _reap(other)

def test_down_stops_the_recorded_process(data_dir):
    proc = _sleeper()
    pids.write_pid("collector", proc.pid)
    assert process.stop_pid("collector") is True
    proc.wait(timeout=10)
    assert not pids.pid_path("collector").exists()

def test_up_waits_for_its_own_collector_not_another_one(collector, data_dir, monkeypatch):
    """Another collector answering on the port must not count as the one `up` started."""
    port = urlparse(collector).port
    monkeypatch.setenv("QOBSERVA_COLLECTOR_PORT", str(port))

    # Our "collector" dies right away, as uvicorn does when the port is already taken.
    ours = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(1); raise SystemExit(1)"])
    t0 = time.time()
    assert process.wait_for_collector(ours, timeout_s=15) == "exited"
    _reap(ours)
    assert time.time() - t0 < 10

    # Still alive but never answering: timeout, not "ok".
    alive = _sleeper()
    try:
        assert process.wait_for_collector(alive, timeout_s=2) == "timeout"
    finally:
        _reap(alive)

def test_up_accepts_the_collector_it_started(data_dir, monkeypatch):
    from conftest import free_port
    port = free_port()
    monkeypatch.setenv("QOBSERVA_COLLECTOR_PORT", str(port))
    proc = process.start_collector_native()
    try:
        assert process.wait_for_collector(proc, timeout_s=60) == "ok"
        assert pids.qobserva_process("collector") is not None
    finally:
        assert process.stop_pid("collector") is True
        proc.wait(timeout=10)

def test_dashboard_server_answers_while_another_connection_is_idle(tmp_path, data_dir, monkeypatch):
    """An idle browser connection (e.g. Chrome's preconnect) must not block the dashboard."""
    import socket
    from types import SimpleNamespace

    import httpx
    from conftest import free_port

    ui = tmp_path / "ui_dist"
    ui.mkdir()
    (ui / "index.html").write_text("<html>ok</html>")
    port = free_port()
    cfg = SimpleNamespace(ui_host="127.0.0.1", ui_port=port, collector_host="127.0.0.1", collector_port=free_port())
    monkeypatch.setattr(process, "write_pid", lambda *a: None)
    process._start_static_server(ui, cfg)

    idle = socket.create_connection(("127.0.0.1", port))  # connects, never sends a request
    try:
        assert httpx.get(f"http://127.0.0.1:{port}/", timeout=5).status_code == 200
    finally:
        idle.close()

def test_dashboard_html_is_revalidated_and_hashed_assets_are_cached(tmp_path, data_dir, monkeypatch):
    """
    After an upgrade the browser must load the new dashboard: index.html (also served for SPA
    routes like /runs/<id>) is never reused from cache without revalidating, while the
    content-hashed files under /assets/ can be cached for good.
    """
    from types import SimpleNamespace

    import httpx
    from conftest import free_port

    ui = tmp_path / "ui_dist"
    (ui / "assets").mkdir(parents=True)
    (ui / "index.html").write_text('<html><script src="/assets/index-abc123.js"></script></html>')
    (ui / "assets" / "index-abc123.js").write_text("console.log(1)")
    port = free_port()
    cfg = SimpleNamespace(ui_host="127.0.0.1", ui_port=port, collector_host="127.0.0.1", collector_port=free_port())
    monkeypatch.setattr(process, "write_pid", lambda *a: None)
    process._start_static_server(ui, cfg)
    base = f"http://127.0.0.1:{port}"

    for path in ("/", "/index.html", "/runs/some-run-id"):
        r = httpx.get(base + path, timeout=5)
        assert r.status_code == 200 and "index-abc123.js" in r.text
        assert r.headers["cache-control"] == "no-cache", path

    asset = httpx.get(base + "/assets/index-abc123.js", timeout=5)
    assert asset.status_code == 200
    assert asset.headers["cache-control"] == "public, max-age=31536000, immutable"


def test_dashboard_serves_files_requested_with_a_query_string(tmp_path, data_dir, monkeypatch):
    """index.html links icons as /favicon.ico?v=7: those must return the file, not index.html."""
    from types import SimpleNamespace

    import httpx
    from conftest import free_port

    ui = tmp_path / "ui_dist"
    ui.mkdir()
    (ui / "index.html").write_text("<html>app</html>")
    (ui / "site.webmanifest").write_text('{"name": "QObserva"}')
    (ui / "favicon.ico").write_bytes(b"ICO-test-bytes")
    port = free_port()
    cfg = SimpleNamespace(ui_host="127.0.0.1", ui_port=port, collector_host="127.0.0.1", collector_port=free_port())
    monkeypatch.setattr(process, "write_pid", lambda *a: None)
    process._start_static_server(ui, cfg)
    base = f"http://127.0.0.1:{port}"

    manifest = httpx.get(base + "/site.webmanifest?v=7", timeout=5)
    assert manifest.status_code == 200 and manifest.json() == {"name": "QObserva"}
    icon = httpx.get(base + "/favicon.ico?v=7", timeout=5)
    assert icon.status_code == 200 and icon.content == b"ICO-test-bytes"
    # SPA routes with a query string still get index.html
    route = httpx.get(base + "/compare?runA=a&runB=b", timeout=5)
    assert route.status_code == 200 and route.text == "<html>app</html>"

@pytest.fixture
def dashboard(tmp_path, data_dir, monkeypatch):
    """Starts the dashboard server on a loopback port; ui_host is what the user configured."""
    from types import SimpleNamespace

    from conftest import free_port

    ui = tmp_path / "ui_dist"
    ui.mkdir()
    (ui / "index.html").write_text("<html>app</html>")
    (tmp_path / "secret.txt").write_text("secret")
    monkeypatch.setattr(process, "write_pid", lambda *a: None)
    monkeypatch.delenv("QOBSERVA_LOCAL_TOKEN", raising=False)
    monkeypatch.delenv("QOBSERVA_ALLOWED_HOSTS", raising=False)

    def start():
        cfg = SimpleNamespace(ui_host="127.0.0.1", ui_port=free_port(), collector_host="127.0.0.1", collector_port=free_port())
        process._start_static_server(ui, cfg)
        return cfg, f"http://127.0.0.1:{cfg.ui_port}"
    return start

def test_dashboard_refuses_other_sites_and_stays_in_its_folder(dashboard):
    import httpx

    _, base = dashboard()
    page = httpx.get(base + "/", timeout=5)
    assert page.status_code == 200
    assert "frame-ancestors 'none'" in page.headers["content-security-policy"]
    assert page.headers["x-content-type-options"] == "nosniff"
    for path in ("/", "/api/runs"):
        assert httpx.get(base + path, headers={"Host": "evil.example"}, timeout=5).status_code == 403
    assert httpx.post(base + "/api/runs/algorithm", headers={"Host": "evil.example"}, json={}, timeout=5).status_code == 403
    assert httpx.post(base + "/index.html", timeout=5).status_code == 404
    for path in ("/..%2fsecret.txt", "/%2e%2e/secret.txt", "/..%5csecret.txt"):
        assert "secret" not in httpx.get(base + path, timeout=5).text
    assert httpx.get(base + "/api/runs", timeout=5).status_code == 502  # no collector is running here

def test_dashboard_open_to_other_machines_asks_for_the_token(dashboard, monkeypatch):
    import httpx

    cfg, base = dashboard()
    monkeypatch.setenv("QOBSERVA_LOCAL_TOKEN", "test-token")
    assert httpx.get(base + "/", timeout=5).status_code == 200  # only this machine can reach it
    cfg.ui_host = "0.0.0.0"
    assert httpx.get(base + "/", timeout=5).status_code == 401
    assert httpx.get(base + "/", auth=("me", "wrong"), timeout=5).status_code == 401
    assert httpx.get(base + "/", headers={"Authorization": "Basic !!"}, timeout=5).status_code == 401
    assert httpx.get(base + "/", auth=("me", "test-token"), timeout=5).status_code == 200
