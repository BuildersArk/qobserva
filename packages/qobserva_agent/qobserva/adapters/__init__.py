"""The SDK adapters live in the open-source `openqlogbook` package; these names keep existing imports working."""

from openqlogbook.adapters.base import Adapter, AdapterContext

__all__ = ["Adapter", "AdapterContext"]
