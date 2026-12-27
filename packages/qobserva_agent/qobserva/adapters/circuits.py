"""Moved to openqlogbook.adapters.circuits; this name keeps existing imports working."""

import sys

from openqlogbook.adapters import circuits as _moved

sys.modules[__name__] = _moved
