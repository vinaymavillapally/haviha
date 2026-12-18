# HAVIHA Backend

FastAPI, SQLAlchemy 2.0, Pydantic v2, and SQLite backend for the HAVIHA scholarship assistance platform.

## Setup (Windows PowerShell)

From the repository root (`d:\haviha`):

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

If the `python` alias points to a Microsoft Store stub, run Python 3.13 directly when creating `.venv`:

```powershell
& "$env:LOCALAPPDATA\Programs\Python\Python313\python.exe" -m venv .venv
```

## Environment Variables

Configured in `backend/.env` (see `.env.example`):

- `APP_NAME`: Service display title (`HAVIHA Backend`)
- `SERVICE_NAME`: Service identifier returned by `/api/health` (`haviha-backend`)
- `ENVIRONMENT`: Runtime environment (`development`)
- `DATABASE_URL`: SQLAlchemy database URL (`sqlite:///./haviha.db`)
- `CORS_ORIGINS`: Comma-separated allowed frontend origins (`http://localhost:3000,http://127.0.0.1:3000`)

## Running the Server

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Interactive OpenAPI documentation is available at `http://127.0.0.1:8000/docs`.

## Running Tests

Tests use an isolated temporary SQLite database in the OS temp directory and never touch `backend/haviha.db`:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

## Implemented API Endpoints

- `GET /api/health` — Service and SQLite database connectivity status (`200` healthy / `503` unhealthy)
- `POST /api/students` — Create a student profile
- `GET /api/students/{student_id}` — Fetch a student profile by ID
- `PATCH /api/students/{student_id}` — Partially update a student profile
- `GET /api/scholarships` — List scholarships (`limit`, `offset`, `state`, `category`, `course`, `is_active`, `search`)
- `GET /api/scholarships/{scholarship_id}` — Fetch a scholarship by ID
- `POST /api/applications` — Create a tracked application and initial `ApplicationEvent`
- `GET /api/applications` — List tracked applications (`limit`, `offset`, `student_id`, `scholarship_id`, `status`)
- `GET /api/applications/{application_id}` — Fetch application details with ordered status `events`
- `PATCH /api/applications/{application_id}/status` — Transition application status and record an `ApplicationEvent` in the same transaction
