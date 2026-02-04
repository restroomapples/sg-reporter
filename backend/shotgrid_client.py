"""
ShotGrid API client using shotgun_api3.
Uses env: SHOTGUN_URL, SHOTGUN_SCRIPT_NAME, SHOTGUN_API_KEY (or SHOTGUN_SCRIPT_KEY).
"""

import os
from typing import Dict, List, Any, Optional

try:
    import shotgun_api3
except ImportError:
    shotgun_api3 = None

# Entity types we support (must match mock_data / frontend)
ENTITY_TYPES = ["Shot", "Asset", "Task", "Version"]

_sg = None


def _get_sg():
    """Lazy-init ShotGrid connection from env."""
    global _sg
    if _sg is not None:
        return _sg
    if shotgun_api3 is None:
        raise RuntimeError(
            "shotgun_api3 is not installed. pip install shotgun_api3"
        )
    url = os.getenv("SHOTGUN_URL")
    script_name = os.getenv("SHOTGUN_SCRIPT_NAME")
    api_key = os.getenv("SHOTGUN_API_KEY") or os.getenv("SHOTGUN_SCRIPT_KEY")
    if not url or not script_name or not api_key:
        raise RuntimeError(
            "ShotGrid credentials missing. Set SHOTGUN_URL, SHOTGUN_SCRIPT_NAME, SHOTGUN_API_KEY (or SHOTGUN_SCRIPT_KEY)."
        )
    _sg = shotgun_api3.Shotgun(url, script_name=script_name, api_key=api_key)
    return _sg


def _normalize_schema_field(field_name: str, raw: Dict[str, Any]) -> Dict[str, Any]:
    """Convert ShotGrid schema field entry to our app format."""
    # SG returns e.g. {"data_type": {"value": "text", "editable": False}, "name": {"value": "Code", "editable": True}}
    def v(d: Any) -> Any:
        if isinstance(d, dict) and "value" in d:
            return d["value"]
        return d

    data_type = v(raw.get("data_type", "text"))
    name = v(raw.get("name", field_name))
    out = {"data_type": data_type, "name": name}
    if "properties" in raw and raw["properties"]:
        props = raw["properties"]
        if isinstance(props, dict) and "value" in props:
            props = props["value"]
        if isinstance(props, dict):
            # valid_values for list/status_list
            if "valid_values" in props:
                vv = props["valid_values"]
                out["properties"] = {"valid_values": vv.get("value", vv) if isinstance(vv, dict) else vv}
            elif props:
                out["properties"] = {k: v.get("value", v) if isinstance(v, dict) else v for k, v in props.items()}
    return out


def get_schema_sync() -> Dict[str, Any]:
    """Fetch schema from ShotGrid and normalize to app format (sync)."""
    sg = _get_sg()
    schema = {}
    for entity_type in ENTITY_TYPES:
        raw_fields = sg.schema_field_read(entity_type)
        fields = {}
        for field_name, raw in raw_fields.items():
            try:
                fields[field_name] = _normalize_schema_field(field_name, raw)
            except Exception:
                fields[field_name] = {"data_type": "text", "name": field_name}
        schema[entity_type] = {"fields": fields}
    return schema


def _filters_to_sg(filters: Optional[Dict[str, Any]], entity_type: str) -> List[List[Any]]:
    """Convert simple filters dict to ShotGrid filter list."""
    if not filters:
        return []
    sg_filters = []
    if "project" in filters:
        # project can be name (string) or entity dict
        p = filters["project"]
        if isinstance(p, dict) and "id" in p:
            sg_filters.append(["project", "is", p])
        elif isinstance(p, str):
            sg_filters.append(["project.Project.name", "is", p])
    if "status" in filters:
        sg_filters.append(["sg_status_list", "is", filters["status"]])
    return sg_filters


def get_entities_sync(entity_type: str, filters: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
    """Fetch entities from ShotGrid (sync). Returns list of entity dicts."""
    if entity_type not in ENTITY_TYPES:
        raise ValueError(f"Unknown entity type: {entity_type}")
    sg = _get_sg()
    raw_fields = sg.schema_field_read(entity_type)
    fields = list(raw_fields.keys())
    sg_filters = _filters_to_sg(filters, entity_type)
    return sg.find(entity_type, sg_filters, fields)
