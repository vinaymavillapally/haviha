"""Pytest suite for secure document uploads, Gemini Vision extraction, and validation."""

from types import SimpleNamespace

from fastapi.testclient import TestClient
from google.genai import errors as genai_errors
import pytest
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import Document, StudentProfile
from tests.auth_helpers import make_authenticated_client, register_and_authenticate

# Synthetic valid file headers (never real personal documents)
VALID_JPEG = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"
VALID_PNG = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
VALID_PDF = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"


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


def _install_mock_gemini(
    monkeypatch: pytest.MonkeyPatch,
    *,
    response_text: str | None = None,
    responses_by_call: list[str] | None = None,
    exception: Exception | None = None,
) -> dict:
    """Mock google.genai.Client cleanly without making real network calls."""
    monkeypatch.setenv("GEMINI_API_KEY", "test-synthetic-gemini-key")
    get_settings.cache_clear()

    call_log: dict = {"calls": 0}

    def _fake_generate_content(**_kwargs):
        idx = call_log["calls"]
        call_log["calls"] += 1
        if exception is not None:
            raise exception
        text_payload = (
            responses_by_call[idx] if responses_by_call is not None else response_text
        )
        return SimpleNamespace(text=text_payload)

    class _FakeClient:
        def __init__(self, **_kwargs):
            self.models = SimpleNamespace(generate_content=_fake_generate_content)

    monkeypatch.setattr("app.services.gemini_vision_service.genai.Client", _FakeClient)
    return call_log


def test_upload_all_six_supported_document_types_and_masking(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    student = _create_student(client, full_name="Ananya Kotha", category="BC-B", income=140000)
    student_id = student["id"]

    mocked_payloads = [
        # 1. Aadhaar (even if raw digits given, only last 4 digits are retained)
        '{"document_readable": true, "name": {"value": "Ananya Kotha", "confidence": 0.96, "readable": true}, "date_of_birth": {"value": "2006-05-14", "confidence": 0.92, "readable": true}, "last_four_digits": {"value": "999988881234", "confidence": 0.95, "readable": true}, "address": {"value": "Hyderabad, Telangana", "confidence": 0.88, "readable": true}}',
        # 2. Income certificate
        '{"document_readable": true, "student_or_parent_name": {"value": "Ananya Kotha", "confidence": 0.94, "readable": true}, "annual_income": {"value": 140000, "confidence": 0.93, "readable": true}, "certificate_number": {"value": "IC-DEMO-01", "confidence": 0.91, "readable": true}, "issuing_authority": {"value": "Tahsildar, Telangana", "confidence": 0.9, "readable": true}, "issue_date": {"value": "2026-10-10", "confidence": 0.9, "readable": true}}',
        # 3. Caste certificate
        '{"document_readable": true, "name": {"value": "Ananya Kotha", "confidence": 0.95, "readable": true}, "category": {"value": "BC-B", "confidence": 0.95, "readable": true}, "certificate_number": {"value": "CC-DEMO-02", "confidence": 0.9, "readable": true}, "issuing_authority": {"value": "Tahsildar, Telangana", "confidence": 0.92, "readable": true}}',
        # 4. SSC memo
        '{"document_readable": true, "student_name": {"value": "Ananya Kotha", "confidence": 0.97, "readable": true}, "hall_ticket_number": {"value": "2400112233", "confidence": 0.9, "readable": true}, "year_of_passing": {"value": "2024", "confidence": 0.95, "readable": true}, "school_or_board": {"value": "BSE Telangana", "confidence": 0.93, "readable": true}}',
        # 5. Bank passbook (even if unmasked digits returned by AI, schema masks to XXXX-5678)
        '{"document_readable": true, "account_holder_name": {"value": "Ananya Kotha", "confidence": 0.94, "readable": true}, "bank_name": {"value": "State Bank Demo", "confidence": 0.95, "readable": true}, "ifsc": {"value": "SBIN0001234", "confidence": 0.96, "readable": true}, "masked_account_number": {"value": "12345678905678", "confidence": 0.92, "readable": true}}',
        # 6. Fee receipt
        '{"document_readable": true, "student_name": {"value": "Ananya Kotha", "confidence": 0.94, "readable": true}, "institution": {"value": "JNTUH College of Engineering", "confidence": 0.93, "readable": true}, "amount": {"value": 35000, "confidence": 0.92, "readable": true}, "academic_year": {"value": "2026-27", "confidence": 0.91, "readable": true}, "receipt_number": {"value": "FEE-2026-99", "confidence": 0.9, "readable": true}}',
    ]
    call_log = _install_mock_gemini(monkeypatch, responses_by_call=mocked_payloads)

    uploads = [
        ("Aadhaar", "aadhaar_demo.jpg", VALID_JPEG, "image/jpeg"),
        ("Income Certificate", "income_demo.pdf", VALID_PDF, "application/pdf"),
        ("Caste Certificate", "caste_demo.png", VALID_PNG, "image/png"),
        ("SSC Memo", "ssc_demo.pdf", VALID_PDF, "application/pdf"),
        ("Bank Passbook", "bank_demo.jpg", VALID_JPEG, "image/jpeg"),
        ("Fee Receipt", "fee_demo.pdf", VALID_PDF, "application/pdf"),
    ]

    for doc_type, fname, content, mime in uploads:
        resp = client.post(
            "/api/documents/upload",
            data={"student_id": str(student_id), "document_type": doc_type},
            files={"file": (fname, content, mime)},
        )
        assert resp.status_code == 201, resp.text
        data = resp.json()
        assert data["verification_status"] == "Verified"
        assert data["validation_findings"]["classification"] == "verified"
        assert "storage_ref" not in data
        assert "does not verify government issuance" in data["validation_findings"]["disclaimer"]

    assert call_log["calls"] == 6

    listed = client.get(f"/api/students/{student_id}/documents")
    assert listed.status_code == 200
    docs = listed.json()
    assert len(docs) == 6

    by_type = {d["document_type"]: d for d in docs}
    assert by_type["Aadhaar"]["extracted_data"]["last_four_digits"]["value"] == "1234"
    assert (
        by_type["Bank passbook"]["extracted_data"]["masked_account_number"]["value"]
        == "XXXX-5678"
    )
    assert len(list(get_settings().resolved_upload_dir.iterdir())) == 6

    # Ensure existing student record was untouched
    db_student = db_session.get(StudentProfile, student_id)
    assert db_student is not None and db_student.full_name == "Ananya Kotha"


def test_reject_invalid_extensions_mime_signatures_size_and_missing_student(
    client: TestClient,
) -> None:
    student = _create_student(client)
    sid = str(student["id"])

    # Unsupported extension
    bad_ext = client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "Aadhaar"},
        files={"file": ("script.exe", b"MZ\x90\x00", "application/octet-stream")},
    )
    assert bad_ext.status_code == 415

    # Unsupported MIME type
    bad_mime = client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "Aadhaar"},
        files={"file": ("fake.pdf", VALID_PDF, "text/plain")},
    )
    assert bad_mime.status_code == 415

    # Invalid file signature (text masquerading as PDF)
    bad_sig = client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "Aadhaar"},
        files={"file": ("forged.pdf", b"not actually a pdf", "application/pdf")},
    )
    assert bad_sig.status_code == 415

    # File larger than 5 MB rejected with 413
    oversized = b"%PDF-1.4\n" + (b"0" * (5 * 1024 * 1024 + 64))
    too_big = client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "Aadhaar"},
        files={"file": ("huge.pdf", oversized, "application/pdf")},
    )
    assert too_big.status_code == 413

    # Missing student ID rejected cleanly with 403 (client cannot upload on behalf of another student)
    missing_student = client.post(
        "/api/documents/upload",
        data={"student_id": "999999", "document_type": "Aadhaar"},
        files={"file": ("aadhaar.pdf", VALID_PDF, "application/pdf")},
    )
    assert missing_student.status_code == 403

    # Unsupported document_type rejected with 422
    bad_type = client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "Passport"},
        files={"file": ("aadhaar.pdf", VALID_PDF, "application/pdf")},
    )
    assert bad_type.status_code == 422


def test_malformed_gemini_response_timeout_and_retry_verification(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    student = _create_student(client, full_name="Ananya Kotha")
    sid = str(student["id"])

    # Upload without GEMINI_API_KEY preserves upload with Pending status
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    no_key_resp = client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "Aadhaar"},
        files={"file": ("no_key.png", VALID_PNG, "image/png")},
    )
    assert no_key_resp.status_code == 201
    assert no_key_resp.json()["verification_status"] == "Pending"
    assert "temporarily unavailable" in no_key_resp.json()["analysis_error"].lower()
    assert "GEMINI_API_KEY" not in no_key_resp.json()["analysis_error"]

    # Malformed JSON from Gemini preserves uploaded file and allows retry
    _install_mock_gemini(monkeypatch, response_text="{not valid json")
    malformed_resp = client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "SSC Memo"},
        files={"file": ("../../etc/passwd/ssc.pdf", VALID_PDF, "application/pdf")},
    )
    assert malformed_resp.status_code == 201
    doc = malformed_resp.json()
    assert doc["file_name"] == "ssc.pdf"
    assert doc["verification_status"] == "Needs review"
    assert doc["extracted_data"] is None
    assert "malformed" in doc["analysis_error"].lower()
    doc_id = doc["id"]

    # Timeout during explicit /verify preserves file and returns 504
    _install_mock_gemini(monkeypatch, exception=TimeoutError("Timed out"))
    timeout_retry = client.post(f"/api/documents/{doc_id}/verify")
    assert timeout_retry.status_code == 504

    # API rate-limit 429 during /verify returns 429
    _install_mock_gemini(
        monkeypatch,
        exception=genai_errors.APIError(429, {"error": {"message": "Rate limit"}}),
    )
    rate_retry = client.post(f"/api/documents/{doc_id}/verify")
    assert rate_retry.status_code == 429

    # Subsequent successful retry verifies cleanly
    _install_mock_gemini(
        monkeypatch,
        response_text='{"document_readable": true, "student_name": {"value": "Ananya Kotha", "confidence": 0.96, "readable": true}, "hall_ticket_number": {"value": "HT-2024", "confidence": 0.91, "readable": true}, "year_of_passing": {"value": "2024", "confidence": 0.95, "readable": true}, "school_or_board": {"value": "BSE Telangana", "confidence": 0.92, "readable": true}}',
    )
    ok_retry = client.post(f"/api/documents/{doc_id}/verify")
    assert ok_retry.status_code == 200
    assert ok_retry.json()["verification_status"] == "Verified"
    assert ok_retry.json()["analysis_error"] is None


def test_deterministic_name_mismatch_ifsc_missing_fields_and_low_confidence(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    mismatch_student = _create_student(
        client, full_name="K. Ananya", category="BC-B", income=140000
    )

    # 1. Name mismatch (Kotha Ananya vs K. Ananya) -> Mismatch
    _install_mock_gemini(
        monkeypatch,
        response_text='{"document_readable": true, "name": {"value": "Kotha Ananya", "confidence": 0.96, "readable": true}, "last_four_digits": {"value": "4321", "confidence": 0.9, "readable": true}}',
    )
    name_mismatch = client.post(
        "/api/documents/upload",
        data={"student_id": str(mismatch_student["id"]), "document_type": "Aadhaar"},
        files={"file": ("aadhaar.png", VALID_PNG, "image/png")},
    )
    assert name_mismatch.status_code == 201
    assert name_mismatch.json()["verification_status"] == "Mismatch"
    assert name_mismatch.json()["validation_findings"]["classification"] == "mismatch"

    clean_client, clean_student = make_authenticated_client(
        full_name="K. Ananya", category="BC-B", annual_family_income=140000
    )
    sid = str(clean_student["id"])

    # 2. Invalid IFSC format -> Mismatch
    _install_mock_gemini(
        monkeypatch,
        response_text='{"document_readable": true, "account_holder_name": {"value": "K. Ananya", "confidence": 0.95, "readable": true}, "bank_name": {"value": "Demo Bank", "confidence": 0.95, "readable": true}, "ifsc": {"value": "INVALID123", "confidence": 0.95, "readable": true}, "masked_account_number": {"value": "XXXX-1111", "confidence": 0.9, "readable": true}}',
    )
    bad_ifsc = clean_client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "Bank Passbook"},
        files={"file": ("bank.jpg", VALID_JPEG, "image/jpeg")},
    )
    assert bad_ifsc.status_code == 201
    assert bad_ifsc.json()["verification_status"] == "Mismatch"
    assert any(
        "ifsc" in msg.lower()
        for msg in bad_ifsc.json()["validation_findings"]["mismatches"]
    )

    # 3. Missing required fields -> Missing information
    _install_mock_gemini(
        monkeypatch,
        response_text='{"document_readable": true, "student_name": {"value": "K. Ananya", "confidence": 0.95, "readable": true}, "institution": {"value": null, "confidence": 0.0, "readable": false}, "amount": {"value": 30000, "confidence": 0.9, "readable": true}, "academic_year": {"value": "2026-27", "confidence": 0.9, "readable": true}}',
    )
    missing_fields = clean_client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "Fee Receipt"},
        files={"file": ("fee.pdf", VALID_PDF, "application/pdf")},
    )
    assert missing_fields.status_code == 201
    assert missing_fields.json()["verification_status"] == "Missing information"
    assert (
        missing_fields.json()["validation_findings"]["classification"]
        == "missing_information"
    )

    # 4. Low confidence extraction -> Needs review (NEVER rejected as Mismatch)
    _install_mock_gemini(
        monkeypatch,
        response_text='{"document_readable": true, "name": {"value": "K. Ananya", "confidence": 0.45, "readable": true}, "category": {"value": "BC-B", "confidence": 0.92, "readable": true}, "issuing_authority": {"value": "Tahsildar", "confidence": 0.9, "readable": true}}',
    )
    low_conf = clean_client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "Caste Certificate"},
        files={"file": ("caste.jpg", VALID_JPEG, "image/jpeg")},
    )
    assert low_conf.status_code == 201
    assert low_conf.json()["verification_status"] == "Needs review"
    assert low_conf.json()["validation_findings"]["classification"] == "needs_review"


def test_retrieval_deletion_and_private_storage_security(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    student = _create_student(client, full_name="Ananya Kotha")
    sid = str(student["id"])

    _install_mock_gemini(
        monkeypatch,
        response_text='{"document_readable": true, "name": {"value": "Ananya Kotha", "confidence": 0.96, "readable": true}}',
    )
    up = client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "Aadhaar"},
        files={"file": ("aadhaar.png", VALID_PNG, "image/png")},
    )
    assert up.status_code == 201
    doc_id = up.json()["id"]

    # Private storage is not served publicly
    db_doc = db_session.get(Document, doc_id)
    assert db_doc is not None and db_doc.storage_ref is not None
    storage_ref = db_doc.storage_ref
    stored_path = get_settings().resolved_upload_dir / storage_ref
    assert stored_path.is_file()

    assert client.get(f"/storage/documents/{storage_ref}").status_code == 404
    assert client.get(f"/api/documents/{doc_id}").status_code == 200
    assert "storage_ref" not in client.get(f"/api/documents/{doc_id}").json()

    # Deletion removes DB row and private file safely
    del_resp = client.delete(f"/api/documents/{doc_id}")
    assert del_resp.status_code == 204
    assert not stored_path.exists()
    assert client.get(f"/api/documents/{doc_id}").status_code == 404

    # Deleting missing document returns 404
    assert client.delete("/api/documents/999999").status_code == 404


def test_reuploading_corrected_document_supersedes_older_same_type(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    student = _create_student(client, full_name="Ananya Kotha")
    sid = str(student["id"])

    # Peer document with matching name
    _install_mock_gemini(
        monkeypatch,
        response_text='{"document_readable": true, "student_name": {"value": "Ananya Kotha", "confidence": 0.96, "readable": true}, "hall_ticket_number": {"value": "HT-2024", "confidence": 0.91, "readable": true}, "year_of_passing": {"value": "2024", "confidence": 0.95, "readable": true}, "school_or_board": {"value": "BSE Telangana", "confidence": 0.92, "readable": true}}',
    )
    ssc = client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "SSC Memo"},
        files={"file": ("ssc.png", VALID_PNG, "image/png")},
    )
    assert ssc.status_code == 201
    assert ssc.json()["verification_status"] == "Verified"

    # First Aadhaar has mismatched name
    _install_mock_gemini(
        monkeypatch,
        response_text='{"document_readable": true, "name": {"value": "Kotha Ananya", "confidence": 0.96, "readable": true}, "last_four_digits": {"value": "4321", "confidence": 0.94, "readable": true}}',
    )
    first_aadhaar = client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "Aadhaar"},
        files={"file": ("aadhaar_old.png", VALID_PNG, "image/png")},
    )
    assert first_aadhaar.status_code == 201
    assert first_aadhaar.json()["verification_status"] == "Mismatch"

    # Corrected Aadhaar re-upload must not cross-check against superseded Aadhaar
    _install_mock_gemini(
        monkeypatch,
        response_text='{"document_readable": true, "name": {"value": "Ananya Kotha", "confidence": 0.97, "readable": true}, "last_four_digits": {"value": "4321", "confidence": 0.95, "readable": true}}',
    )
    corrected_aadhaar = client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "Aadhaar"},
        files={"file": ("aadhaar_new.png", VALID_PNG, "image/png")},
    )
    assert corrected_aadhaar.status_code == 201
    body = corrected_aadhaar.json()
    assert body["verification_status"] == "Verified"
    assert body["validation_findings"]["classification"] == "verified"
    assert body["validation_findings"]["mismatches"] == []


def test_gemini_error_classification_transient_503_retry_and_schema_validation(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from google.genai import errors as genai_errors

    student = _create_student(client, full_name="Ananya Kotha")
    sid = str(student["id"])

    # Speed up transient retry sleep during unit test
    monkeypatch.setattr("app.services.gemini_vision_service.time.sleep", lambda _s: None)
    monkeypatch.setenv("GEMINI_API_KEY", "test-key-unit")
    get_settings.cache_clear()

    # 1. Transient 503 UNAVAILABLE on attempt 1 recovers automatically on attempt 2
    class _TransientThenOkModels:
        def __init__(self) -> None:
            self.calls = 0

        def generate_content(self, **_kwargs: object) -> object:
            self.calls += 1
            if self.calls == 1:
                raise genai_errors.APIError(
                    503,
                    {"error": {"message": "Model overloaded", "status": "UNAVAILABLE"}},
                )
            return type(
                "_Resp",
                (),
                {
                    "text": '{"document_readable": true, "name": {"value": "Ananya Kotha", "confidence": 0.96, "readable": true}, "last_four_digits": {"value": "4321", "confidence": 0.94, "readable": true}}'
                },
            )()

    transient_models = _TransientThenOkModels()
    monkeypatch.setattr(
        "app.services.gemini_vision_service.genai.Client",
        lambda **_kwargs: type("_Client", (), {"models": transient_models})(),
    )
    ok_after_transient = client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "Aadhaar"},
        files={"file": ("aadhaar.png", VALID_PNG, "image/png")},
    )
    assert ok_after_transient.status_code == 201
    assert ok_after_transient.json()["verification_status"] == "Verified"
    assert transient_models.calls == 2

    # 2. Invalid API key (HTTP 400 API_KEY_INVALID) -> Pending with specific key error
    _install_mock_gemini(
        monkeypatch,
        exception=genai_errors.APIError(
            400,
            {"error": {"message": "API key not valid.", "status": "INVALID_ARGUMENT"}},
        ),
    )
    bad_key_resp = client.post(
        "/api/documents/upload",
        data={"student_id": sid, "document_type": "SSC Memo"},
        files={"file": ("ssc.pdf", VALID_PDF, "application/pdf")},
    )
    assert bad_key_resp.status_code == 201
    assert bad_key_resp.json()["verification_status"] == "Pending"
    bad_key_error = bad_key_resp.json()["analysis_error"].lower()
    assert "temporarily unavailable" in bad_key_error
    assert "api key" not in bad_key_error
    assert "gemini_api_key" not in bad_key_error
    ssc_doc_id = bad_key_resp.json()["id"]

    # 3. Unsupported model (HTTP 404) on /verify -> HTTP 503 with safe message
    _install_mock_gemini(
        monkeypatch,
        exception=genai_errors.APIError(
            404,
            {"error": {"message": "models/bad-model is not found", "status": "NOT_FOUND"}},
        ),
    )
    bad_model_retry = client.post(f"/api/documents/{ssc_doc_id}/verify")
    assert bad_model_retry.status_code == 503
    bad_model_detail = bad_model_retry.json()["detail"].lower()
    assert "temporarily unavailable" in bad_model_detail
    assert "gemini-" not in bad_model_detail

    # 4. Reject corrupt/invalid document format (HTTP 400 INVALID_ARGUMENT) -> 422
    _install_mock_gemini(
        monkeypatch,
        exception=genai_errors.APIError(
            400,
            {
                "error": {
                    "message": "Unable to process input image",
                    "status": "INVALID_ARGUMENT",
                }
            },
        ),
    )
    bad_doc_retry = client.post(f"/api/documents/{ssc_doc_id}/verify")
    assert bad_doc_retry.status_code == 422
    assert "corrupt" in bad_doc_retry.json()["detail"].lower()

    # 5. Valid JSON failing strict Pydantic schema -> 502 malformed schema message
    _install_mock_gemini(
        monkeypatch,
        response_text='{"unexpected_field": 123}',
    )
    schema_err_retry = client.post(f"/api/documents/{ssc_doc_id}/verify")
    assert schema_err_retry.status_code == 502
    assert "malformed" in schema_err_retry.json()["detail"].lower()

    # 6. Persistent 503 after retries returns HTTP 503 with safe user-facing message
    _install_mock_gemini(
        monkeypatch,
        exception=genai_errors.APIError(
            503,
            {"error": {"message": "High demand", "status": "UNAVAILABLE"}},
        ),
    )
    persistent_503 = client.post(f"/api/documents/{ssc_doc_id}/verify")
    assert persistent_503.status_code == 503
    detail_503 = persistent_503.json()["detail"].lower()
    assert "temporarily unavailable" in detail_503
    assert "gemini-" not in detail_503
    assert "api key" not in detail_503
    # Still only one SSC Memo record (no duplicate created on retries)
    all_docs = client.get(f"/api/students/{sid}/documents").json()
    assert len([d for d in all_docs if d["document_type"] == "SSC memo"]) == 1
