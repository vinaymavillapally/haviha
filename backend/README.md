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
- `GEMINI_API_KEY`: Backend-only Google Gemini API key (leave empty in `.env.example`; never commit real keys or expose to the frontend)
- `GEMINI_MODEL`: Gemini Vision model identifier (`gemini-2.5-flash`)
- `GEMINI_TIMEOUT_SECONDS`: Timeout in seconds for Gemini Vision requests (`30.0`)
- `UPLOAD_STORAGE_DIR`: Private local directory for uploaded scholarship documents (`storage/documents`)
- `MAX_UPLOAD_SIZE_BYTES`: Maximum accepted upload size in bytes (`5242880`, i.e., 5 MB)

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

Tests run against an isolated temporary SQLite database and temporary upload directory in the OS temp directory (`tests/conftest.py`), using mocked Gemini responses (`tests/test_documents.py`) so they never make live Gemini calls or read/modify `backend/haviha.db`:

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
- `GET /api/applications` — List tracked applications with `scholarship` summary, `latest_update`, and `progress` (`limit`, `offset`, `student_id`, `scholarship_id`, `status`)
- `GET /api/applications/{application_id}` — Fetch application details, scholarship summary, tracker `progress`, and ordered status `events` (optional `?student_id=` ownership check)
- `PATCH /api/applications/{application_id}/status` — Validate allowed lifecycle transitions, update application status, and record an `ApplicationEvent` in one transaction (optional `?student_id=` ownership check)
- `POST /api/eligibility/evaluate` — Deterministically evaluate a student profile against all verified database scholarships and recommend eligible/review alternatives
- `POST /api/documents/upload` — Upload a scholarship document (`multipart/form-data`), extract fields via Gemini Vision, and run deterministic consistency checks
- `GET /api/documents/{document_id}` — Fetch stored document metadata, extracted fields, and validation findings (never exposes private storage paths)
- `GET /api/students/{student_id}/documents` — List all documents belonging to a student
- `POST /api/documents/{document_id}/verify` — Re-run Gemini Vision extraction and deterministic validation on a previously stored document
- `DELETE /api/documents/{document_id}` — Safely delete a document's private file and database record
- `GET /api/students/{student_id}/health` — Dynamically compute deterministic Application Health Score (0–100), completeness summary, requirement assessment, and correction checklist (optional `?scholarship_id=` filter)
- `POST /api/rescue/ask` — Grounded Rescue Assistant answering rejection, delay, and correction questions in `English` or `Telugu` (with deterministic fallback if Gemini is unconfigured/unavailable)
- `POST /api/rescue/generate-letter` — Generate grounded follow-up or grievance letters in `English` or `Telugu` from stored student, application, and health context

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

## Document Upload & Gemini Vision Verification

Supports six Telangana scholarship document types:

1. `Aadhaar`
2. `Income certificate`
3. `Caste certificate`
4. `SSC memo`
5. `Bank passbook`
6. `Fee receipt`

### Architecture & Security Controls

- **Validated private uploads:** Accepts `JPEG`, `PNG`, and `PDF` files up to `5 MB`. Validates file extensions, MIME types, and actual magic-byte file signatures (`storage_service.py`), sanitizes original filenames, generates unique UUID server filenames, rejects path traversal, never overwrites existing uploads, and never mounts `UPLOAD_STORAGE_DIR` as a public route.
- **Separation of extraction and validation:** Gemini Vision (`google-genai` SDK) extracts structured JSON fields with `{ value, confidence, readable }` metadata. Deterministic Python rules (`document_validation_service.py`) validate cross-document/profile student name consistency, declared vs. certificate income, caste/category alignment, bank holder consistency, IFSC format (`^[A-Z]{4}0[A-Z0-9]{6}$`), and missing/unreadable fields.
- **Failure resilience:** If `GEMINI_API_KEY` is missing or the Gemini API times out, rate-limits, or returns invalid JSON, the uploaded file and metadata are still saved with status `Needs review` and `analysis_error` populated so `POST /api/documents/{document_id}/verify` can retry later without re-uploading.
- **Privacy protections:** Never logs document bytes or personal details; Aadhaar extraction retains only the last four digits (`last_four_digits`); Bank Passbook extraction masks account numbers to `XXXX-nnnn`; API responses omit private filesystem paths (`storage_ref`).

### Upload Example (`PowerShell`)

```powershell
curl.exe -X POST "http://127.0.0.1:8000/api/documents/upload" `
  -F "student_id=1" `
  -F "document_type=Bank passbook" `
  -F "file=@.\sample-passbook.png;type=image/png"
```

### Document Verification Limitations

- Gemini Vision and Python validation inspect visible text and cross-document consistency only. They do **not** verify government issuance, cryptographic signatures, MeeSeva authenticity, or legal validity.
- Low AI confidence triggers `needs_review` rather than automatically marking a document as `mismatch`.
- Certificate age checks flag potentially older certificates for manual portal review unless an authoritative Telangana expiry rule is explicitly configured.

## Application Health Report (`GET /api/students/{student_id}/health`)

Dynamically computes scholarship application readiness from stored student profiles, tracked applications, verified scholarship metadata, and latest uploaded documents per core document type (`Aadhaar`, `Income certificate`, `Caste certificate`, `SSC memo`, `Bank passbook`, `Fee receipt`). No LLM is used for scoring.

Optional query parameter: `?scholarship_id=<id>` scopes requirement metadata to a specific scholarship scheme (`404` if not found).

### Response Structure

- `student_id`, `student_name`, `scholarship_id`, `scholarship_name`, `application_id`, `application_ids`
- `document_summary`: `uploaded_documents`, `missing_documents`, `pending_documents`, `verified_documents`, `review_required_documents`, `mismatch_documents`, `not_applicable_documents`, `total_uploaded_records`, and per-slot `documents` details
- `requirement_assessment`: `evaluation_scope` (`scheme_scoped` or `general_core_baseline`), `mandatory_requirements_known`, `documented_mandatory_documents`, `not_applicable_documents`, `unknown_requirement_documents`, and `limitations`
- `health_score` (`0`–`100`), `health_status` (`Healthy`, `Needs Attention`, `Critical`), `score_explanation`, and `score_breakdown`
- `issues`: sorted list (`critical` → `high` → `medium` → `low`) of deterministic findings
- `correction_checklist`: actionable next steps (`issue`, `severity`, `affected_document`, `recommended_action`, `is_blocking`) derived strictly from recorded evidence
- `last_evaluated_at`: UTC evaluation timestamp

### Deterministic Scoring Methodology

1. **Applicable Core Slots (`N`):** Evaluates the 6 core HAVIHA document types (`N = 5` if `Caste certificate` is `not_applicable` for an `EBC`/`General`/`OC` student and not uploaded; otherwise `N = 6`). Re-uploading a document type supersedes older records for that slot.
2. **Slot Weights (`base_completeness_score`, 0–100):**
   - `Verified`: `1.00` (`100%` of slot weight)
   - `Needs review` (e.g., low AI confidence or certificate age review): `0.70`
   - `Pending` (uploaded, awaiting analysis): `0.55`
   - `Missing information` / `Needs action`: `0.30`
   - `Mismatch`: `0.10`
   - `Missing`: `0.00`
3. **Confirmed Mismatch Penalty:** Deducts `15` points per uploaded document currently in `Mismatch` status, then clamps the final integer score to `[0, 100]`.

### Health Status Meanings

- **`Healthy`**: `health_score >= 80`, zero mismatches, zero pending/review/missing-information documents, and all applicable core slots uploaded.
- **`Critical`**: `health_score < 50` OR `2+` confirmed document mismatches.
- **`Needs Attention`**: All intermediate states (for example, `score >= 50` with missing core documents, pending verification, open review flags, or a single mismatch).

### Health Report Limitations

- Where the scholarship database does not contain an authoritative full per-scheme document checklist (such as `Bank passbook` / `Fee receipt` portal mandates, `Disabled Welfare` disability percentage documents, or `Overseas` admission documents), `mandatory_requirements_known` is returned as `false`, unconfirmed slots are marked `unknown`, and missing unconfirmed documents emit non-blocking (`is_blocking: false`) advisories rather than fabricated mandatory rules.
- Confirmed blocking issues apply only to recorded field mismatches, unreadable/missing required extracted fields, pending verifications, or explicitly documented scheme requirements.

## Scholarship Rescue Assistant (`POST /api/rescue/ask` & `POST /api/rescue/generate-letter`)

Provides grounded, bilingual (`English` and `Telugu`) explanations of scholarship delays, rejections, and grievance drafting using student profiles, tracked application timelines, Phase 6/7 document health findings, Phase 5 eligibility checks, and a curated rejection/delay knowledge base. Reuses shared `GEMINI_API_KEY`, `GEMINI_MODEL`, and `GEMINI_TIMEOUT_SECONDS` configuration and masks Aadhaar/bank account digits before sending prompts or returning output.

### Supported Knowledge Base Scenarios

1. `income_certificate_mismatch` — Income certificate discrepancy or ceiling exceedance (`WhoareEligible.do`)
2. `caste_category_mismatch` — Caste/community mismatch (`WhoareEligible.do`)
3. `invalid_bank_details` — Invalid IFSC format or unreadable/mismatched passbook details
4. `name_mismatch` — Student name differences across Aadhaar, SSC Memo, or certificates (`WhoareEligible.do`)
5. `missing_documents` — Missing or illegible supporting uploads
6. `institution_verification_pending` — Pending college/institute forwarding (`epassonlinelinks.do`)
7. `department_verification_pending` — Pending Telangana Welfare Department scrutiny (`epassonlinelinks.do`)
8. `attendance_related_rejection` — Minimum 75% quarterly attendance requirement (`WhoareEligible.do`)
9. `eligibility_related_rejection` — Failed income, course, quota, or mode rules (`WhoareEligible.do` / `CoursesOffered.do`)
10. `application_rejected` — Application marked `Rejected`; distinguishes verified causes (`reason_verified=true`) from unrecorded causes requiring portal confirmation (`reason_verified=false`)

### Supported Letter Types (`POST /api/rescue/generate-letter`)

- `institute_verification_follow_up`
- `department_verification_follow_up`
- `missing_document_clarification`
- `incorrect_application_details_correction`
- `rejection_clarification_request`

### Request & Response Examples

`POST /api/rescue/ask` request:

```json
{
  "student_id": 1,
  "application_id": 1,
  "question": "Why is my scholarship delayed or rejected?",
  "preferred_language": "English"
}
```

`POST /api/rescue/ask` response (truncated summary fields):

```json
{
  "student_id": 1,
  "application_id": 1,
  "application_reference": "TS-BC-2026-001",
  "application_status": "Rejected",
  "scholarship_name": "Telangana ePASS Post-Matric Scholarship (BC)",
  "preferred_language": "English",
  "detected_scenarios": ["invalid_bank_details", "application_rejected"],
  "reason_verified": true,
  "explanation": "Your application TS-BC-2026-001 shows an invalid Bank IFSC format (INVALID123).",
  "likely_reason": "Invalid 11-character IFSC code on uploaded Bank Passbook.",
  "recommended_next_steps": [
    "Verify your 11-character IFSC code on the passbook.",
    "Upload a clearer passbook page and re-verify."
  ],
  "supporting_evidence": [
    "Application 'TS-BC-2026-001' for 'Telangana ePASS Post-Matric Scholarship (BC)' has status 'Rejected'.",
    "Document Health [high]: Invalid IFSC format 'INVALID123'; expected 11 characters (4 letters, '0', 6 alphanumeric)."
  ],
  "possible_explanations": [],
  "uncertainty_disclaimer": "Confirm final resubmission rules on the official Telangana ePASS portal.",
  "source_references": ["https://telanganaepass.cgg.gov.in/epassonlinelinks.do"],
  "ai_used": true,
  "generation_mode": "gemini_grounded",
  "fallback_reason": null
}
```

`POST /api/rescue/generate-letter` request:

```json
{
  "student_id": 1,
  "application_id": 1,
  "letter_type": "rejection_clarification_request",
  "preferred_language": "Telugu",
  "additional_context": "Updated passbook copy is ready for verification."
}
```

### Rescue Assistant Limitations

- **Graceful fallback:** If `GEMINI_API_KEY` is missing or Gemini returns malformed JSON / times out / rate-limits, endpoints return deterministic grounded English or Telugu responses (`ai_used=false`, `generation_mode="deterministic_fallback"`, `fallback_reason` populated).
- **No fabricated contact details or guarantees:** Officer names, phone numbers, email IDs, office street addresses, internal department SLAs, and approval guarantees are never fabricated (`placeholders_notice` indicates generic recipient addressing).
- **Evidence-only rejection claims:** The assistant never labels an application as rejected unless its tracked `status` is `Rejected`, and marks unrecorded officer rejection grounds as `reason_verified=false` under `possible_explanations`.

## Application Tracker (`/api/applications`)

Tracks internal HAVIHA application lifecycle stages alongside scholarship metadata and honest elapsed-time reporting.

### Tracker Progress & Allowed Stage Transitions

- **Pipeline stages:** `Submitted` → `Institute verification` → `Department verification` → `Approved` → `Disbursed` (with terminal branch `Rejected`).
- **Validated transitions (`PATCH /api/applications/{application_id}/status`):**
  - `Submitted` → `Institute verification`, `Department verification`, `Approved`, or `Rejected`
  - `Institute verification` → `Department verification`, `Approved`, or `Rejected`
  - `Department verification` → `Approved` or `Rejected`
  - `Approved` → `Disbursed` or `Rejected`
  - `Disbursed` and `Rejected` are terminal (`400 Bad Request` on further changes; no duplicate or backward transitions; failed updates roll back without creating `ApplicationEvent` rows).
- **Progress & delay indicators:** Returns `current_stage`, `completed_stages`, `remaining_stages`, `last_updated_at`, `elapsed_days_since_submission`, and `elapsed_days_in_current_stage`. Because official Telangana ePASS stage turnaround SLAs are not published in HAVIHA, `is_sla_available` is `false` and `is_delayed` remains `null` rather than labelling an application arbitrarily overdue.
- **Ownership & privacy:** Passing `?student_id=` on `GET /api/applications/{application_id}` or `PATCH /api/applications/{application_id}/status` enforces student ownership (`404` on mismatch). Tracker responses include scholarship summaries only and never expose Aadhaar numbers, bank accounts, or other students' PII. Status changes reflect HAVIHA's internal tracker only and do not sync directly with the Telangana ePASS portal.
