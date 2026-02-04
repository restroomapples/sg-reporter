# ShotGrid Reporter

A modern web application for interactive data exploration from ShotGrid with dynamic grouping and column selection.

## Features

- ✅ **Dynamic schema** - No hardcoded fields, fetches from ShotGrid
- ✅ **Interactive table** - Choose columns and grouping on the fly  
- ✅ **Smart caching** - TanStack Query for data management
- ✅ **FastAPI backend** - Python backend ready for ShotGrid integration
- ✅ **Docker ready** - One command to run everything

## 🚀 Quick Start with Docker (Recommended)

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop) installed and running

### Run the App

```bash
# Simply run the startup script
./start.sh
```

That's it! The app will be available at:
- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:8000
- **API Docs:** http://localhost:8000/docs

### Stop the App

```bash
docker-compose down
```

### View Logs

```bash
docker-compose logs -f
```

## Manual Setup (Without Docker)

### Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python main.py
```

### Frontend

```bash
npm install
npm run dev
```

## Usage

1. **Select Data** → Choose entity type (Shot, Asset, Task, Version)
2. **Load Data** → Fetches all records
3. **Explore Data** → Use "Columns" and "Group By" buttons
4. Click column headers to sort
5. Click grouped rows to expand/collapse
6. **Export** when ready

## Connect to Real ShotGrid

See `backend/README.md` for detailed instructions.

Quick version:
1. Install: `pip install shotgun_api3` (in Docker or venv)
2. Create `backend/shotgrid_client.py` with your credentials
3. Replace imports in `backend/main.py`

## Project Structure

```
shotgrid-reporter/
├── docker-compose.yml   # Docker orchestration
├── start.sh            # Easy startup script
├── backend/            # FastAPI server
│   ├── Dockerfile      # Backend container
│   ├── main.py        # API endpoints
│   └── mock_data.py   # Mock data (replace with real)
├── src/               # React frontend
│   ├── components/    # UI components
│   └── lib/api.js     # API client
└── Dockerfile         # Frontend container
```

## API Endpoints

- `GET /api/schema` - Entity schemas
- `POST /api/report` - Query data
- `POST /api/export/csv` - Export CSV
- `POST /api/export/excel` - Export Excel

## Tech Stack

**Frontend:** React + Radix UI + TanStack Query & Table + Tailwind CSS + Vite  
**Backend:** FastAPI + Uvicorn + Pydantic

## Mock Data

Backend includes 100 Shots, 50 Assets, 200 Tasks, 150 Versions with realistic ShotGrid structure.

## Troubleshooting

**Port already in use?**
```bash
# Change ports in docker-compose.yml
ports:
  - "3001:3000"  # Frontend
  - "8001:8000"  # Backend
```

**Containers not starting?**
```bash
docker-compose logs
```

**Need to rebuild?**
```bash
docker-compose down
docker-compose up --build
```

## License

MIT
