"""Tests for applications, transactional status events, and FK/delete integrity."""

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import delete
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.models import (
    Application,
    Document,
    DocumentType,
    Scholarship,
    StudentProfile,
)


def _create_student_and_scholarships(
    client: TestClient,
    db_session: Session,
) -> tuple[int, int, int]:
    student_resp = client.post(
        "/api/students",
        json={
            "full_name": "Kiran Reddy",
            "state": "Telangana",
            "district": "Warangal",
            "category": "BC-A",
            "annual_family_income": 120000,
            "course": "B.Tech ECE",
            "current_year": 2,
            "institution_name": "KU College of Engineering",
        },
    )
    assert student_resp.status_code == 201
    student_id = student_resp.json()["id"]

    active_sch = Scholarship(
        name="Active State Scheme",
        provider="Telangana Welfare Dept",
        description="Test active scheme",
        state="Telangana",
        category="BC-A",
        course="B.Tech ECE",
        is_active=True,
    )
    inactive_sch = Scholarship(
        name="Inactive State Scheme",
        provider="Telangana Welfare Dept",
        description="Test inactive scheme",
        state="Telangana",
        category="BC-A",
        course="B.Tech ECE",
        is_active=False,
    )
    db_session.add_all([active_sch, inactive_sch])
    db_session.commit()
    db_session.refresh(active_sch)
    db_session.refresh(inactive_sch)
    return student_id, active_sch.id, inactive_sch.id


def test_create_application_creates_initial_event_and_updates_status(
    client: TestClient,
    db_session: Session,
) -> None:
    student_id, active_sch_id, _ = _create_student_and_scholarships(client, db_session)

    create_resp = client.post(
        "/api/applications",
        json={
            "student_id": student_id,
            "scholarship_id": active_sch_id,
            "application_reference": "TS-EPASS-2026-101",
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    app_id = created["id"]
    assert created["status"] == "Submitted"
    assert len(created["events"]) == 1
    assert created["events"][0]["previous_status"] is None
    assert created["events"][0]["new_status"] == "Submitted"

    # Transition status through stages and check ApplicationEvent trail
    step_1 = client.patch(
        f"/api/applications/{app_id}/status",
        json={
            "status": "Institute verification",
            "description": "College nodal desk picked up application.",
        },
    )
    assert step_1.status_code == 200
    assert step_1.json()["status"] == "Institute verification"
    assert len(step_1.json()["events"]) == 2
    assert step_1.json()["events"][1]["previous_status"] == "Submitted"
    assert step_1.json()["events"][1]["new_status"] == "Institute verification"
    assert (
        step_1.json()["events"][1]["description"]
        == "College nodal desk picked up application."
    )

    step_2 = client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "Department verification"},
    )
    assert step_2.status_code == 200
    assert len(step_2.json()["events"]) == 3
    assert step_2.json()["events"][2]["previous_status"] == "Institute verification"
    assert step_2.json()["events"][2]["new_status"] == "Department verification"

    # List filtering + detail endpoint
    list_resp = client.get(
        f"/api/applications?student_id={student_id}&status=Department+verification"
    )
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] == 1
    assert list_resp.json()["items"][0]["id"] == app_id

    detail_resp = client.get(f"/api/applications/{app_id}")
    assert detail_resp.status_code == 200
    assert len(detail_resp.json()["events"]) == 3


def test_application_validation_foreign_keys_conflicts_and_missing(
    client: TestClient,
    db_session: Session,
) -> None:
    student_id, active_sch_id, inactive_sch_id = _create_student_and_scholarships(
        client, db_session
    )

    # Missing student FK
    missing_student = client.post(
        "/api/applications",
        json={
            "student_id": 999999,
            "scholarship_id": active_sch_id,
            "application_reference": "REF-404-STUDENT",
        },
    )
    assert missing_student.status_code == 404

    # Missing scholarship FK
    missing_sch = client.post(
        "/api/applications",
        json={
            "student_id": student_id,
            "scholarship_id": 999999,
            "application_reference": "REF-404-SCHOLARSHIP",
        },
    )
    assert missing_sch.status_code == 404

    # Inactive scholarship rejected
    inactive = client.post(
        "/api/applications",
        json={
            "student_id": student_id,
            "scholarship_id": inactive_sch_id,
            "application_reference": "REF-INACTIVE-400",
        },
    )
    assert inactive.status_code == 400

    # Valid create then duplicate pair and duplicate reference
    ok = client.post(
        "/api/applications",
        json={
            "student_id": student_id,
            "scholarship_id": active_sch_id,
            "application_reference": "REF-UNIQUE-01",
        },
    )
    assert ok.status_code == 201
    app_id = ok.json()["id"]

    dup_pair = client.post(
        "/api/applications",
        json={
            "student_id": student_id,
            "scholarship_id": active_sch_id,
            "application_reference": "REF-UNIQUE-02",
        },
    )
    assert dup_pair.status_code == 409

    # Redundant same-status transition rejected
    same_status = client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "Submitted"},
    )
    assert same_status.status_code == 400

    # Invalid stage enum rejected
    bad_enum = client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "Nonexistent stage"},
    )
    assert bad_enum.status_code == 422

    assert client.get("/api/applications/999999").status_code == 404
    assert (
        client.patch(
            "/api/applications/999999/status",
            json={"status": "Approved"},
        ).status_code
        == 404
    )


def test_status_update_rolls_back_if_event_creation_fails(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    student_id, active_sch_id, _ = _create_student_and_scholarships(client, db_session)
    created = client.post(
        "/api/applications",
        json={
            "student_id": student_id,
            "scholarship_id": active_sch_id,
            "application_reference": "REF-ROLLBACK-01",
        },
    ).json()
    app_id = created["id"]

    def _boom(*_args, **_kwargs):
        raise SQLAlchemyError("Simulated commit failure")

    monkeypatch.setattr("sqlalchemy.orm.Session.commit", _boom)

    failed_patch = client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "Approved"},
    )
    assert failed_patch.status_code == 500

    monkeypatch.undo()

    detail = client.get(f"/api/applications/{app_id}")
    assert detail.status_code == 200
    assert detail.json()["status"] == "Submitted"
    assert len(detail.json()["events"]) == 1


def test_document_enums_and_restrict_delete_protection(
    client: TestClient,
    db_session: Session,
) -> None:
    student_id, active_sch_id, _ = _create_student_and_scholarships(client, db_session)

    # All 6 core document types persist cleanly
    for idx, doc_type in enumerate(DocumentType, start=1):
        db_session.add(
            Document(
                student_id=student_id,
                document_type=doc_type,
                file_name=f"core_{idx}.pdf",
            )
        )
    db_session.commit()

    app_resp = client.post(
        "/api/applications",
        json={
            "student_id": student_id,
            "scholarship_id": active_sch_id,
            "application_reference": "REF-RESTRICT-01",
        },
    )
    assert app_resp.status_code == 201
    app_id = app_resp.json()["id"]

    # Deleting referenced StudentProfile is blocked by ON DELETE RESTRICT
    with pytest.raises(IntegrityError):
        db_session.execute(
            delete(StudentProfile).where(StudentProfile.id == student_id)
        )
        db_session.commit()
    db_session.rollback()

    # Deleting referenced Application is blocked by ON DELETE RESTRICT
    with pytest.raises(IntegrityError):
        db_session.execute(delete(Application).where(Application.id == app_id))
        db_session.commit()
    db_session.rollback()
