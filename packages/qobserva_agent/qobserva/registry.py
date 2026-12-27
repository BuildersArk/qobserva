"""Adapter selection lives in `openqlogbook`; these names keep existing imports working."""

from openqlogbook.registry import load_adapters, select_adapter

__all__ = ["load_adapters", "select_adapter"]
