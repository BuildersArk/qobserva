"""Moved to openqlogbook.adapters.pennylane_adapter; this name keeps existing imports working."""

import sys

from openqlogbook.adapters import pennylane_adapter as _moved

sys.modules[__name__] = _moved
