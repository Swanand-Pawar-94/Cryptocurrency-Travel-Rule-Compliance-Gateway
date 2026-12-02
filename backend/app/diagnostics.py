"""Secret-safe structured operational diagnostics."""

import json
import logging
from typing import Any


_logger = logging.getLogger("northstar.operational")


def emit_diagnostic(event: str, **fields: Any) -> None:
    """Emit one JSON log line; callers must pass only approved metadata."""
    _logger.info(json.dumps({"event": event, **fields}, sort_keys=True, separators=(",", ":")))
