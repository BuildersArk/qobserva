"""Redaction and machine identity, from `openqlogbook`, with QObserva's own setting."""

from __future__ import annotations

import os
from typing import Any, Dict, Optional

from openqlogbook.sanitize import REDACTED, sanitize_error_message
from openqlogbook.sanitize import host_identity as _host_identity

__all__ = ["REDACTED", "host_identity", "sanitize_error_message"]

def host_identity(mode: Optional[str] = None) -> Dict[str, Any]:
    """Machine identity for a run. QOBSERVA_HOST_MODE: "hash" (default), "raw" or "none"."""
    return _host_identity(mode or os.getenv("QOBSERVA_HOST_MODE") or "hash")
