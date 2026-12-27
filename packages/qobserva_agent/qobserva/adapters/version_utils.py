"""Moved to openqlogbook.adapters.version_utils; this name keeps existing imports working."""

import sys

from openqlogbook.adapters import version_utils as _moved

sys.modules[__name__] = _moved
