"""Moved to openqlogbook.adapters.dwave_adapter; this name keeps existing imports working."""

import sys

from openqlogbook.adapters import dwave_adapter as _moved

sys.modules[__name__] = _moved
