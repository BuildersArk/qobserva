"""`qobserva sync`: copy locally stored runs to a team server."""

from __future__ import annotations

import gzip
import json
import os
import time
from pathlib import Path
from urllib.parse import urlsplit

import httpx
from rich.console import Console

from .config import LOOPBACK_HOSTS, load_config

console = Console()
_MAX_ATTEMPTS = 5

def _post(client: httpx.Client, url: str, event: dict) -> httpx.Response:
    """POST one run, waiting when the server is busy or limits the rate."""
    for attempt in range(1, _MAX_ATTEMPTS + 1):
        try:
            response = client.post(url, json=event)
        except httpx.TransportError:
            if attempt == _MAX_ATTEMPTS:
                raise
            time.sleep(2 ** attempt)
            continue
        if response.status_code not in (429, 502, 503, 504) or attempt == _MAX_ATTEMPTS:
            return response
        try:
            wait = float(response.headers.get("retry-after", ""))
        except ValueError:
            wait = 2.0 ** attempt
        if wait > 60:  # not a short pause: the plan's limit is reached
            return response
        time.sleep(wait)
    raise AssertionError("unreachable")

def run_sync(endpoint: str = "", project: str = "") -> int:
    """Returns a process exit code. Safe to repeat: runs already in the workspace are skipped by the server."""
    url = endpoint or os.getenv("QOBSERVA_ENDPOINT", "")
    key = os.getenv("QOBSERVA_API_KEY", "")
    if not url or not key:
        console.print("[red]Set QOBSERVA_ENDPOINT (or --endpoint) and QOBSERVA_API_KEY first.[/red] "
                      "Both are shown in your workspace under API keys.")
        return 1
    parts = urlsplit(url)
    if parts.scheme != "https" and parts.hostname not in LOOPBACK_HOSTS:
        console.print("[red]The endpoint must use https, so that your API key is not sent in clear text.[/red]")
        return 1

    bundles = sorted((Path(load_config().data_dir) / "artifacts").glob("*/*/bundle.json.gz"))
    sent = known = skipped = 0
    failed: list[str] = []
    with httpx.Client(headers={"Authorization": f"Bearer {key}"}, timeout=30.0) as client:
        for path in bundles:
            try:
                with gzip.open(path, "rt", encoding="utf-8") as f:
                    event = json.load(f)
            except (OSError, EOFError, ValueError) as e:
                failed.append(f"{path.parent.name}: cannot read ({type(e).__name__})")
                continue
            if project and event.get("project") != project:
                skipped += 1
                continue
            try:
                response = _post(client, url, event)
            except httpx.HTTPError as e:
                console.print(f"[red]Cannot reach {parts.hostname}: {type(e).__name__}.[/red] {sent} runs were sent. Run it again to continue.")
                return 1
            if response.status_code in (401, 402, 403, 429):
                try:
                    detail = response.json().get("detail")
                except ValueError:
                    detail = None
                console.print(f"[red]Stopped: {detail or f'HTTP {response.status_code}'}[/red] {sent} runs were sent. Run it again to continue.")
                return 1
            if response.is_error:
                failed.append(f"{event.get('run_id')}: HTTP {response.status_code}")
            elif response.json().get("duplicate"):
                known += 1
            else:
                sent += 1
    console.print(f"Sent {sent} runs. {known} were already in the workspace."
                  + (f" {skipped} belong to other projects." if skipped else ""))
    for line in failed[:10]:
        console.print(f"[yellow]Not sent: {line}[/yellow]")
    if len(failed) > 10:
        console.print(f"[yellow]...and {len(failed) - 10} more.[/yellow]")
    return 1 if failed else 0
