"""Moved to openqlogbook.adapters.pyquil_adapter; this name keeps existing imports working."""

import sys

from openqlogbook.adapters import pyquil_adapter as _moved

sys.modules[__name__] = _moved
