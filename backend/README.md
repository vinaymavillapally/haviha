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
- `POST /api/eligibility/evaluate` — Deterministically evaluate a student profile against all verified database scholarships and recommend eligible/review alternatives

## Smart Eligibility Engine (`POST /api/eligibility/evaluate`)

Evaluates a student profile against verified database scholarships (`scholarships` + `scholarship_eligibility_criteria`) using deterministic Python rules (no LLM).

### Decision Meanings

- `eligible`: Every mandatory known criterion passes, zero required student inputs are missing, and the scheme has no unconfirmed criteria or registration windows.
- `not_eligible`: At least one confirmed mandatory criterion fails (e.g., category mismatch, income exceeding ceiling, unsupported/excluded course or quota, closed/expired deadline).
- `needs_review`: No mandatory rule has failed, but either required student details are missing (e.g., income, Rural/Urban location, foreign university offer) or the scheme carries `partially_verified` / `requires_confirmation` rules. Unknown criteria are never treated as a pass.

### Request Example

```json
{
  "student_profile": {
    "state": "Telangana",
    "category": "BC-B",
    "annual_family_income": 140000,
    "location_type": "Rural",
    "course": "B.Tech CSE",
    "education_level": "Undergraduate Engineering",
    "current_year": 2,
    "admission_type": "Convener"
  },
  "selected_scholarship_id": 1
}
```

### Response Example

```json
{
  "evaluation_date": "2026-12-19",
  "selected_scholarship": {
    "scholarship_id": 1,
    "scholarship_name": "Telangana ePASS Post-Matric Scholarship (SC)",
    "provider": "Scheduled Castes Development Department, Government of Telangana",
    "overall_status": "not_eligible",
    "matched_criteria": [
      "Registration window is open through 2027-03-31 (portal intake availability does not guarantee eligibility or approval).",
      "Domicile state matches (Telangana)."
    ],
    "failed_criteria": [
      "Category mismatch: scheme criteria cover [SC], not 'BC-B'."
    ],
    "missing_information": [],
    "unverified_criteria": [],
    "explanation": "You are not eligible for Telangana ePASS Post-Matric Scholarship (SC) because: Category mismatch: scheme criteria cover [SC], not 'BC-B'.",
    "official_url": "https://telanganaepass.cgg.gov.in/epassonlinelinks.do",
    "source_url": "https://telanganaepass.cgg.gov.in/WhoareEligible.do",
    "source_title": "Telangana ePASS Official Portal — Post-Matric Registration Links (2026-27), WhoareEligible.do & CoursesOffered.do",
    "verification_status": "verified",
    "verified_at": "2026-12-19",
    "academic_year": "2026-27",
    "application_deadline": "2027-03-31",
    "application_status": "open"
  },
  "eligible_alternatives": [
    {
      "scholarship_id": 3,
      "scholarship_name": "Telangana ePASS Post-Matric Scholarship (BC)",
      "overall_status": "eligible",
      "explanation": "You meet all verified eligibility criteria on record for Telangana ePASS Post-Matric Scholarship (BC). Registration is open until 2027-03-31. Final approval depends on portal document verification, biometric/Aadhaar checks, and 75% quarterly attendance."
    }
  ],
  "review_alternatives": [],
  "not_eligible_schemes": [],
  "all_evaluations": []
}
```

### Known Limitations

- Attendance (`>= 75%` quarterly), college/institution AISHE recognition, MeeSeva biometric/Aadhaar seeding, and physical document authenticity are not verified here (final authority remains the official Telangana ePASS portal).
- Schemes marked `partially_verified` (such as Disabled Welfare where medical disability percentage norms are external, Pre-Matric without printed deadlines, and Overseas scholarships without inline G.O. cutoff scores) return `needs_review` rather than `eligible`.
- Course matching relies on deterministic keyword mapping against ePASS Groups I–IV (`CoursesOffered.do`); uncommon course titles outside mapped patterns fall back to `unsupported` (`not_eligible`) rather than silently passing.
