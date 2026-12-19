"""Pytest suite for Phase 7: deterministic Application Health Report."""

from types import SimpleNamespace

from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.enums import ApplicationStatus
from app.seeds.scholarships import seed_verified_scholarships
from tests.auth_helpers import make_authenticated_client, register_and_authenticate

_VALID_PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde"
)
_VALID_JPEG = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"
_VALID_PDF = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"

_ALL_VERIFIED_PAYLOADS = {
    "Aadhaar": (
        "aadhaar.png",
        _VALID_PNG,
        "image/png",
        '{"document_readable": true, "name": {"value": "Ananya Kotha", "confidence": 0.96, "readable": true}, "date_of_birth": {"value": "2006-05-14", "confidence": 0.92, "readable": true}, "last_four_digits": {"value": "1234", "confidence": 0.95, "readable": true}}',
    ),
    "Income certificate": (
        "income.pdf",
        _VALID_PDF,
        "application/pdf",
        '{"document_readable": true, "student_or_parent_name": {"value": "Ananya Kotha", "confidence": 0.95, "readable": true}, "annual_income": {"value": 140000, "confidence": 0.95, "readable": true}, "issuing_authority": {"value": "Tahsildar", "confidence": 0.92, "readable": true}, "issue_date": {"value": "2026-10-10", "confidence": 0.94, "readable": true}}',
    ),
    "Caste certificate": (
        "caste.jpg",
        _VALID_JPEG,
        "image/jpeg",
        '{"document_readable": true, "name": {"value": "Ananya Kotha", "confidence": 0.95, "readable": true}, "category": {"value": "BC-B", "confidence": 0.95, "readable": true}, "issuing_authority": {"value": "Tahsildar", "confidence": 0.92, "readable": true}}',
    ),
    "SSC memo": (
        "ssc.png",
        _VALID_PNG,
        "image/png",
        '{"document_readable": true, "student_name": {"value": "Ananya Kotha", "confidence": 0.97, "readable": true}, "hall_ticket_number": {"value": "24001122", "confidence": 0.91, "readable": true}, "year_of_passing": {"value": "2024", "confidence": 0.95, "readable": true}, "school_or_board": {"value": "BSE Telangana", "confidence": 0.93, "readable": true}}',
    ),
    "Bank passbook": (
        "bank.jpg",
        _VALID_JPEG,
        "image/jpeg",
        '{"document_readable": true, "account_holder_name": {"value": "Ananya Kotha", "confidence": 0.95, "readable": true}, "bank_name": {"value": "State Bank", "confidence": 0.94, "readable": true}, "ifsc": {"value": "SBIN0001234", "confidence": 0.96, "readable": true}, "masked_account_number": {"value": "XXXX-4321", "confidence": 0.93, "readable": true}}',
    ),
    "Fee receipt": (
        "fee.pdf",
        _VALID_PDF,
        "application/pdf",
        '{"document_readable": true, "student_name": {"value": "Ananya Kotha", "confidence": 0.95, "readable": true}, "institution": {"value": "JNTUH", "confidence": 0.94, "readable": true}, "amount": {"value": 35000, "confidence": 0.93, "readable": true}, "academic_year": {"value": "2026-27", "confidence": 0.94, "readable": true}}',
    ),
}


def _create_student(
    client: TestClient,
    *,
    full_name: str = "Ananya Kotha",
    category: str = "BC-B",
    income: int = 140000,
) -> dict:
    return register_and_authenticate(
        client,
        full_name=full_name,
        category=category,
        annual_family_income=income,
    )


def _mock_gemini(monkeypatch: pytest.MonkeyPatch, response_text: str) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "test-synthetic-gemini-key")
    get_settings.cache_clear()

    class _FakeClient:
        def __init__(self, **_kwargs):
            self.models = SimpleNamespace(
                generate_content=lambda **_k: SimpleNamespace(text=response_text)
            )

    monkeypatch.setattr("app.services.gemini_vision_service.genai.Client", _FakeClient)


def _upload_doc(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
    *,
    student_id: int,
    doc_type: str,
    payload_json: str,
    filename: str = "doc.png",
    content: bytes = _VALID_PNG,
    mime: str = "image/png",
) -> dict:
    _mock_gemini(monkeypatch, payload_json)
    resp = client.post(
        "/api/documents/upload",
        data={"student_id": str(student_id), "document_type": doc_type},
        files={"file": (filename, content, mime)},
    )
    assert resp.status_code == 201
    return resp.json()


def test_no_documents_uploaded_returns_zero_critical(client: TestClient) -> None:
    student = _create_student(client, category="BC-B")
    resp = client.get(f"/api/students/{student['id']}/health")
    assert resp.status_code == 200

    body = resp.json()
    assert body["student_id"] == student["id"]
    assert body["student_name"] == "Ananya Kotha"
    assert body["health_score"] == 0
    assert body["health_status"] == "Critical"
    assert body["document_summary"]["uploaded_documents"] == []
    assert len(body["document_summary"]["missing_documents"]) == 6
    assert body["requirement_assessment"]["mandatory_requirements_known"] is False
    assert len(body["correction_checklist"]) == 6
    assert body["last_evaluated_at"]


def test_all_six_documents_verified_returns_100_healthy(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    student = _create_student(client)
    for doc_type, (fname, data, mime, payload) in _ALL_VERIFIED_PAYLOADS.items():
        _upload_doc(
            client,
            monkeypatch,
            student_id=student["id"],
            doc_type=doc_type,
            payload_json=payload,
            filename=fname,
            content=data,
            mime=mime,
        )

    resp = client.get(f"/api/students/{student['id']}/health")
    assert resp.status_code == 200
    body = resp.json()

    assert body["health_score"] == 100
    assert body["health_status"] == "Healthy"
    assert len(body["document_summary"]["verified_documents"]) == 6
    assert body["document_summary"]["missing_documents"] == []
    assert body["issues"] == []
    assert body["correction_checklist"] == []


def test_missing_documents_and_unknown_scheme_requirements(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seed_verified_scholarships(db_session)
    scholarships = client.get("/api/scholarships?limit=20").json()["items"]
    overseas_sc = next(s for s in scholarships if "Ambedkar Overseas" in s["name"])
    sc_post_matric = next(
        s for s in scholarships if s["name"] == "Telangana ePASS Post-Matric Scholarship (SC)"
    )

    # Student with SC Post-Matric tracked application + 4 verified docs (Bank passbook & Fee receipt missing)
    sc_client, sc_student = make_authenticated_client(category="SC", annual_family_income=200000)
    app_resp = sc_client.post(
        "/api/applications",
        json={
            "student_id": sc_student["id"],
            "scholarship_id": sc_post_matric["id"],
            "application_reference": "TS-SC-HEALTH-01",
            "status": ApplicationStatus.SUBMITTED.value,
        },
    )
    assert app_resp.status_code == 201

    sc_overrides = {
        "Income certificate": '{"document_readable": true, "student_or_parent_name": {"value": "Ananya Kotha", "confidence": 0.95, "readable": true}, "annual_income": {"value": 200000, "confidence": 0.95, "readable": true}, "issuing_authority": {"value": "Tahsildar", "confidence": 0.92, "readable": true}, "issue_date": {"value": "2026-10-10", "confidence": 0.94, "readable": true}}',
        "Caste certificate": '{"document_readable": true, "name": {"value": "Ananya Kotha", "confidence": 0.95, "readable": true}, "category": {"value": "SC", "confidence": 0.95, "readable": true}, "issuing_authority": {"value": "Tahsildar", "confidence": 0.92, "readable": true}}',
    }
    for doc_type in ("Aadhaar", "Income certificate", "Caste certificate", "SSC memo"):
        fname, data, mime, default_payload = _ALL_VERIFIED_PAYLOADS[doc_type]
        _upload_doc(
            sc_client,
            monkeypatch,
            student_id=sc_student["id"],
            doc_type=doc_type,
            payload_json=sc_overrides.get(doc_type, default_payload),
            filename=fname,
            content=data,
            mime=mime,
        )

    sc_health = sc_client.get(f"/api/students/{sc_student['id']}/health").json()
    assert sc_health["application_id"] == app_resp.json()["id"]
    assert sc_health["scholarship_id"] == sc_post_matric["id"]
    assert sc_health["document_summary"]["missing_documents"] == [
        "Bank passbook",
        "Fee receipt",
    ]
    assert sc_health["health_score"] == 67
    assert sc_health["health_status"] == "Needs Attention"
    # Bank passbook and Fee receipt checklists remain unknown rather than fabricated mandates
    assert sc_health["requirement_assessment"]["mandatory_requirements_known"] is False
    assert set(sc_health["requirement_assessment"]["unknown_requirement_documents"]) == {
        "Bank passbook",
        "Fee receipt",
    }
    assert all(item["is_blocking"] is False for item in sc_health["correction_checklist"])

    # Scoped against Overseas scheme (partially_verified, no full document checklist in DB)
    overseas_health = sc_client.get(
        f"/api/students/{sc_student['id']}/health?scholarship_id={overseas_sc['id']}"
    ).json()
    assert overseas_health["scholarship_id"] == overseas_sc["id"]
    assert overseas_health["requirement_assessment"]["mandatory_requirements_known"] is False
    assert any(
        "partially verified" in lim.lower()
        for lim in overseas_health["requirement_assessment"]["limitations"]
    )

    # EBC student: Caste certificate is not_applicable and omitted without penalty
    ebc_client, ebc_student = make_authenticated_client(category="EBC", annual_family_income=140000)
    for doc_type in ("Aadhaar", "Income certificate", "SSC memo", "Bank passbook", "Fee receipt"):
        fname, data, mime, payload = _ALL_VERIFIED_PAYLOADS[doc_type]
        _upload_doc(
            ebc_client,
            monkeypatch,
            student_id=ebc_student["id"],
            doc_type=doc_type,
            payload_json=payload,
            filename=fname,
            content=data,
            mime=mime,
        )
    ebc_health = ebc_client.get(f"/api/students/{ebc_student['id']}/health").json()
    assert ebc_health["document_summary"]["applicable_core_types"] == 5
    assert ebc_health["document_summary"]["not_applicable_documents"] == ["Caste certificate"]
    assert ebc_health["health_score"] == 100
    assert ebc_health["health_status"] == "Healthy"


def test_name_mismatch_and_incorrect_ifsc_generate_blocking_checklist(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    student = _create_student(client, full_name="Ananya Kotha", category="BC-B")
    # 4 verified docs
    for doc_type in ("Income certificate", "Caste certificate", "SSC memo", "Fee receipt"):
        fname, data, mime, payload = _ALL_VERIFIED_PAYLOADS[doc_type]
        _upload_doc(
            client,
            monkeypatch,
            student_id=student["id"],
            doc_type=doc_type,
            payload_json=payload,
            filename=fname,
            content=data,
            mime=mime,
        )

    # Name mismatch on Aadhaar
    bad_aadhaar = _upload_doc(
        client,
        monkeypatch,
        student_id=student["id"],
        doc_type="Aadhaar",
        payload_json='{"document_readable": true, "name": {"value": "Kotha Ananya Mismatch", "confidence": 0.96, "readable": true}, "last_four_digits": {"value": "1234", "confidence": 0.9, "readable": true}}',
    )
    # Invalid IFSC on Bank passbook
    _upload_doc(
        client,
        monkeypatch,
        student_id=student["id"],
        doc_type="Bank passbook",
        payload_json='{"document_readable": true, "account_holder_name": {"value": "Ananya Kotha", "confidence": 0.95, "readable": true}, "bank_name": {"value": "SBI", "confidence": 0.95, "readable": true}, "ifsc": {"value": "BADIFSC", "confidence": 0.96, "readable": true}, "masked_account_number": {"value": "XXXX-1111", "confidence": 0.9, "readable": true}}',
        filename="bank.jpg",
        content=_VALID_JPEG,
        mime="image/jpeg",
    )

    body = client.get(f"/api/students/{student['id']}/health").json()
    assert set(body["document_summary"]["mismatch_documents"]) == {
        "Aadhaar",
        "Bank passbook",
    }
    # 2 mismatches triggers Critical + 30-point penalty: base=(4*1 + 2*0.1)/6*100=70.0 - 30 = 40
    assert body["score_breakdown"]["mismatch_penalty"] == 30
    assert body["health_score"] == 40
    assert body["health_status"] == "Critical"

    checklist = body["correction_checklist"]
    assert any(
        item["affected_document"] == "Aadhaar"
        and item["severity"] == "critical"
        and item["is_blocking"] is True
        and "name" in item["recommended_action"].lower()
        for item in checklist
    )
    assert any(
        item["affected_document"] == "Bank passbook"
        and item["severity"] == "high"
        and item["is_blocking"] is True
        and "ifsc" in item["recommended_action"].lower()
        for item in checklist
    )

    # Fix Aadhaar first (delete mismatched upload and upload clean Aadhaar)
    assert client.delete(f"/api/documents/{bad_aadhaar['id']}").status_code == 204
    fn_a, dt_a, mm_a, pl_a = _ALL_VERIFIED_PAYLOADS["Aadhaar"]
    _upload_doc(
        client,
        monkeypatch,
        student_id=student["id"],
        doc_type="Aadhaar",
        payload_json=pl_a,
        filename=fn_a,
        content=dt_a,
        mime=mm_a,
    )
    after_aadhaar_fix = client.get(f"/api/students/{student['id']}/health").json()
    assert after_aadhaar_fix["document_summary"]["mismatch_documents"] == ["Bank passbook"]
    assert after_aadhaar_fix["health_score"] == 70
    assert after_aadhaar_fix["health_status"] == "Needs Attention"

    # Re-uploading corrected Bank passbook supersedes earlier IFSC mismatch for that slot
    fname, data, mime, payload = _ALL_VERIFIED_PAYLOADS["Bank passbook"]
    _upload_doc(
        client,
        monkeypatch,
        student_id=student["id"],
        doc_type="Bank passbook",
        payload_json=payload,
        filename=fname,
        content=data,
        mime=mime,
    )
    updated = client.get(f"/api/students/{student['id']}/health").json()
    assert updated["document_summary"]["mismatch_documents"] == []
    assert updated["document_summary"]["total_uploaded_records"] == 7
    assert updated["health_score"] == 100
    assert updated["health_status"] == "Healthy"


def test_pending_low_confidence_and_mixed_verification_results(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    student = _create_student(client, full_name="Ananya Kotha", category="BC-B", income=140000)

    # 1 & 2: Two verified docs (Income + SSC)
    for doc_type in ("Income certificate", "SSC memo"):
        fname, data, mime, payload = _ALL_VERIFIED_PAYLOADS[doc_type]
        _upload_doc(
            client,
            monkeypatch,
            student_id=student["id"],
            doc_type=doc_type,
            payload_json=payload,
            filename=fname,
            content=data,
            mime=mime,
        )

    # 3: Low confidence on Caste certificate -> Needs review (non-blocking)
    _upload_doc(
        client,
        monkeypatch,
        student_id=student["id"],
        doc_type="Caste certificate",
        payload_json='{"document_readable": true, "name": {"value": "Ananya Kotha", "confidence": 0.42, "readable": true}, "category": {"value": "BC-B", "confidence": 0.94, "readable": true}, "issuing_authority": {"value": "Tahsildar", "confidence": 0.91, "readable": true}}',
    )

    # 4: Income/name mismatch on Aadhaar -> Mismatch (blocking)
    _upload_doc(
        client,
        monkeypatch,
        student_id=student["id"],
        doc_type="Aadhaar",
        payload_json='{"document_readable": true, "name": {"value": "Different Person", "confidence": 0.95, "readable": true}}',
    )

    # 5: Pending verification on Bank passbook (empty GEMINI_API_KEY)
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    pending_resp = client.post(
        "/api/documents/upload",
        data={"student_id": str(student["id"]), "document_type": "Bank passbook"},
        files={"file": ("bank.jpg", _VALID_JPEG, "image/jpeg")},
    )
    assert pending_resp.status_code == 201
    assert pending_resp.json()["verification_status"] == "Pending"

    # 6: Fee receipt remains Missing
    body = client.get(f"/api/students/{student['id']}/health").json()
    summary = body["document_summary"]
    assert set(summary["verified_documents"]) == {"Income certificate", "SSC memo"}
    assert summary["review_required_documents"] == ["Caste certificate"]
    assert summary["mismatch_documents"] == ["Aadhaar"]
    assert summary["pending_documents"] == ["Bank passbook"]
    assert summary["missing_documents"] == ["Fee receipt"]

    # Score: base = (2*1.0 + 0.7 + 0.1 + 0.55 + 0.0) / 6 * 100 = 55.833 - 15 = 41 -> Critical
    assert body["health_score"] == 41
    assert body["health_status"] == "Critical"

    # Low-confidence item exists as non-blocking manual review; pending exists as blocking retry
    assert any(
        item["affected_document"] == "Caste certificate"
        and item["is_blocking"] is False
        and "low extraction confidence" in item["recommended_action"].lower()
        for item in body["correction_checklist"]
    )
    assert any(
        item["affected_document"] == "Bank passbook"
        and item["is_blocking"] is True
        and "/verify" in item["recommended_action"]
        for item in body["correction_checklist"]
    )


def test_score_boundaries_and_missing_student_errors(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Unauthenticated request -> 401
    assert client.get("/api/students/99999/health").status_code == 401

    student = _create_student(client, category="BC-B")
    # Cross-student / non-owned student -> 403
    assert client.get("/api/students/99999/health").status_code == 403
    # Missing scholarship -> 404
    bad_sch = client.get(f"/api/students/{student['id']}/health?scholarship_id=99999")
    assert bad_sch.status_code == 404

    # 2 verified, 4 missing -> 33 -> Critical (< 50)
    for doc_type in ("Income certificate", "SSC memo"):
        fname, data, mime, payload = _ALL_VERIFIED_PAYLOADS[doc_type]
        _upload_doc(
            client,
            monkeypatch,
            student_id=student["id"],
            doc_type=doc_type,
            payload_json=payload,
            filename=fname,
            content=data,
            mime=mime,
        )
    s_33 = client.get(f"/api/students/{student['id']}/health").json()
    assert s_33["health_score"] == 33
    assert s_33["health_status"] == "Critical"

    # 3 verified, 3 missing -> exact 50 boundary -> Needs Attention
    fname, data, mime, payload = _ALL_VERIFIED_PAYLOADS["Caste certificate"]
    _upload_doc(
        client,
        monkeypatch,
        student_id=student["id"],
        doc_type="Caste certificate",
        payload_json=payload,
        filename=fname,
        content=data,
        mime=mime,
    )
    s_50 = client.get(f"/api/students/{student['id']}/health").json()
    assert s_50["health_score"] == 50
    assert s_50["health_status"] == "Needs Attention"

    # Upload 2 more verified docs + 1 low-confidence doc -> 95 score, still Needs Attention due to open review
    for doc_type in ("Aadhaar", "Fee receipt"):
        fn, dt, mm, pl = _ALL_VERIFIED_PAYLOADS[doc_type]
        _upload_doc(
            client,
            monkeypatch,
            student_id=student["id"],
            doc_type=doc_type,
            payload_json=pl,
            filename=fn,
            content=dt,
            mime=mm,
        )
    _upload_doc(
        client,
        monkeypatch,
        student_id=student["id"],
        doc_type="Bank passbook",
        payload_json='{"document_readable": true, "account_holder_name": {"value": "Ananya Kotha", "confidence": 0.48, "readable": true}, "bank_name": {"value": "SBI", "confidence": 0.94, "readable": true}, "ifsc": {"value": "SBIN0001234", "confidence": 0.96, "readable": true}, "masked_account_number": {"value": "XXXX-4321", "confidence": 0.93, "readable": true}}',
    )
    s_95 = client.get(f"/api/students/{student['id']}/health").json()
    assert s_95["health_score"] == 95
    assert s_95["health_status"] == "Needs Attention"

    # Clamping test at 0: student with 6 mismatched docs cannot go below 0
    bad_client, bad_student = make_authenticated_client(full_name="Real Student", category="BC-B")
    mismatch_payloads = {
        "Aadhaar": '{"document_readable": true, "name": {"value": "Wrong Name", "confidence": 0.9, "readable": true}}',
        "Income certificate": '{"document_readable": true, "student_or_parent_name": {"value": "Wrong Name", "confidence": 0.9, "readable": true}, "annual_income": {"value": 999999, "confidence": 0.9, "readable": true}, "issuing_authority": {"value": "Auth", "confidence": 0.9, "readable": true}, "issue_date": {"value": "2026-10-10", "confidence": 0.9, "readable": true}}',
        "Caste certificate": '{"document_readable": true, "name": {"value": "Wrong Name", "confidence": 0.9, "readable": true}, "category": {"value": "SC", "confidence": 0.9, "readable": true}, "issuing_authority": {"value": "Auth", "confidence": 0.9, "readable": true}}',
        "SSC memo": '{"document_readable": true, "student_name": {"value": "Wrong Name", "confidence": 0.9, "readable": true}, "year_of_passing": {"value": "2024", "confidence": 0.9, "readable": true}, "school_or_board": {"value": "BSE", "confidence": 0.9, "readable": true}}',
        "Bank passbook": '{"document_readable": true, "account_holder_name": {"value": "Wrong Name", "confidence": 0.9, "readable": true}, "bank_name": {"value": "Bank", "confidence": 0.9, "readable": true}, "ifsc": {"value": "BADIFSC", "confidence": 0.9, "readable": true}, "masked_account_number": {"value": "XXXX-1111", "confidence": 0.9, "readable": true}}',
        "Fee receipt": '{"document_readable": true, "student_name": {"value": "Wrong Name", "confidence": 0.9, "readable": true}, "institution": {"value": "Inst", "confidence": 0.9, "readable": true}, "amount": {"value": 1000, "confidence": 0.9, "readable": true}, "academic_year": {"value": "2026-27", "confidence": 0.9, "readable": true}}',
    }
    for doc_type, payload in mismatch_payloads.items():
        _upload_doc(
            bad_client,
            monkeypatch,
            student_id=bad_student["id"],
            doc_type=doc_type,
            payload_json=payload,
        )

    s_0 = bad_client.get(f"/api/students/{bad_student['id']}/health").json()
    assert len(s_0["document_summary"]["mismatch_documents"]) == 6
    assert s_0["score_breakdown"]["mismatch_penalty"] == 90
    assert s_0["health_score"] == 0
    assert s_0["health_status"] == "Critical"

    # Cross-student / non-owned health report returns 403 Forbidden
    forbidden = bad_client.get("/api/students/999999/health")
    assert forbidden.status_code == 403
