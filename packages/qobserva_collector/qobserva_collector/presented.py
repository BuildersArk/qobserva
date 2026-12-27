"""
Runs as the dashboard shows them. Stored bundles are never changed: corrections and names given in the
dashboard are applied when a run is read, and listed under the event's "annotations".
"""
from __future__ import annotations

import copy
import re
from typing import Any, Dict, Optional, Tuple

from .analysis import compute_metrics_and_insights
from .summary import run_algorithm

# qobserva-agent 0.1.2 (QObserva 0.1.6) is the first that keeps the leading zeros of Cirq outcomes.
_CIRQ_FIXED_IN = (0, 1, 2)


def _version(text: Any) -> Optional[Tuple[int, ...]]:
    m = re.match(r"(\d+)\.(\d+)\.(\d+)", text) if isinstance(text, str) else None
    return tuple(int(g) for g in m.groups()) if m else None


def restore_leading_zeros(event: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """
    A corrected copy of a Cirq run recorded by an agent that stored |00> as "0", or None if there is nothing
    to correct. The width comes from the run's own target_bitstrings; without them it is unknown, so the run
    is left as recorded.
    """
    software = event.get("software") or {}
    sdk = software.get("sdk") if isinstance(software, dict) else None
    if not isinstance(sdk, dict) or sdk.get("name") != "cirq":
        return None
    agent = _version(software.get("agent_version"))
    if agent is None or agent >= _CIRQ_FIXED_IN:
        return None
    params = (event.get("program") or {}).get("benchmark_params")
    targets = params.get("target_bitstrings") if isinstance(params, dict) else None
    if not isinstance(targets, list) or not targets or not all(isinstance(t, str) and re.fullmatch("[01]+", t) for t in targets):
        return None
    widths = {len(t) for t in targets}
    counts = (event.get("artifacts") or {}).get("counts")
    histogram = counts.get("histogram") if isinstance(counts, dict) else None
    if len(widths) != 1 or not isinstance(histogram, dict) or not all(re.fullmatch("[01]+", k) for k in histogram):
        return None
    width = widths.pop()
    if not any(len(k) < width for k in histogram) or any(len(k) > width for k in histogram):
        return None
    fixed: Dict[str, int] = {}
    for outcome, n in histogram.items():
        fixed[outcome.zfill(width)] = fixed.get(outcome.zfill(width), 0) + n
    event = copy.deepcopy(event)
    event["artifacts"]["counts"]["histogram"] = fixed
    event.setdefault("annotations", {})["leading_zeros_restored"] = True
    return event


def present_event(event: Dict[str, Any], algorithm: Optional[str]) -> Dict[str, Any]:
    event = restore_leading_zeros(event) or event
    recorded = run_algorithm(event)
    if algorithm != recorded:  # named or renamed in the dashboard
        tags = dict(event.get("tags") or {})
        tags.pop("algorithm", None)
        if algorithm:
            tags["algorithm"] = algorithm
        event = {**event, "tags": tags, "annotations": {**(event.get("annotations") or {}), "recorded_algorithm": recorded}}
    return event


def present_analysis(event: Dict[str, Any], analysis: Dict[str, Any]) -> Dict[str, Any]:
    fixed = restore_leading_zeros(event)
    return compute_metrics_and_insights(fixed) if fixed else analysis
