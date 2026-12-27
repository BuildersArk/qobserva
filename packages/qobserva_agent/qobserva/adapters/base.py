"""Moved to openqlogbook.adapters.base; this name keeps existing imports working."""

import sys

from openqlogbook.adapters import base as _moved

sys.modules[__name__] = _moved
