"""Pytest suite for Phase 8 Scholarship Rescue Assistant and Letter Generator."""

from types import SimpleNamespace

from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.enums import ApplicationStatus
from app.seeds.scholarships import seed_verified_scholarships

_VALID_PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde"
)
_VALID_JPEG = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"


def _create_student(
    client: TestClient,
    *,
    full_name: str = "Ananya Kotha",
    category: str = "BC-B",
    income: int = 140000,
) -> dict:
    resp = client.post(
        "/api/students",
        json={
            "full_name": full_name,
            "state": "Telangana",
            "district": "Hyderabad",
            "category": category,
            "annual_family_income": income,
            "course": "B.Tech CSE",
            "current_year": 2,
            "institution_name": "JNTUH College of Engineering",
        },
    )
    assert resp.status_code == 201
    return resp.json()


def _create_application(
    client: TestClient,
    *,
    student_id: int,
    scholarship_id: int,
    ref: str,
    status_value: str,
    description: str | None = None,
) -> dict:
    payload: dict = {
        "student_id": student_id,
        "scholarship_id": scholarship_id,
        "application_reference": ref,
        "status": status_value,
    }
    if description is not None:
        payload["description"] = description
    resp = client.post("/api/applications", json=payload)
    assert resp.status_code == 201
    return resp.json()


def _install_mock_rescue_gemini(
    monkeypatch: pytest.MonkeyPatch,
    *,
    response_text: str | None = None,
    exception: Exception | None = None,
) -> dict:
    monkeypatch.setenv("GEMINI_API_KEY", "test-synthetic-gemini-key")
    get_settings.cache_clear()

    captured: dict = {"calls": 0, "prompts": []}

    def _fake_generate_content(**kwargs):
        captured["calls"] += 1
        captured["prompts"].append(kwargs.get("contents", ""))
        if exception is not None:
            raise exception
        return SimpleNamespace(text=response_text)

    class _FakeClient:
        def __init__(self, **_kwargs):
            self.models = SimpleNamespace(generate_content=_fake_generate_content)

    monkeypatch.setattr("app.services.rescue_gemini_service.genai.Client", _FakeClient)
    return captured


def _install_mock_vision_gemini(
    monkeypatch: pytest.MonkeyPatch,
    response_text: str,
) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "test-synthetic-gemini-key")
    get_settings.cache_clear()

    class _FakeVisionClient:
        def __init__(self, **_kwargs):
            self.models = SimpleNamespace(
                generate_content=lambda **_k: SimpleNamespace(text=response_text)
            )

    monkeypatch.setattr("app.services.gemini_vision_service.genai.Client", _FakeVisionClient)


def test_english_and_telugu_explanations_with_mocked_gemini(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seed_verified_scholarships(db_session)
    scholarships = client.get("/api/scholarships?limit=20").json()["items"]
    bc_scheme = next(
        s for s in scholarships if s["name"] == "Telangana ePASS Post-Matric Scholarship (BC)"
    )

    student = _create_student(client, full_name="Ananya Kotha", category="BC-B", income=140000)
    app_data = _create_application(
        client,
        student_id=student["id"],
        scholarship_id=bc_scheme["id"],
        ref="TS-BC-2026-001",
        status_value=ApplicationStatus.REJECTED.value,
        description="Rejected due to bank IFSC mismatch during verification.",
    )

    # Upload Bank passbook with invalid IFSC so deterministic health + KB confirm bank issue
    _install_mock_vision_gemini(
        monkeypatch,
        '{"document_readable": true, "account_holder_name": {"value": "Ananya Kotha", "confidence": 0.95, "readable": true}, "bank_name": {"value": "SBI", "confidence": 0.95, "readable": true}, "ifsc": {"value": "INVALID123", "confidence": 0.95, "readable": true}, "masked_account_number": {"value": "XXXX-4321", "confidence": 0.92, "readable": true}}',
    )
    up = client.post(
        "/api/documents/upload",
        data={"student_id": str(student["id"]), "document_type": "Bank passbook"},
        files={"file": ("bank.jpg", _VALID_JPEG, "image/jpeg")},
    )
    assert up.status_code == 201

    # English Ask
    captured_en = _install_mock_rescue_gemini(
        monkeypatch,
        response_text='{"explanation": "Your application TS-BC-2026-001 shows an invalid Bank IFSC format (INVALID123).", "likely_reason": "Invalid 11-character IFSC code on uploaded Bank Passbook.", "recommended_steps": ["Verify your 11-character IFSC code on the passbook.", "Upload a clearer passbook page and re-verify."], "uncertainty_note": "Confirm final resubmission rules on the official Telangana ePASS portal."}',
    )
    en_resp = client.post(
        "/api/rescue/ask",
        json={
            "student_id": student["id"],
            "application_id": app_data["id"],
            "question": "Why was my scholarship rejected?",
            "preferred_language": "English",
        },
    )
    assert en_resp.status_code == 200
    en_body = en_resp.json()
    assert en_body["preferred_language"] == "English"
    assert en_body["ai_used"] is True
    assert en_body["generation_mode"] == "gemini_grounded"
    assert en_body["reason_verified"] is True
    assert "invalid_bank_details" in en_body["detected_scenarios"]
    assert any("INVALID123" in ev for ev in en_body["supporting_evidence"])
    assert captured_en["calls"] == 1

    # Telugu Ask
    captured_te = _install_mock_rescue_gemini(
        monkeypatch,
        response_text='{"explanation": "మీ బ్యాంక్ పాస్‌బుక్‌లో ఉన్న IFSC కోడ్ ఫార్మాట్ తప్పుగా ఉంది.", "likely_reason": "తప్పు IFSC కోడ్ (INVALID123).", "recommended_steps": ["మీ బ్యాంక్ పాస్‌బుక్ మొదటి పేజీలో 11 అక్షరాల IFSC కోడ్‌ను తనిఖీ చేయండి."], "uncertainty_note": "తుది స్థితి కోసం అధికారిక ePASS పోర్టల్‌ను తనిఖీ చేయండి."}',
    )
    te_resp = client.post(
        "/api/rescue/ask",
        json={
            "student_id": student["id"],
            "application_id": app_data["id"],
            "question": "నా దరఖాస్తు ఎందుకు తిరస్కరించబడింది?",
            "preferred_language": "Telugu",
        },
    )
    assert te_resp.status_code == 200
    te_body = te_resp.json()
    assert te_body["preferred_language"] == "Telugu"
    assert te_body["ai_used"] is True
    assert "IFSC" in te_body["explanation"]
    assert "Telugu" in str(captured_te["prompts"][0])


def test_missing_student_and_missing_or_foreign_application(
    client: TestClient,
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)
    scholarships = client.get("/api/scholarships?limit=20").json()["items"]
    bc_scheme = next(
        s for s in scholarships if s["name"] == "Telangana ePASS Post-Matric Scholarship (BC)"
    )

    s1 = _create_student(client, full_name="Student One")
    s2 = _create_student(client, full_name="Student Two")
    app_s2 = _create_application(
        client,
        student_id=s2["id"],
        scholarship_id=bc_scheme["id"],
        ref="TS-FOREIGN-01",
        status_value=ApplicationStatus.SUBMITTED.value,
    )

    # Missing student -> 404 on ask & generate-letter
    assert (
        client.post(
            "/api/rescue/ask",
            json={"student_id": 99999, "question": "Why is my status pending?"},
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/api/rescue/generate-letter",
            json={
                "student_id": 99999,
                "letter_type": "institute_verification_follow_up",
            },
        ).status_code
        == 404
    )

    # Non-existent application -> 404
    assert (
        client.post(
            "/api/rescue/ask",
            json={
                "student_id": s1["id"],
                "application_id": 99999,
                "question": "Check application",
            },
        ).status_code
        == 404
    )

    # Foreign application belonging to s2 requested for s1 -> 404
    assert (
        client.post(
            "/api/rescue/ask",
            json={
                "student_id": s1["id"],
                "application_id": app_s2["id"],
                "question": "Check application",
            },
        ).status_code
        == 404
    )


def test_delay_and_unverified_rejection_scenarios(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seed_verified_scholarships(db_session)
    scholarships = client.get("/api/scholarships?limit=20").json()["items"]
    bc_scheme = next(
        s for s in scholarships if s["name"] == "Telangana ePASS Post-Matric Scholarship (BC)"
    )

    # 1. Delay: Institute verification pending, student asks "Why rejected?"
    student_delay = _create_student(client, category="BC-B", income=140000)
    app_delay = _create_application(
        client,
        student_id=student_delay["id"],
        scholarship_id=bc_scheme["id"],
        ref="TS-DELAY-01",
        status_value=ApplicationStatus.INSTITUTE_VERIFICATION.value,
        description="Forwarded to college nodal officer.",
    )

    delay_resp = client.post(
        "/api/rescue/ask",
        json={
            "student_id": student_delay["id"],
            "application_id": app_delay["id"],
            "question": "Why is my scholarship rejected or delayed at college?",
            "preferred_language": "English",
        },
    )
    assert delay_resp.status_code == 200
    delay_body = delay_resp.json()
    assert delay_body["application_status"] == "Institute verification"
    assert "institution_verification_pending" in delay_body["detected_scenarios"]
    assert "application_rejected" not in delay_body["detected_scenarios"]
    assert any(
        "currently has status 'rejected'" in ev.lower()
        for ev in delay_body["supporting_evidence"]
    )

    # 2. Unverified rejection reason: Generic Rejected event with clean verified docs and no eligibility failure
    student_unverified = _create_student(client, category="BC-B", income=140000)
    app_rej = _create_application(
        client,
        student_id=student_unverified["id"],
        scholarship_id=bc_scheme["id"],
        ref="TS-REJ-UNKNOWN-01",
        status_value=ApplicationStatus.REJECTED.value,
        description="Application recorded with initial status 'Rejected'.",
    )
    _install_mock_vision_gemini(
        monkeypatch,
        '{"document_readable": true, "student_or_parent_name": {"value": "Ananya Kotha", "confidence": 0.96, "readable": true}, "annual_income": {"value": 140000, "confidence": 0.95, "readable": true}, "issuing_authority": {"value": "Tahsildar", "confidence": 0.93, "readable": true}, "issue_date": {"value": "2026-10-10", "confidence": 0.95, "readable": true}}',
    )
    assert (
        client.post(
            "/api/documents/upload",
            data={"student_id": str(student_unverified["id"]), "document_type": "Income certificate"},
            files={"file": ("income.png", _VALID_PNG, "image/png")},
        ).status_code
        == 201
    )
    _install_mock_vision_gemini(
        monkeypatch,
        '{"document_readable": true, "name": {"value": "Ananya Kotha", "confidence": 0.96, "readable": true}, "category": {"value": "BC-B", "confidence": 0.95, "readable": true}, "issuing_authority": {"value": "Tahsildar", "confidence": 0.93, "readable": true}}',
    )
    assert (
        client.post(
            "/api/documents/upload",
            data={"student_id": str(student_unverified["id"]), "document_type": "Caste certificate"},
            files={"file": ("caste.jpg", _VALID_JPEG, "image/jpeg")},
        ).status_code
        == 201
    )
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()

    unverified_resp = client.post(
        "/api/rescue/ask",
        json={
            "student_id": student_unverified["id"],
            "application_id": app_rej["id"],
            "question": "Why was my application rejected?",
            "preferred_language": "English",
        },
    )
    assert unverified_resp.status_code == 200
    rej_body = unverified_resp.json()
    assert rej_body["reason_verified"] is False
    assert "application_rejected" in rej_body["detected_scenarios"]
    assert len(rej_body["possible_explanations"]) >= 2
    assert "official" in rej_body["uncertainty_disclaimer"].lower()


def test_rejection_scenarios_income_attendance_and_eligibility(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seed_verified_scholarships(db_session)
    scholarships = client.get("/api/scholarships?limit=20").json()["items"]
    st_scheme = next(
        s for s in scholarships if s["name"] == "Telangana ePASS Post-Matric Scholarship (ST)"
    )

    # Student declares 2,50,000 income against ST limit 2,00,000 + attendance event + income mismatch
    student = _create_student(client, full_name="Ravi Naik", category="ST", income=250000)
    app_data = _create_application(
        client,
        student_id=student["id"],
        scholarship_id=st_scheme["id"],
        ref="TS-ST-ATT-01",
        status_value=ApplicationStatus.REJECTED.value,
        description="Rejected due to quarterly attendance below 75% reported by institute.",
    )
    _install_mock_vision_gemini(
        monkeypatch,
        '{"document_readable": true, "student_or_parent_name": {"value": "Ravi Naik", "confidence": 0.95, "readable": true}, "annual_income": {"value": 180000, "confidence": 0.95, "readable": true}, "issuing_authority": {"value": "Tahsildar", "confidence": 0.92, "readable": true}, "issue_date": {"value": "2026-10-10", "confidence": 0.94, "readable": true}}',
    )
    assert (
        client.post(
            "/api/documents/upload",
            data={"student_id": str(student["id"]), "document_type": "Income certificate"},
            files={"file": ("income.png", _VALID_PNG, "image/png")},
        ).status_code
        == 201
    )

    # Reset API key empty to verify grounded deterministic scenario detection too
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    resp = client.post(
        "/api/rescue/ask",
        json={
            "student_id": student["id"],
            "application_id": app_data["id"],
            "question": "What went wrong with my scholarship?",
            "preferred_language": "English",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["reason_verified"] is True
    assert "attendance_related_rejection" in body["detected_scenarios"]
    assert "income_certificate_mismatch" in body["detected_scenarios"]
    assert "eligibility_related_rejection" in body["detected_scenarios"]
    assert any("WhoareEligible.do" in src for src in body["source_references"])


def test_letter_generation_missing_key_malformed_gemini_and_pii_masking(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seed_verified_scholarships(db_session)
    scholarships = client.get("/api/scholarships?limit=20").json()["items"]
    bc_scheme = next(
        s for s in scholarships if s["name"] == "Telangana ePASS Post-Matric Scholarship (BC)"
    )

    student = _create_student(client, full_name="Ananya Kotha", category="BC-B", income=140000)
    app_data = _create_application(
        client,
        student_id=student["id"],
        scholarship_id=bc_scheme["id"],
        ref="TS-BC-LTR-01",
        status_value=ApplicationStatus.DEPARTMENT_VERIFICATION.value,
        description="Pending department verification for bank passbook review.",
    )

    # 1. Missing Gemini API Key -> graceful deterministic fallback in English & Telugu
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()

    ask_no_key = client.post(
        "/api/rescue/ask",
        json={
            "student_id": student["id"],
            "application_id": app_data["id"],
            "question": "My Aadhaar 1234 5678 9012 and account 987654321012 are linked; why is department verification pending?",
            "preferred_language": "Telugu",
        },
    )
    assert ask_no_key.status_code == 200
    ask_nk_body = ask_no_key.json()
    assert ask_nk_body["ai_used"] is False
    assert ask_nk_body["generation_mode"] == "deterministic_fallback"
    assert "GEMINI_API_KEY" in ask_nk_body["fallback_reason"]
    assert "1234 5678 9012" not in str(ask_nk_body)
    assert "987654321012" not in str(ask_nk_body)

    letter_no_key = client.post(
        "/api/rescue/generate-letter",
        json={
            "student_id": student["id"],
            "application_id": app_data["id"],
            "letter_type": "department_verification_follow_up",
            "preferred_language": "Telugu",
            "additional_context": "Account 987654321012 needs DBT check.",
        },
    )
    assert letter_no_key.status_code == 200
    ltr_nk = letter_no_key.json()
    assert ltr_nk["ai_used"] is False
    assert ltr_nk["generation_mode"] == "deterministic_fallback"
    assert "TS-BC-LTR-01" in ltr_nk["letter_body"]
    assert "Ananya Kotha" in ltr_nk["letter_body"]
    assert "987654321012" not in ltr_nk["letter_body"]
    assert "XXXX-1012" in ltr_nk["letter_body"]

    # 2. Malformed Gemini response -> graceful deterministic fallback (no 500 crash)
    _install_mock_rescue_gemini(monkeypatch, response_text="{not valid json")
    malformed_ask = client.post(
        "/api/rescue/ask",
        json={
            "student_id": student["id"],
            "application_id": app_data["id"],
            "question": "Why is verification delayed?",
            "preferred_language": "English",
        },
    )
    assert malformed_ask.status_code == 200
    mal_body = malformed_ask.json()
    assert mal_body["ai_used"] is False
    assert mal_body["generation_mode"] == "deterministic_fallback"
    assert "malformed" in mal_body["fallback_reason"].lower()

    # 3. Valid Gemini letter mock that tries to echo full Aadhaar/account -> masked by backend
    captured_ltr = _install_mock_rescue_gemini(
        monkeypatch,
        response_text='{"subject": "Correction Request for TS-BC-LTR-01", "salutation": "To the Scholarship Verification Officer,", "letter_body": "Respected Sir/Madam, My Aadhaar 123456789012 and bank account 112233445566 belong to Ananya Kotha (Ref TS-BC-LTR-01).", "issue_summary": "Aadhaar 1234-5678-9012 alignment check.", "requested_action": "Review updated records."}',
    )
    # Also ensure prompt sent to Gemini had raw sensitive digits redacted
    ok_letter = client.post(
        "/api/rescue/generate-letter",
        json={
            "student_id": student["id"],
            "application_id": app_data["id"],
            "letter_type": "rejection_clarification_request",
            "preferred_language": "English",
            "additional_context": "Check Aadhaar 123456789012 alignment.",
        },
    )
    assert ok_letter.status_code == 200
    ok_body = ok_letter.json()
    assert ok_body["ai_used"] is True
    assert ok_body["generation_mode"] == "gemini_grounded"
    assert "123456789012" not in str(captured_ltr["prompts"][0])
    assert "123456789012" not in ok_body["letter_body"]
    assert "1234-5678-9012" not in ok_body["issue_summary"]
    assert "112233445566" not in ok_body["letter_body"]
    assert "XXXX-XXXX-9012" in ok_body["letter_body"]
    assert "XXXX-5566" in ok_body["letter_body"]

    # 4. Verify all five supported letter types succeed cleanly (deterministic English & Telugu)
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    for lt in (
        "institute_verification_follow_up",
        "department_verification_follow_up",
        "missing_document_clarification",
        "incorrect_application_details_correction",
        "rejection_clarification_request",
    ):
        for lang in ("English", "Telugu"):
            res = client.post(
                "/api/rescue/generate-letter",
                json={
                    "student_id": student["id"],
                    "application_id": app_data["id"],
                    "letter_type": lt,
                    "preferred_language": lang,
                },
            )
            assert res.status_code == 200
            data = res.json()
            assert data["letter_type"] == lt
            assert data["preferred_language"] == lang
            assert data["application_reference"] == "TS-BC-LTR-01"
            assert data["placeholders_notice"]


def test_gemini_response_schema_strips_additional_properties() -> None:
    from app.schemas.document import AadhaarExtraction
    from app.schemas.rescue import GeminiRescueAskDraft, GeminiRescueLetterDraft
    from app.services.gemini_vision_service import build_gemini_response_schema

    for schema_cls in (
        GeminiRescueAskDraft,
        GeminiRescueLetterDraft,
        AadhaarExtraction,
    ):
        built = build_gemini_response_schema(schema_cls)
        assert "additionalProperties" not in str(built)
