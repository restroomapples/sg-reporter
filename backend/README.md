# ShotGrid Reporter - FastAPI Backend

## Quick Start

### 1. Install Dependencies

```bash
cd backend
pip install -r requirements.txt
```

Or use a virtual environment (recommended):

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Run the Server

```bash
python main.py
```

Or using uvicorn directly:

```bash
uvicorn main:app --reload --port 8000
```

The API will be available at: **http://localhost:8000**

### 3. Test the API

Open your browser to:
- API Docs: http://localhost:8000/docs
- Health Check: http://localhost:8000

## API Endpoints

### GET /api/schema
Returns ShotGrid schema for all entity types.

**Response:**
```json
{
  "Shot": {
    "fields": {
      "code": {"data_type": "text", "name": "Shot Code"},
      ...
    }
  },
  ...
}
```

### POST /api/report
Execute a report query.

**Request:**
```json
{
  "entityType": "Shot",
  "filters": {}
}
```

**Response:**
```json
[
  {
    "id": 1,
    "code": "SEQ_010_SH001",
    "sg_status_list": "ip",
    ...
  },
  ...
]
```

### POST /api/export/csv
Export data to CSV.

### POST /api/export/excel
Export data to Excel.

## Connecting to Real ShotGrid

### 1. Install ShotGrid API

```bash
pip install shotgun_api3
```

### 2. Create ShotGrid Connection

Create a new file `shotgrid_client.py`:

```python
import shotgun_api3

# Replace with your ShotGrid credentials
sg = shotgun_api3.Shotgun(
    "https://your-studio.shotgunstudio.com",
    script_name="your_script_name",
    api_key="your_api_key"
)

def get_schema():
    """Fetch real schema from ShotGrid"""
    schema = {}
    entity_types = ['Shot', 'Asset', 'Task', 'Version']
    
    for entity_type in entity_types:
        schema[entity_type] = sg.schema_field_read(entity_type)
    
    return schema


def get_entities(entity_type, filters=None):
    """Fetch entities from ShotGrid"""
    fields = sg.schema_field_read(entity_type).keys()
    
    sg_filters = []
    if filters:
        # Convert filters to ShotGrid format
        # e.g., {"status": "ip"} -> [["sg_status_list", "is", "ip"]]
        pass
    
    return sg.find(entity_type, sg_filters, list(fields))
```

### 3. Replace Mock Data

In `main.py`, replace:
```python
from mock_data import get_schema, get_entities
```

With:
```python
from shotgrid_client import get_schema, get_entities
```

## Environment Variables

Create a `.env` file:

```bash
SHOTGUN_URL=https://your-studio.shotgunstudio.com
SHOTGUN_SCRIPT_NAME=your_script_name
SHOTGUN_API_KEY=your_api_key
```

Load in your app:
```python
from dotenv import load_dotenv
import os

load_dotenv()

SHOTGUN_URL = os.getenv("SHOTGUN_URL")
SHOTGUN_SCRIPT_NAME = os.getenv("SHOTGUN_SCRIPT_NAME")
SHOTGUN_API_KEY = os.getenv("SHOTGUN_API_KEY")
```

## Project Structure

```
backend/
├── main.py              # FastAPI application
├── mock_data.py         # Mock ShotGrid data (replace with real)
├── requirements.txt     # Python dependencies
└── README.md           # This file
```

## Development

- API documentation: http://localhost:8000/docs
- Alternative docs: http://localhost:8000/redoc
- The server auto-reloads when you make changes (if using `--reload`)

## Production Deployment

For production, consider:
- Using environment variables for secrets
- Adding authentication/authorization
- Rate limiting
- Proper error handling
- Logging
- HTTPS

Example with Gunicorn:
```bash
gunicorn main:app -w 4 -k uvicorn.workers.UvicornWorker
```

## Troubleshooting

**CORS errors?**
- Check the `allow_origins` in `main.py`
- Add your frontend URL to the allowed origins

**Connection refused?**
- Make sure the backend is running on port 8000
- Check firewall settings

**Import errors?**
- Activate your virtual environment
- Run `pip install -r requirements.txt`
