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

## Scholarship Data Sources & Verification Policy

Verified scholarship catalog records are anchored to live official Telangana government pages:

- **Post-Matric Registration Window (2026–27):** `https://telanganaepass.cgg.gov.in/epassonlinelinks.do` (Fresh & Renewal deadline `31-03-2027`)
- **Eligibility & Income Ceilings:** `https://telanganaepass.cgg.gov.in/WhoareEligible.do` (SC `<= ₹2,50,000`, ST `<= ₹2,00,000`, BC/EBC/Minority Rural `<= ₹1,50,000` & Urban `<= ₹2,00,000`, Disabled Welfare `<= ₹1,00,000`)
- **Eligible Course Groups:** `https://telanganaepass.cgg.gov.in/CoursesOffered.do` & `https://telanganaepass.cgg.gov.in/SchoalrshipsOffered.do` (Group-I B.Tech / Engineering through Group-IV Intermediate/ITI/Vocational)
- **Pre-Matric Services:** `https://telanganaepass.cgg.gov.in/PrematricLinks.do`
- **Overseas Scholarship Guidelines:** `https://telanganaepass.cgg.gov.in/OverseasLinks.do` (Ambedkar Overseas Vidya Nidhi SC/ST, Chief Minister's Overseas Scholarship for Minorities, Mahatma Jyothiba Phule Overseas Vidya Nidhi BC/EBC)
- **Departmental Orders & Manuals:** `https://telanganaepass.cgg.gov.in/downloads/SCDD-RTIManual.pdf`, `2016BCW_MS23.PDF`, `2017BCW_MS22.pdf`, and Government Orders (`G.O.Ms.No. 60 SW Dept.`, `G.O.Ms.No. 54`, `G.O.Ms.No. 36`, `G.O.Ms.No. 24`, `G.O.Ms.No. 23`).

Verification rules enforced in the database:
- Registration availability (`application_status="open"`) reflects active portal intake only and is explicitly distinguished from a guarantee of eligibility or scholarship approval.
- Unverified registration opening/closing dates remain `null`. Overseas schemes maintain their own windows and never inherit Post-Matric `2026-27` / `31-03-2027` dates.
- Category-specific and Rural vs. Urban income thresholds (e.g., BC/EBC/Minority ₹1,50,000 Rural vs. ₹2,00,000 Urban) are stored in the related `scholarship_eligibility_criteria` table rather than flattening to an inaccurate single value.
- `verification_status` is set to `"partially_verified"` whenever important sub-rules (such as Disabled Welfare medical disability percentages, Pre-Matric departmental G.O. ceilings, or Overseas G.O. cutoff scores/open dates) are not printed inline on the verified portal pages.

## Seeding & Updating Verified Scholarships

Run the repeatable, diff-safe seed script against the configured database:

```powershell
cd backend
.\.venv\Scripts\python.exe -m app.seeds.scholarships
```

- Safe to re-run multiple times: compares existing fields and only writes rows whose source values actually changed (`updated_schemes=0`, `updated_criteria=0` and unchanged `updated_at` timestamps on clean re-runs), preserving all student, document, and application records.
- To update verified records: edit `VERIFIED_TELANGANA_SCHOLARSHIPS` in `app/seeds/scholarships.py`, update `verified_at`, `source_url`, `source_title`, and `verification_status`, and re-run `python -m app.seeds.scholarships`.

## Running the Server

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Interactive OpenAPI documentation is available at `http://127.0.0.1:8000/docs`.

## Running Tests

Tests run against an isolated temporary SQLite database in the OS temp directory (`tests/conftest.py`) and never read or modify `backend/haviha.db`:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

## Implemented API Endpoints

- `GET /api/health` — Service and SQLite database connectivity status (`200` healthy / `503` unhealthy)
- `POST /api/students` — Create a student profile
- `GET /api/students/{student_id}` — Fetch a student profile by ID
- `PATCH /api/students/{student_id}` — Partially update a student profile
- `GET /api/scholarships` — List scholarships with criteria & provenance (`limit`, `offset`, `state`, `category`, `course`, `academic_year`, `application_status`, `is_active`, `search`)
- `GET /api/scholarships/{scholarship_id}` — Fetch scholarship details, eligibility criteria variants, and source provenance
- `POST /api/applications` — Create a tracked application and initial `ApplicationEvent`
- `GET /api/applications` — List tracked applications (`limit`, `offset`, `student_id`, `scholarship_id`, `status`)
- `GET /api/applications/{application_id}` — Fetch application details with ordered status `events`
- `PATCH /api/applications/{application_id}/status` — Transition application status and record an `ApplicationEvent` in the same transaction
