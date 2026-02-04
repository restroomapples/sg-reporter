"""
ShotGrid data layer: real shotgun_api3 calls with mock fallbacks.
- get_schema / get_entities use real ShotGrid when credentials are set.
- Mock functions (get_schema_mock, get_entities_mock, generate_mock_*) are kept for revert.
"""

import asyncio
import random
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from typing import Dict, List, Any, Optional

# Thread pool for running sync shotgun_api3 calls from async endpoints
_executor = ThreadPoolExecutor(max_workers=4)


# Mock schema - mirrors ShotGrid entity structure
MOCK_SCHEMA = {
    "Shot": {
        "fields": {
            "code": {"data_type": "text", "name": "Shot Code"},
            "sg_status_list": {
                "data_type": "status_list",
                "name": "Status",
                "properties": {"valid_values": ["wtg", "ip", "rev", "fin", "omt"]}
            },
            "sg_sequence": {"data_type": "entity", "name": "Sequence"},
            "sg_cut_in": {"data_type": "number", "name": "Cut In"},
            "sg_cut_out": {"data_type": "number", "name": "Cut Out"},
            "sg_cut_duration": {"data_type": "number", "name": "Cut Duration"},
            "description": {"data_type": "text", "name": "Description"},
            "created_at": {"data_type": "date_time", "name": "Date Created"},
            "updated_at": {"data_type": "date_time", "name": "Date Updated"},
            "project": {"data_type": "entity", "name": "Project"},
            "sg_priority": {"data_type": "number", "name": "Priority"}
        }
    },
    "Asset": {
        "fields": {
            "code": {"data_type": "text", "name": "Asset Name"},
            "sg_status_list": {
                "data_type": "status_list",
                "name": "Status",
                "properties": {"valid_values": ["wtg", "ip", "rev", "fin", "omt"]}
            },
            "sg_asset_type": {
                "data_type": "list",
                "name": "Asset Type",
                "properties": {"valid_values": ["Character", "Prop", "Environment", "Vehicle"]}
            },
            "description": {"data_type": "text", "name": "Description"},
            "created_at": {"data_type": "date_time", "name": "Date Created"},
            "updated_at": {"data_type": "date_time", "name": "Date Updated"},
            "project": {"data_type": "entity", "name": "Project"},
            "sg_priority": {"data_type": "number", "name": "Priority"}
        }
    },
    "Task": {
        "fields": {
            "content": {"data_type": "text", "name": "Task Name"},
            "sg_status_list": {
                "data_type": "status_list",
                "name": "Status",
                "properties": {"valid_values": ["wtg", "rdy", "ip", "rev", "fin", "omt"]}
            },
            "entity": {"data_type": "entity", "name": "Link"},
            "task_assignees": {"data_type": "multi_entity", "name": "Assigned To"},
            "est_in_mins": {"data_type": "number", "name": "Estimate (mins)"},
            "time_logs_sum": {"data_type": "number", "name": "Time Logged (mins)"},
            "start_date": {"data_type": "date", "name": "Start Date"},
            "due_date": {"data_type": "date", "name": "Due Date"},
            "created_at": {"data_type": "date_time", "name": "Date Created"},
            "project": {"data_type": "entity", "name": "Project"}
        }
    },
    "Version": {
        "fields": {
            "code": {"data_type": "text", "name": "Version Name"},
            "sg_status_list": {
                "data_type": "status_list",
                "name": "Status",
                "properties": {"valid_values": ["rev", "appr", "omt"]}
            },
            "entity": {"data_type": "entity", "name": "Link"},
            "user": {"data_type": "entity", "name": "Artist"},
            "frame_count": {"data_type": "number", "name": "Frame Count"},
            "frame_range": {"data_type": "text", "name": "Frame Range"},
            "created_at": {"data_type": "date_time", "name": "Date Created"},
            "description": {"data_type": "text", "name": "Description"},
            "project": {"data_type": "entity", "name": "Project"}
        }
    }
}


def generate_mock_shots(count: int = 100) -> List[Dict[str, Any]]:
    """Generate mock shot data"""
    statuses = ["wtg", "ip", "rev", "fin", "omt"]
    sequences = ["SEQ_010", "SEQ_020", "SEQ_030", "SEQ_040"]
    shots = []
    
    for i in range(1, count + 1):
        seq_index = (i - 1) // 25
        shot_num = ((i - 1) % 25) + 1
        cut_duration = random.randint(24, 224)
        
        shots.append({
            "id": i,
            "type": "Shot",
            "code": f"{sequences[seq_index]}_SH{shot_num:03d}",
            "sg_status_list": random.choice(statuses),
            "sg_sequence": {"type": "Sequence", "id": seq_index + 1, "name": sequences[seq_index]},
            "sg_cut_in": 1001,
            "sg_cut_out": 1001 + cut_duration,
            "sg_cut_duration": cut_duration,
            "description": f"Shot {i} description",
            "created_at": (datetime.now() - timedelta(days=random.randint(1, 365))).isoformat(),
            "updated_at": (datetime.now() - timedelta(days=random.randint(1, 30))).isoformat(),
            "project": {"type": "Project", "id": 1, "name": "Project Alpha"},
            "sg_priority": random.randint(1, 5)
        })
    
    return shots


def generate_mock_assets(count: int = 50) -> List[Dict[str, Any]]:
    """Generate mock asset data"""
    statuses = ["wtg", "ip", "rev", "fin", "omt"]
    asset_types = ["Character", "Prop", "Environment", "Vehicle"]
    projects = ["Project Alpha", "Project Beta"]
    assets = []
    
    for i in range(1, count + 1):
        assets.append({
            "id": i,
            "type": "Asset",
            "code": f"ASSET_{i:03d}",
            "sg_status_list": random.choice(statuses),
            "sg_asset_type": random.choice(asset_types),
            "description": f"Asset {i} description",
            "created_at": (datetime.now() - timedelta(days=random.randint(1, 365))).isoformat(),
            "updated_at": (datetime.now() - timedelta(days=random.randint(1, 30))).isoformat(),
            "project": {"type": "Project", "id": random.randint(1, 2), "name": random.choice(projects)},
            "sg_priority": random.randint(1, 5)
        })
    
    return assets


def generate_mock_tasks(count: int = 200) -> List[Dict[str, Any]]:
    """Generate mock task data"""
    task_types = ["Animation", "Lighting", "FX", "Comp", "Modeling", "Rigging"]
    statuses = ["wtg", "rdy", "ip", "rev", "fin", "omt"]
    tasks = []
    
    for i in range(1, count + 1):
        estimate = random.randint(60, 480)
        logged = random.randint(0, int(estimate * 1.2))
        
        tasks.append({
            "id": i,
            "type": "Task",
            "content": random.choice(task_types),
            "sg_status_list": random.choice(statuses),
            "entity": {"type": random.choice(["Shot", "Asset"]), "id": random.randint(1, 50)},
            "task_assignees": [{"type": "HumanUser", "id": random.randint(1, 10), "name": f"Artist {random.randint(1, 10)}"}],
            "est_in_mins": estimate,
            "time_logs_sum": logged,
            "start_date": (datetime.now() - timedelta(days=random.randint(1, 90))).date().isoformat(),
            "due_date": (datetime.now() + timedelta(days=random.randint(1, 90))).date().isoformat(),
            "created_at": (datetime.now() - timedelta(days=random.randint(1, 365))).isoformat(),
            "project": {"type": "Project", "id": 1, "name": "Project Alpha"}
        })
    
    return tasks


def generate_mock_versions(count: int = 150) -> List[Dict[str, Any]]:
    """Generate mock version data"""
    statuses = ["rev", "appr", "omt"]
    versions = []
    
    for i in range(1, count + 1):
        frame_count = random.randint(24, 224)
        
        versions.append({
            "id": i,
            "type": "Version",
            "code": f"v{i:03d}",
            "sg_status_list": random.choice(statuses),
            "entity": {"type": random.choice(["Shot", "Asset"]), "id": random.randint(1, 50)},
            "user": {"type": "HumanUser", "id": random.randint(1, 10), "name": f"Artist {random.randint(1, 10)}"},
            "frame_count": frame_count,
            "frame_range": f"1001-{1001 + frame_count}",
            "created_at": (datetime.now() - timedelta(days=random.randint(1, 365))).isoformat(),
            "description": f"Version {i} notes",
            "project": {"type": "Project", "id": 1, "name": "Project Alpha"}
        })
    
    return versions


# Cache for mock data (used by get_schema_mock / get_entities_mock)
MOCK_DATA = {
    "Shot": generate_mock_shots(),
    "Asset": generate_mock_assets(),
    "Task": generate_mock_tasks(),
    "Version": generate_mock_versions()
}


# ---------- Real ShotGrid API (default) ----------

async def get_schema() -> Dict[str, Any]:
    """Return schema from ShotGrid (real API)."""
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(_executor, _get_schema_sync)


def _get_schema_sync() -> Dict[str, Any]:
    from shotgrid_client import get_schema_sync
    return get_schema_sync()


async def get_entities(entity_type: str, filters: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
    """Return entities from ShotGrid (real API)."""
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(_executor, _get_entities_sync, entity_type, filters or {})


def _get_entities_sync(entity_type: str, filters: Dict[str, Any]) -> List[Dict[str, Any]]:
    from shotgrid_client import get_entities_sync
    return get_entities_sync(entity_type, filters if filters else None)


# ---------- Mock implementations (for revert: use these in main.py) ----------

async def get_schema_mock() -> Dict[str, Any]:
    """Return mock schema (use instead of get_schema to revert to mock)."""
    return MOCK_SCHEMA


async def get_entities_mock(entity_type: str, filters: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
    """Return mock entity data with optional filtering (use instead of get_entities to revert)."""
    if entity_type not in MOCK_DATA:
        raise ValueError(f"Unknown entity type: {entity_type}")
    data = MOCK_DATA[entity_type].copy()
    if filters:
        if "project" in filters:
            data = [item for item in data if item.get("project", {}).get("name") == filters["project"]]
        if "status" in filters:
            data = [item for item in data if item.get("sg_status_list") == filters["status"]]
    return data


async def export_csv(data: List[Dict[str, Any]]) -> Dict[str, str]:
    """Mock CSV export - returns a placeholder"""
    return {
        "url": "/downloads/report.csv",
        "filename": f"report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    }


async def export_excel(data: List[Dict[str, Any]]) -> Dict[str, str]:
    """Mock Excel export - returns a placeholder"""
    return {
        "url": "/downloads/report.xlsx",
        "filename": f"report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    }
