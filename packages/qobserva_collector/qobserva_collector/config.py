from __future__ import annotations

import ipaddress
import os
import re
from dataclasses import dataclass, field
from platformdirs import user_data_dir

# Browser origins allowed by default: pages served from this machine on any port.
LOCAL_ORIGIN_REGEX = r"https?://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?"

MAX_BODY_BYTES = 64 * 1024 * 1024  # one request; far above any real run, protects memory

@dataclass(frozen=True)
class CollectorConfig:
    data_dir: str
    require_token: bool
    token: str | None
    # Explicit browser origins from QOBSERVA_CORS_ORIGINS (comma-separated).
    # Empty means "local origins only".
    cors_origins: list[str] = field(default_factory=list)

def is_allowed_origin(origin: str, cors_origins: list[str]) -> bool:
    if cors_origins:
        return "*" in cors_origins or origin in cors_origins
    return re.fullmatch(LOCAL_ORIGIN_REGEX, origin) is not None

def is_trusted_host(header: str | None) -> bool:
    """
    Whether a request's Host header names this machine rather than someone's website.

    A web page can point its own domain at 127.0.0.1 and then read a local service as if it were the same
    site (DNS rebinding). That needs a public domain name, so IP addresses, names without a dot (localhost,
    Docker services, this computer) and the names in QOBSERVA_ALLOWED_HOSTS are accepted, and nothing else.
    """
    if not header:
        return True  # HTTP/1.0 clients; browsers always send it
    host = header.strip().lower()
    host = host[1:].partition("]")[0] if host.startswith("[") else host.rpartition(":")[0] or host
    host = host.rstrip(".")
    allowed = {h.strip().lower() for h in os.getenv("QOBSERVA_ALLOWED_HOSTS", "").split(",") if h.strip()}
    if "." not in host or host.endswith(".localhost") or host in allowed:
        return ":" not in host or _is_ip(host)
    return _is_ip(host)

def _is_ip(host: str) -> bool:
    try:
        ipaddress.ip_address(host)
        return True
    except ValueError:
        return False

def load_config() -> CollectorConfig:
    data_dir = os.getenv("QOBSERVA_DATA_DIR") or user_data_dir("qobserva", "qobserva")
    token = os.getenv("QOBSERVA_LOCAL_TOKEN")
    cors_origins = [o.strip() for o in os.getenv("QOBSERVA_CORS_ORIGINS", "").split(",") if o.strip()]
    return CollectorConfig(
        data_dir=data_dir,
        require_token=bool(token),
        token=token,
        cors_origins=cors_origins,
    )
