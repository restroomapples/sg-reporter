import os
from pathlib import Path
from typing import Optional
import shotgun_api3
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://wolf0747.spimageworks.com:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

def load_env_file():
    candidates = [
        Path(__file__).resolve().parent / ".env",
        Path(__file__).resolve().parent.parent / ".env",
    ]
    for env_path in candidates:
        if not env_path.exists():
            continue
        for line in env_path.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith("#") or "=" not in stripped:
                continue
            k, v = stripped.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            os.environ.setdefault(k, v)
        break


load_env_file()

SG_SITE   = os.getenv("SG_SITE", "")
SG_SCRIPT = os.getenv("SG_SCRIPT", "")
SG_KEY    = os.getenv("SG_KEY", "")


def get_sg():
    return shotgun_api3.Shotgun(SG_SITE, script_name=SG_SCRIPT, api_key=SG_KEY)


SG_TYPE_MAP = {
    "text":         "text",
    "number":       "number",
    "float":        "number",
    "currency":     "number",
    "percent":      "number",
    "date":         "date",
    "date_time":    "date",
    "entity":       "entity",
    "multi_entity": "multi_entity",
    "status_list":  "status",
    "list":         "text",
    "checkbox":     "boolean",
}

DEFAULT_STATUS_MAP = {
    "fin": {"label": "Final", "color": "#22A665", "bg": "#E8F8F0"},
    "rev": {"label": "Pending Review", "color": "#D4830A", "bg": "#FEF3E2"},
    "ip": {"label": "In Progress", "color": "#2B7FE0", "bg": "#E8F2FD"},
    "wtg": {"label": "Waiting", "color": "#7A8394", "bg": "#F2F3F5"},
    "hld": {"label": "On Hold", "color": "#9B59B6", "bg": "#F5EEF8"},
    "omt": {"label": "Omitted", "color": "#B04040", "bg": "#FDEEEE"},
}


def parse_hex_color(value):
    if not value:
        return None
    s = str(value).strip()
    if s.startswith("#"):
        if len(s) == 4:
            return "#" + "".join(ch * 2 for ch in s[1:])
        if len(s) == 7:
            return s.upper()
    if "," in s:
        parts = [p.strip() for p in s.split(",")]
        if len(parts) >= 3:
            try:
                r, g, b = [max(0, min(255, int(float(x)))) for x in parts[:3]]
                return f"#{r:02X}{g:02X}{b:02X}"
            except ValueError:
                return None
    return None


def lighten_color(hex_color, amount=0.88):
    if not hex_color:
        return None
    c = parse_hex_color(hex_color)
    if not c:
        return None
    r = int(c[1:3], 16)
    g = int(c[3:5], 16)
    b = int(c[5:7], 16)
    lr = int(r + (255 - r) * amount)
    lg = int(g + (255 - g) * amount)
    lb = int(b + (255 - b) * amount)
    return f"#{lr:02X}{lg:02X}{lb:02X}"


def cast_filter_value(data_type: str, value):
    if value is None:
        return None
    if isinstance(value, str):
        v = value.strip()
    else:
        v = value

    if data_type in {"number", "duration", "serial"}:
        try:
            return int(float(v))
        except (ValueError, TypeError):
            return value
    if data_type in {"float", "currency", "percent"}:
        try:
            return float(v)
        except (ValueError, TypeError):
            return value
    if data_type == "checkbox":
        if isinstance(v, bool):
            return v
        if isinstance(v, str):
            low = v.lower()
            if low in {"true", "1", "yes", "y"}:
                return True
            if low in {"false", "0", "no", "n"}:
                return False
        return value
    return value


# ── Schema ────────────────────────────────────────────────────────────────────

@app.get("/api/schema/{entity_type}")
def get_schema(entity_type: str):
    sg = get_sg()
    try:
        raw = sg.schema_field_read(entity_type)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))

    fields = []
    for field_id, meta in raw.items():
        if field_id.startswith("_") or field_id == "type":
            continue
        data_type   = meta.get("data_type", {}).get("value", "text")
        valid_types = meta.get("properties", {}).get("valid_types", {}).get("value") or []
        fields.append({
            "id":          field_id,
            "label":       meta.get("name", {}).get("value", field_id),
            "type":        SG_TYPE_MAP.get(data_type, "text"),
            "entity":      valid_types[0] if valid_types else None,
            "validTypes":  valid_types,
            "traversable": len(valid_types) > 0,
        })
    return fields


# ── Projects ──────────────────────────────────────────────────────────────────

@app.get("/api/projects")
def get_projects():
    sg = get_sg()
    try:
        projects = sg.find(
            "Project",
            [["sg_status", "is", "Active"]],
            ["name"],
            order=[{"field_name": "name", "direction": "asc"}],
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))

    return [{"id": p["id"], "name": p["name"]} for p in projects]


# ── Statuses ─────────────────────────────────────────────────────────────────

@app.get("/api/statuses")
def get_statuses():
    sg = get_sg()
    display_values = {}
    valid_values = []
    status_from_entity = {}

    # Pull status codes/labels from Task.sg_status_list schema.
    try:
        task_status_meta = sg.schema_field_read("Task", "sg_status_list").get("sg_status_list", {})
        props = task_status_meta.get("properties", {})
        display_values = props.get("display_values", {}).get("value") or {}
        valid_values = props.get("valid_values", {}).get("value") or []
    except Exception:
        pass

    # Pull status colors from Status entity when available.
    try:
        status_schema = sg.schema_field_read("Status")
        available = set(status_schema.keys())
        if "code" in available:
            fields = [f for f in ("code", "name", "color", "bg_color") if f in available]
            rows = sg.find("Status", [], fields)
            for row in rows:
                code = row.get("code")
                if not code:
                    continue
                color = parse_hex_color(row.get("color"))
                bg = parse_hex_color(row.get("bg_color")) or lighten_color(color)
                status_from_entity[code] = {
                    "label": row.get("name") or display_values.get(code) or code,
                    "color": color,
                    "bg": bg,
                }
    except Exception:
        pass

    codes = valid_values or sorted(set(display_values.keys()) | set(status_from_entity.keys()) | set(DEFAULT_STATUS_MAP.keys()))
    out = {}
    for code in codes:
        fallback = DEFAULT_STATUS_MAP.get(code, {"label": display_values.get(code, code), "color": "#7A8394", "bg": "#F2F3F5"})
        from_entity = status_from_entity.get(code, {})
        out[code] = {
            "label": from_entity.get("label") or display_values.get(code) or fallback["label"],
            "color": from_entity.get("color") or fallback["color"],
            "bg": from_entity.get("bg") or fallback["bg"],
        }
    return out


# ── Entity search ─────────────────────────────────────────────────────────────

class SearchRequest(BaseModel):
    entity_type: str
    project_id:  int
    fields:      list[str] = []
    filters:     list[dict] = []
    limit:       int = 0


DEFAULT_FIELDS = [
    "code", "sg_status_list", "project", "sg_sequence",
    "assigned_users", "sg_cut_duration", "sg_cut_in", "sg_cut_out",
]


def split_fields_for_multi_entity_paths(fields, schema_by_field):
    base_fields = []
    specs = []
    seen_base = set()

    for field in fields:
        parts = field.split(".")
        if len(parts) >= 3:
            link_field = parts[0]
            linked_entity = parts[1]
            subfield = ".".join(parts[2:])
            meta = schema_by_field.get(link_field, {})
            data_type = meta.get("data_type", {}).get("value")
            valid_types = meta.get("properties", {}).get("valid_types", {}).get("value") or []
            if data_type == "multi_entity" and linked_entity in valid_types:
                specs.append({
                    "full_path": field,
                    "link_field": link_field,
                    "linked_entity": linked_entity,
                    "subfield": subfield,
                })
                if link_field not in seen_base:
                    base_fields.append(link_field)
                    seen_base.add(link_field)
                continue
        if field not in seen_base:
            base_fields.append(field)
            seen_base.add(field)

    return base_fields, specs


def hydrate_multi_entity_path_fields(sg, records, specs):
    for spec in specs:
        link_field = spec["link_field"]
        linked_entity = spec["linked_entity"]
        subfield = spec["subfield"]
        full_path = spec["full_path"]

        ids = set()
        for record in records:
            linked = record.get(link_field) or []
            if not isinstance(linked, list):
                continue
            for item in linked:
                if isinstance(item, dict) and item.get("type") == linked_entity and item.get("id"):
                    ids.add(item["id"])

        if not ids:
            for record in records:
                record[full_path] = []
            continue

        try:
            children = sg.find(linked_entity, [["id", "in", list(ids)]], [subfield])
        except Exception:
            children = []

        value_by_id = {c["id"]: c.get(subfield) for c in children}

        for record in records:
            vals = []
            linked = record.get(link_field) or []
            if isinstance(linked, list):
                for item in linked:
                    if not isinstance(item, dict) or item.get("type") != linked_entity:
                        continue
                    linked_id = item.get("id")
                    if linked_id in value_by_id and value_by_id[linked_id] is not None:
                        vals.append(value_by_id[linked_id])
            record[full_path] = vals


@app.post("/api/entity/search")
def search_entity(req: SearchRequest):
    sg = get_sg()
    fields = req.fields or DEFAULT_FIELDS
    sg_filters = [["project", "is", {"type": "Project", "id": req.project_id}]]

    schema_by_field = {}
    try:
        schema_by_field = sg.schema_field_read(req.entity_type)
    except Exception:
        schema_by_field = {}

    op_map = {
        "is": "is",
        "is not": "is_not",
        "type is": "type_is",
        "type is not": "type_is_not",
        "contains": "contains",
        "greater than": "greater_than",
        "less than": "less_than",
    }

    for cond in req.filters or []:
        field = cond.get("field")
        op = cond.get("op")
        value: Optional[str] = cond.get("value")
        if not field or not op:
            continue

        if op == "is empty":
            sg_filters.append([field, "is", None])
            continue
        if op == "is not empty":
            sg_filters.append([field, "is_not", None])
            continue
        if op == "is true":
            sg_filters.append([field, "is", True])
            continue
        if op == "is false":
            sg_filters.append([field, "is", False])
            continue

        mapped_op = op_map.get(op)
        if not mapped_op:
            continue

        meta = schema_by_field.get(field, {})
        data_type = meta.get("data_type", {}).get("value")

        # Allow status conditions to be supplied by label (UI) or by code.
        if data_type == "status_list" and value:
            display_values = meta.get("properties", {}).get("display_values", {}).get("value") or {}
            label_to_code = {str(label): code for code, label in display_values.items()}
            value = label_to_code.get(value, value)

        # Entity and multi-entity support entity type filtering (e.g. link type is Shot).
        if data_type in ("multi_entity", "entity") and value and op in ("type is", "type is not"):
            sg_filters.append([field, "type_is" if op == "type is" else "type_is_not", value])
            continue

        value = cast_filter_value(data_type, value)

        sg_filters.append([field, mapped_op, value])

    query_fields, multi_entity_path_specs = split_fields_for_multi_entity_paths(fields, schema_by_field)

    try:
        records = sg.find(
            req.entity_type,
            sg_filters,
            query_fields,
            order=[{"field_name": "code", "direction": "asc"}],
            limit=req.limit,
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))

    if multi_entity_path_specs:
        hydrate_multi_entity_path_fields(sg, records, multi_entity_path_specs)

    rows = []
    for record in records:
        row = {"id": record["id"]}
        for key, val in record.items():
            if key in ("id", "type"):
                continue
            if val is None:
                row[key] = None
            elif isinstance(val, dict) and "id" in val:
                row[key] = val.get("name") or val["id"]
                row[f"{key}.id"] = val["id"]
                if "type" in val:
                    row[f"{key}.type"] = val["type"]
            elif isinstance(val, list):
                list_names = []
                for i, item in enumerate(val):
                    if isinstance(item, dict):
                        name = item.get("name", "")
                        row[f"{key}.{i}.name"] = name
                        row[f"{key}.{i}.id"]   = item.get("id")
                        if "type" in item:
                            row[f"{key}.{i}.type"] = item.get("type")
                        if name:
                            list_names.append(str(name))
                    elif item is not None:
                        row[f"{key}.{i}"] = item
                        list_names.append(str(item))
                if list_names:
                    row[key] = ", ".join(list_names)
            else:
                row[key] = val
        rows.append(row)
    return rows
