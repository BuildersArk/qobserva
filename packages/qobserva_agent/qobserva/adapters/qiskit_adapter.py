"""Moved to openqlogbook.adapters.qiskit_adapter; this name keeps existing imports working."""

import sys

from openqlogbook.adapters import qiskit_adapter as _moved

sys.modules[__name__] = _moved
