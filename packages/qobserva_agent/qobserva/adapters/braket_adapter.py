"""Moved to openqlogbook.adapters.braket_adapter; this name keeps existing imports working."""

import sys

from openqlogbook.adapters import braket_adapter as _moved

sys.modules[__name__] = _moved
