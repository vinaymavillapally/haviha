"""Pytest suite for Phase 9 Application Tracker enhancements."""

from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Application, Scholarship
from app.seeds.scholarships import seed_verified_scholarships
from app.services.application_service import build_application_progress
from tests.auth_helpers import make_authenticated_client, register_and_authenticate


def _create_student(
    client: TestClient,
    *,
    full_name: str,
    category: str = "BC-B",
) -> dict:
    return register_and_authenticate(
        client,
        full_name=full_name,
        category=category,
        annual_family_income=140000,
    )


def test_tracker_listing_scholarship_filtering_pagination_and_isolation(
    client: TestClient,
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)
    schemes = client.get("/api/scholarships?limit=20").json()["items"]
    bc_scheme = next(
        s for s in schemes if s["name"] == "Telangana ePASS Post-Matric Scholarship (BC)"
    )
    ebc_scheme = next(
        s for s in schemes if s["name"] == "Telangana ePASS Post-Matric Scholarship (EBC)"
    )

    s1 = _create_student(client, full_name="Student Alpha", category="BC-B")
    s2_client, s2 = make_authenticated_client(full_name="Student Beta", category="BC-A")

    app1 = client.post(
        "/api/applications",
        json={
            "student_id": s1["id"],
            "scholarship_id": bc_scheme["id"],
            "application_reference": "TS-TRK-001",
        },
    ).json()
    app2 = client.post(
        "/api/applications",
        json={
            "student_id": s1["id"],
            "scholarship_id": ebc_scheme["id"],
            "application_reference": "TS-TRK-002",
        },
    ).json()
    s2_client.post(
        "/api/applications",
        json={
            "student_id": s2["id"],
            "scholarship_id": bc_scheme["id"],
            "application_reference": "TS-TRK-OTHER-999",
        },
    )

    # Student-scoped listing + pagination
    page_1 = client.get(f"/api/applications?student_id={s1['id']}&limit=1&offset=0")
    assert page_1.status_code == 200
    body_1 = page_1.json()
    assert body_1["total"] == 2
    assert len(body_1["items"]) == 1
    assert all(item["student_id"] == s1["id"] for item in body_1["items"])

    # Verify scholarship details, latest_update, and progress exist on list items
    first_item = body_1["items"][0]
    assert first_item["scholarship"]["name"] in {
        bc_scheme["name"],
        ebc_scheme["name"],
    }
    assert first_item["scholarship"]["provider"]
    assert first_item["latest_update"]
    assert first_item["progress"]["current_stage"] == "Submitted"
    assert first_item["progress"]["completed_stages"] == []
    assert first_item["progress"]["remaining_stages"] == [
        "Institute verification",
        "Department verification",
        "Approved",
        "Disbursed",
    ]
    assert "Student Alpha" not in str(first_item)
    assert "Student Beta" not in str(body_1)

    # Scholarship filter + student isolation
    filtered = client.get(
        f"/api/applications?student_id={s1['id']}&scholarship_id={bc_scheme['id']}"
    )
    assert filtered.status_code == 200
    f_body = filtered.json()
    assert f_body["total"] == 1
    assert f_body["items"][0]["id"] == app1["id"]
    assert f_body["items"][0]["scholarship"]["id"] == bc_scheme["id"]
    assert app2["id"] != app1["id"]


def test_tracker_progress_stages_valid_invalid_duplicate_and_ownership(
    client: TestClient,
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)
    bc_scheme = next(
        s
        for s in client.get("/api/scholarships?limit=20").json()["items"]
        if s["name"] == "Telangana ePASS Post-Matric Scholarship (BC)"
    )

    owner = _create_student(client, full_name="Owner Student")
    intruder_client, intruder = make_authenticated_client(full_name="Other Student")

    created = client.post(
        "/api/applications",
        json={
            "student_id": owner["id"],
            "scholarship_id": bc_scheme["id"],
            "application_reference": "TS-TRK-PROG-01",
        },
    ).json()
    app_id = created["id"]

    # Ownership check blocks cross-student retrieval and status patching with 403
    assert intruder_client.get(f"/api/applications/{app_id}").status_code == 403
    assert (
        client.get(f"/api/applications/{app_id}?student_id={intruder['id']}").status_code
        == 403
    )
    assert (
        intruder_client.patch(
            f"/api/applications/{app_id}/status",
            json={"status": "Institute verification"},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/applications/{app_id}/status?student_id={intruder['id']}",
            json={"status": "Institute verification"},
        ).status_code
        == 403
    )
    assert client.get(f"/api/applications/{app_id}").json()["status"] == "Submitted"

    # Invalid forward shortcut Submitted -> Disbursed rejected with 400 and no extra event
    bad_shortcut = client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "Disbursed"},
    )
    assert bad_shortcut.status_code == 400
    assert len(client.get(f"/api/applications/{app_id}").json()["events"]) == 1

    # Walk full happy path: Submitted -> Institute -> Department -> Approved -> Disbursed
    s1 = client.patch(
        f"/api/applications/{app_id}/status?student_id={owner['id']}",
        json={"status": "Institute verification", "description": "College cell picked up."},
    ).json()
    assert s1["progress"]["completed_stages"] == ["Submitted"]
    assert s1["progress"]["remaining_stages"] == [
        "Department verification",
        "Approved",
        "Disbursed",
    ]

    # Duplicate status update creates no event
    dup = client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "Institute verification"},
    )
    assert dup.status_code == 400
    assert len(client.get(f"/api/applications/{app_id}").json()["events"]) == 2

    # Backward transition Institute verification -> Submitted rejected
    backward = client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "Submitted"},
    )
    assert backward.status_code == 400
    assert len(client.get(f"/api/applications/{app_id}").json()["events"]) == 2

    s2 = client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "Department verification"},
    ).json()
    assert s2["progress"]["completed_stages"] == [
        "Submitted",
        "Institute verification",
    ]
    assert s2["progress"]["remaining_stages"] == ["Approved", "Disbursed"]

    s3 = client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "Approved"},
    ).json()
    assert s3["progress"]["delay_indicator"]["status"] == "approved"
    assert s3["progress"]["remaining_stages"] == ["Disbursed"]

    s4 = client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "Disbursed"},
    ).json()
    assert s4["progress"]["is_terminal"] is True
    assert s4["progress"]["remaining_stages"] == []
    assert len(s4["progress"]["completed_stages"]) == 5
    assert s4["progress"]["delay_indicator"]["status"] == "completed"
    assert s4["progress"]["delay_indicator"]["is_delayed"] is False
    assert len(s4["events"]) == 5

    # Terminal stage cannot transition further
    after_disbursed = client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "Rejected"},
    )
    assert after_disbursed.status_code == 400
    assert len(client.get(f"/api/applications/{app_id}").json()["events"]) == 5


def test_rejected_branch_progress_and_non_arbitrary_elapsed_days(
    client: TestClient,
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)
    bc_scheme = next(
        s
        for s in client.get("/api/scholarships?limit=20").json()["items"]
        if s["name"] == "Telangana ePASS Post-Matric Scholarship (BC)"
    )
    student = _create_student(client, full_name="Rejected Student")

    created = client.post(
        "/api/applications",
        json={
            "student_id": student["id"],
            "scholarship_id": bc_scheme["id"],
            "application_reference": "TS-TRK-REJ-01",
        },
    ).json()
    app_id = created["id"]

    client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "Institute verification"},
    )
    rej = client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "Rejected", "description": "Rejected at college desk."},
    ).json()

    assert rej["progress"]["current_stage"] == "Rejected"
    assert rej["progress"]["completed_stages"] == [
        "Submitted",
        "Institute verification",
    ]
    assert rej["progress"]["remaining_stages"] == []
    assert rej["progress"]["is_terminal"] is True
    assert rej["progress"]["delay_indicator"]["status"] == "rejected"
    assert "internal haviha tracker" in rej["progress"]["tracking_scope_note"].lower()

    # Terminal Rejected cannot transition to Approved
    assert (
        client.patch(
            f"/api/applications/{app_id}/status",
            json={"status": "Approved"},
        ).status_code
        == 400
    )

    # Elapsed days calculation for pending verification stage without SLA fabrication
    app_obj = db_session.get(Application, app_id)
    assert app_obj is not None
    # Create a second app stuck in Department verification to test multi-day SLA honesty
    pending_app = client.post(
        "/api/applications",
        json={
            "student_id": _create_student(client, full_name="Waiting Student")["id"],
            "scholarship_id": bc_scheme["id"],
            "application_reference": "TS-TRK-WAIT-01",
        },
    ).json()
    client.patch(
        f"/api/applications/{pending_app['id']}/status",
        json={"status": "Department verification"},
    )
    pending_orm = db_session.get(Application, pending_app["id"])
    assert pending_orm is not None
    future_now = datetime.now(timezone.utc) + timedelta(days=18)
    progress = build_application_progress(pending_orm, now=future_now)
    assert progress.delay_indicator.status == "sla_unavailable"
    assert progress.delay_indicator.is_sla_available is False
    assert progress.delay_indicator.is_delayed is None
    assert progress.delay_indicator.elapsed_days_in_current_stage >= 17
    assert "overdue status cannot be asserted" in progress.delay_indicator.message.lower()
