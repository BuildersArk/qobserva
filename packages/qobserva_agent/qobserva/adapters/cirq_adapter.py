"""Moved to openqlogbook.adapters.cirq_adapter; this name keeps existing imports working."""

import sys

from openqlogbook.adapters import cirq_adapter as _moved

sys.modules[__name__] = _moved
