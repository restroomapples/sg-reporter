"""
ShotGrid Reporter - FastAPI Backend

This is a starter backend that uses mock data.
Replace the mock data functions with real ShotGrid API calls.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
import asyncio

# Real ShotGrid API (from mock_data). To revert to mock data, use:
# from mock_data import get_schema_mock as get_schema, get_entities_mock as get_entities, export_csv, export_excel
from mock_data import get_schema, get_entities, export_csv, export_excel

app = FastAPI(title="ShotGrid Reporter API")

# CORS configuration - adjust for production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],  # Vite default ports
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Request/Response Models
class ReportConfig(BaseModel):
    entityType: str
    filters: Optional[Dict[str, Any]] = {}


class ExportRequest(BaseModel):
    data: List[Dict[str, Any]]


# API Routes
@app.get("/")
async def root():
    """Health check endpoint"""
    return {"status": "ok", "message": "ShotGrid Reporter API"}


@app.get("/api/schema")
async def fetch_schema():
    """
    Get ShotGrid schema for all entity types.
    
    Replace this with:
    - Real ShotGrid API connection
    - shotgun_api3 schema fetching
    """
    try:
        schema = await get_schema()
        return schema
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/report")
async def execute_report(config: ReportConfig):
    """
    Execute a report query and return data.
    
    Replace this with:
    - Real ShotGrid API query
    - Proper filtering and field selection
    - Error handling for invalid entities/fields
    """
    try:
        # Simulate some processing time
        await asyncio.sleep(0.3)
        
        data = await get_entities(config.entityType, config.filters)
        return data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/export/csv")
async def export_to_csv(request: ExportRequest):
    """
    Export data to CSV format.
    
    Replace this with:
    - Actual CSV generation using pandas or csv module
    - File storage and download link generation
    """
    try:
        result = await export_csv(request.data)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/export/excel")
async def export_to_excel(request: ExportRequest):
    """
    Export data to Excel format.
    
    Replace this with:
    - Actual Excel generation using openpyxl or xlsxwriter
    - File storage and download link generation
    """
    try:
        result = await export_excel(request.data)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)
