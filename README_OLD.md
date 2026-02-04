# ShotGrid Reporter

A modern web application for interactive data exploration from ShotGrid with dynamic grouping and column selection.

## Features

- ✅ **Dynamic schema** - No hardcoded fields, fetches from ShotGrid
- ✅ **Interactive table** - Choose columns and grouping on the fly  
- ✅ **Smart caching** - TanStack Query for data management
- ✅ **FastAPI backend** - Python backend ready for ShotGrid integration
- ✅ **Export ready** - CSV/Excel endpoints ready to implement

## Tech Stack

### Frontend
- React + Radix UI + TanStack Query & Table
- Tailwind CSS + Vite

### Backend  
- FastAPI + Uvicorn
- Pydantic for validation
- Ready for `shotgun_api3`

## Quick Start

### 1. Start Backend

```bash
cd backend
pip install -r requirements.txt
python main.py
```

Backend runs on **http://localhost:8000**

### 2. Start Frontend

```bash
npm install
npm run dev
```

Frontend runs on **http://localhost:3000**

## Usage

1. **Select Data** → Choose entity type
2. **Load Data** → Fetches all records
3. **Explore Data** → Use "Columns" and "Group By" buttons
4. Sort by clicking headers
5. Expand/collapse grouped rows
6. **Export** when ready

## Connect to Real ShotGrid

See `backend/README.md` for detailed instructions.

Quick version:

1. Install: `pip install shotgun_api3`
2. Create `backend/shotgrid_client.py` with your credentials
3. Replace imports in `backend/main.py`

## Project Structure

```
shotgrid-reporter/
├── backend/          # FastAPI server
│   ├── main.py      # API endpoints
│   ├── mock_data.py # Replace with real ShotGrid
│   └── README.md    # Backend docs
├── src/             # React app
│   ├── components/  # UI components
│   ├── lib/api.js   # API client
│   └── App.jsx      # Main app
└── README.md
```

## API Endpoints

- `GET /api/schema` - Entity schemas
- `POST /api/report` - Query data
- `POST /api/export/csv` - Export CSV
- `POST /api/export/excel` - Export Excel

## Configuration

**.env.local** (frontend):
```bash
VITE_API_URL=http://localhost:8000
```

## Mock Data

Backend includes 100 Shots, 50 Assets, 200 Tasks, 150 Versions with realistic structure.

## License

MIT
