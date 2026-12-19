# HAVIHA — Hackathon Demo & Operator Guide

HAVIHA is an AI-powered scholarship protection and rescue workspace for students in Telangana, India.

> **Important Scope Notice:** HAVIHA performs deterministic rule checks, synthetic/uploaded document field extraction, application health scoring, and local status tracking. It does **not** connect to, scrape, submit to, or modify official government portals such as Telangana ePASS.

---

## 1. Environment Setup (No Secrets Committed)

1. **Frontend environment** (`.env.local` from `.env.example`):
   ```env
   NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
   ```
2. **Backend environment** (`backend/.env` from `backend/.env.example`):
   - Set `GEMINI_API_KEY` locally inside `backend/.env` (kept out of Git via `.gitignore`).
   - Default model setting in `backend/.env.example`: `GEMINI_MODEL="gemini-2.5-flash"` (or your configured Gemini model in `backend/.env`).
   - Never expose `GEMINI_API_KEY` in `NEXT_PUBLIC_*` variables or frontend code.

---

## 2. Startup Commands (Windows PowerShell)

### Terminal 1 — FastAPI Backend (`http://127.0.0.1:8000`)

```powershell
cd d:\haviha\backend
.\.venv\Scripts\python.exe -m app.seeds.scholarships
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Verify health:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

Expected: `{"status": "healthy", "service": "haviha-backend"}` (plus `"database": "connected"`).

### Terminal 2 — Next.js Frontend (`http://localhost:3000`)

```powershell
cd d:\haviha
npm run dev
```

Open `http://localhost:3000` in Chrome/Edge.

---

## 3. Synthetic Demo Student Profile

Use **strictly synthetic** student data during demos (never real Aadhaar numbers, bank account numbers, or personal certificates):

| Field | Synthetic Value |
|---|---|
| **Full Name** | `Ananya Kotha` |
| **State / District** | `Telangana` / `Hyderabad` |
| **Category** | `BC-B` |
| **Location Type** | `Urban` (or toggle to `Rural` to demonstrate threshold difference) |
| **Course / Year** | `B.Tech / Engineering`, `2nd year` |
| **Institution** | `JNTU Hyderabad (Synthetic Demo)` |
| **Annual Family Income** | `₹1,20,000` |

---

## 4. Five-Minute Live Demo Script

### Minute 1 — Overview (`/`)
- Confirm the active student profile loads (`Ananya Kotha`), Scholarship Readiness / Health Score renders cleanly, and Protection Summary tiles match backend records.
- Highlight the deterministic **Document & Application Health** chart (hover/tap bars such as Aadhaar or Fee Receipt to inspect exact status) and the **Contextual Assistant** prompt strip.

### Minute 2 — Smart Eligibility & Alternatives (`/eligibility`)
- Review the pre-filled profile (`Telangana`, `BC-B`, `Urban`, `B.Tech / Engineering`, `₹1,20,000`).
- Click **Save Profile** (persists to SQLite via `PATCH /api/students/{id}`) and **Evaluate Eligibility** (`POST /api/eligibility/evaluate`).
- **Expected output:** Deterministic classification separating **Eligible** (`Telangana ePASS Post-Matric Scholarship (BC)` — income ₹1,20,000 within the ₹2,00,000 urban BC threshold), **Needs Review** (where applicable), and **Not Eligible** schemes (e.g., SC/ST/Minority/Disabled Welfare/Overseas) with clear rule explanations and official Telangana ePASS source provenance.
- **Live counterfactual demo:** Temporarily set income to `₹2,60,000` and re-evaluate to show deterministic disqualification (`income_limit`) and non-fabricated alternative messaging. Reset back to `₹1,20,000`.

### Minute 3 — AI Document Verification & Health Report (`/documents`)
- Upload synthetic PDF/PNG/JPEG test documents (`SSC Memo`, `Income Certificate`, `Aadhaar` with intentional synthetic name `"Kotha Ananya"` vs `"Ananya Kotha"`).
- **Expected output:**
  - `POST /api/documents/upload` extracts structured fields via Gemini Vision (with Aadhaar masked to last 4 digits only) and runs deterministic cross-document checks in Python.
  - Aadhaar name discrepancy is flagged as `Mismatch` without fabricating verification.
  - Uploading an invalid file signature (e.g., disguised binary) fails cleanly with a user-visible HTTP `415` validation message.
  - **Application Health Score** (`0–100`), status (`Healthy` / `Needs Attention` / `Critical`), and actionable checklist update immediately and persist across page reloads.

### Minute 4 — Scholarship Rescue Assistant (`/rescue`)
- **English prompt:**
  > *"Why is my application stuck in institute verification for two weeks, and what should I check?"*
- Switch response language to **Telugu (`te`)** and ask:
  > *"నా ఆధార్ కార్డులో పేరు SSC మెమోతో సరిపోలడం లేదు. స్కాలర్‌షిప్ రిజెక్ట్ కాకుండా ఏమి చేయాలి?"*
- **Expected output:** Grounded guidance referencing the student's actual backend context (`Gemini Grounded`, or deterministic knowledge-base fallback if Gemini is offline/rate-limited) with explicit uncertainty disclaimers and non-fabricated next steps.
- Open **Generate Grievance Letter**, pick *Institute verification follow-up* or *Incorrect application details correction*, select **English** or **Telugu**, generate, and click **Copy Letter**.

### Minute 5 — Application Tracker (`/tracker`)
- Select the seeded demo application (e.g., `TS-DEMO-2026-01`).
- Inspect the 5-stage progress bar (`Submitted` → `Institute verification` → `Department verification` → `Approved` → `Disbursed`), elapsed time notice (clearly marked as internal HAVIHA tracking without fabricated SLA claims), and chronological event log.
- Advance status via valid lifecycle controls (e.g., `Institute verification` → `Department verification`) with an optional note and show how the invalid transitions are blocked by backend workflow rules (`422`) and the event timeline updates immediately.

---

## 5. Known Limitations & Honest Disclaimers

- **No Official Portal Integration:** Application stages in HAVIHA are internal tracking records; students must verify official disbursement status on `telanganaepass.cgg.gov.in`.
- **AI Extraction Boundaries:** Gemini Vision extracts visible fields from uploaded synthetic/sample documents; unreadable or ambiguous uploads remain `Needs review`, and deterministic Python rules make all eligibility/health scoring decisions.
- **No SLA / Approval Guarantees:** Official registration windows (such as Telangana ePASS Post-Matric `31-03-2027`) reflect portal intake only and do not guarantee sanction or disbursement timelines.

---

## 6. Troubleshooting

| Symptom | Fix |
|---|---|
| Frontend shows connection / fetch banner | Confirm FastAPI is running on `127.0.0.1:8000` (`GET /api/health`) and `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000`. |
| Rescue / Documents shows fallback notice | Check `GEMINI_API_KEY` and `GEMINI_MODEL` in `backend/.env`, then restart `uvicorn`. Deterministic eligibility & health scoring continue working even without Gemini. |
| Empty scholarship catalog | Run `.\.venv\Scripts\python.exe -m app.seeds.scholarships` inside `backend/`. |
| Need to reset synthetic student data | Delete uploaded docs via UI trash icon or update profile fields on `/eligibility`. Do not delete `haviha.db` unless re-seeding scholarships afterwards. |
