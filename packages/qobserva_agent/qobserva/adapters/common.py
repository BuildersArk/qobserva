"""Moved to openqlogbook.adapters.common; this name keeps existing imports working."""

import sys

from openqlogbook.adapters import common as _moved

sys.modules[__name__] = _moved
