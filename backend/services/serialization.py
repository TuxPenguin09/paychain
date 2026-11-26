"""JSON serialization helpers for NumPy and other non-JSON scalars."""

from __future__ import annotations


def json_safe(value):
    """Convert NumPy scalars and nested containers to JSON-safe Python types."""
    if isinstance(value, dict):
        return {key: json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [json_safe(item) for item in value]
    if isinstance(value, bool) or value is None or isinstance(value, str):
        return value
    if isinstance(value, int):
        return int(value)
    if isinstance(value, float):
        return float(value)
    # NumPy bool_/int64/float64 expose item(); plain objects fall through.
    item = getattr(value, "item", None)
    if callable(item):
        return json_safe(item())
    return value
