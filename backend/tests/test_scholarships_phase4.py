"""Phase 4 tests for scholarship schema extensions, seeding, provenance, and filters."""

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import delete, inspect, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import engine
from app.models import (
    Application,
    Document,
    DocumentType,
    Scholarship,
    ScholarshipEligibilityCriterion,
    StudentProfile,
)
from app.seeds.scholarships import (
    VERIFIED_TELANGANA_SCHOLARSHIPS,
    seed_verified_scholarships,
)


def test_scholarship_schema_and_criteria_relationships_exist(
    db_session: Session,
) -> None:
    inspector = inspect(engine)
    assert "scholarship_eligibility_criteria" in inspector.get_table_names()

    columns = {col["name"] for col in inspector.get_columns("scholarships")}
    expected_columns = {
        "academic_year",
        "application_open_date",
        "application_status",
        "source_url",
        "source_title",
        "verified_at",
        "verification_status",
        "eligibility_notes",
        "exclusion_notes",
        "eligible_regions",
    }
    assert expected_columns.issubset(columns)

    seed_verified_scholarships(db_session)
    bc_scheme = db_session.scalar(
        select(Scholarship).where(
            Scholarship.name == "Telangana ePASS Post-Matric Scholarship (BC)"
        )
    )
    assert bc_scheme is not None
    assert len(bc_scheme.criteria) == 2

    # Related criteria prevent accidental parent deletion via ON DELETE RESTRICT.
    with pytest.raises(IntegrityError):
        db_session.execute(
            delete(Scholarship).where(Scholarship.id == bc_scheme.id)
        )
        db_session.commit()
    db_session.rollback()


def test_seed_script_is_idempotent_and_preserves_timestamps_and_records(
    client: TestClient,
    db_session: Session,
) -> None:
    # Seed initial records and also create student, document, and application rows.
    first_run = seed_verified_scholarships(db_session)
    assert first_run["created_schemes"] == len(VERIFIED_TELANGANA_SCHOLARSHIPS)
    assert first_run["updated_schemes"] == 0
    assert first_run["created_criteria"] == 19

    student = client.post(
        "/api/students",
        json={
            "full_name": "Ananya Kotha",
            "state": "Telangana",
            "district": "Hyderabad",
            "category": "BC-B",
            "annual_family_income": 140000,
            "course": "B.Tech CSE",
            "current_year": 2,
            "institution_name": "JNTUH College of Engineering",
        },
    ).json()
    bc_scheme = db_session.scalar(
        select(Scholarship).where(
            Scholarship.name == "Telangana ePASS Post-Matric Scholarship (BC)"
        )
    )
    assert bc_scheme is not None

    db_session.add(
        Document(
            student_id=student["id"],
            document_type=DocumentType.AADHAAR,
            file_name="aadhaar.pdf",
        )
    )
    db_session.commit()

    app_resp = client.post(
        "/api/applications",
        json={
            "student_id": student["id"],
            "scholarship_id": bc_scheme.id,
            "application_reference": "TS-2026-SEED-CHECK",
        },
    )
    assert app_resp.status_code == 201

    initial_updated_at = {
        s.name: s.updated_at for s in db_session.scalars(select(Scholarship)).all()
    }
    initial_crit_updated_at = {
        c.id: c.updated_at
        for c in db_session.scalars(select(ScholarshipEligibilityCriterion)).all()
    }

    # Re-run seed script without data changes: must not touch records or timestamps.
    second_run = seed_verified_scholarships(db_session)
    assert second_run == {
        "created_schemes": 0,
        "updated_schemes": 0,
        "unchanged_schemes": len(VERIFIED_TELANGANA_SCHOLARSHIPS),
        "created_criteria": 0,
        "updated_criteria": 0,
        "unchanged_criteria": 19,
    }

    db_session.expire_all()
    after_updated_at = {
        s.name: s.updated_at for s in db_session.scalars(select(Scholarship)).all()
    }
    after_crit_updated_at = {
        c.id: c.updated_at
        for c in db_session.scalars(select(ScholarshipEligibilityCriterion)).all()
    }
    assert after_updated_at == initial_updated_at
    assert after_crit_updated_at == initial_crit_updated_at

    # Student, document, and application records remain intact.
    assert len(db_session.scalars(select(StudentProfile)).all()) == 1
    assert len(db_session.scalars(select(Document)).all()) == 1
    assert len(db_session.scalars(select(Application)).all()) == 1


def test_category_rural_urban_limits_and_btech_courses_verified(
    client: TestClient,
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)

    # Filter all 2026-27 Post-Matric schemes serving B.Tech students.
    btech_resp = client.get(
        "/api/scholarships?academic_year=2026-27&course=B.Tech&application_status=open"
    )
    assert btech_resp.status_code == 200
    assert btech_resp.json()["total"] == 6

    by_name = {item["name"]: item for item in btech_resp.json()["items"]}
    assert by_name["Telangana ePASS Post-Matric Scholarship (SC)"]["income_limit"] == 250000
    assert by_name["Telangana ePASS Post-Matric Scholarship (ST)"]["income_limit"] == 200000
    assert (
        by_name["Telangana ePASS Post-Matric Scholarship (Disabled Welfare)"][
            "income_limit"
        ]
        == 100000
    )

    for cat in ("BC", "EBC", "Minority"):
        scheme = by_name[f"Telangana ePASS Post-Matric Scholarship ({cat})"]
        assert scheme["income_limit"] is None
        assert scheme["verification_status"] == "verified"
        regions = {c["region_type"]: c["income_limit"] for c in scheme["criteria"]}
        assert regions == {"Rural": 150000, "Urban": 200000}

    # Disabled Welfare remains partially_verified since disability % rule isn't in WhoareEligible.do.
    dw = by_name["Telangana ePASS Post-Matric Scholarship (Disabled Welfare)"]
    assert dw["verification_status"] == "partially_verified"


def test_post_matric_2026_27_deadlines_and_overseas_separation(
    client: TestClient,
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)

    resp = client.get("/api/scholarships?limit=50")
    assert resp.status_code == 200
    by_name = {item["name"]: item for item in resp.json()["items"]}

    # Post-Matric 2026-27 schemes reflect 31-03-2027 deadline & registration != guarantee note.
    sc_pms = by_name["Telangana ePASS Post-Matric Scholarship (SC)"]
    assert sc_pms["academic_year"] == "2026-27"
    assert sc_pms["application_deadline"] == "2027-03-31"
    assert sc_pms["application_open_date"] is None
    assert sc_pms["application_status"] == "open"
    assert sc_pms["source_url"] == "https://telanganaepass.cgg.gov.in/WhoareEligible.do"
    assert sc_pms["official_url"] == "https://telanganaepass.cgg.gov.in/epassonlinelinks.do"
    assert "does not guarantee eligibility or scholarship approval" in (
        sc_pms["eligibility_notes"] or ""
    )

    # Pre-Matric excludes B.Tech / Degree and does not carry Post-Matric 31-03-2027 deadline.
    pre_matric = by_name["Telangana ePASS Pre-Matric Scholarship"]
    assert "B.Tech" not in pre_matric["course"]
    assert pre_matric["application_deadline"] is None
    assert pre_matric["application_status"] == "requires_confirmation"

    # Overseas schemes never inherit Post-Matric registration dates.
    ambedkar = by_name["Dr. B.R. Ambedkar Overseas Vidya Nidhi (SC/ST)"]
    assert ambedkar["academic_year"] is None
    assert ambedkar["application_deadline"] is None
    assert ambedkar["application_status"] == "requires_confirmation"

    cm_overseas = by_name["Chief Minister's Overseas Scholarship Scheme for Minorities"]
    assert cm_overseas["academic_year"] == "2026"
    assert cm_overseas["application_deadline"] == "2026-12-31"
    assert cm_overseas["application_status"] == "open"
    assert cm_overseas["verification_status"] == "partially_verified"

    mjp_overseas = by_name["Mahatma Jyothiba Phule Overseas Vidya Nidhi (BC/EBC)"]
    assert mjp_overseas["academic_year"] == "2026"
    assert mjp_overseas["application_deadline"] is None
    assert mjp_overseas["application_status"] == "requires_confirmation"


def test_academic_year_application_status_and_detail_responses(
    client: TestClient,
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)

    year_filtered = client.get("/api/scholarships?academic_year=2026-27")
    assert year_filtered.status_code == 200
    assert year_filtered.json()["total"] == 7

    open_filtered = client.get("/api/scholarships?application_status=open")
    assert open_filtered.status_code == 200
    assert open_filtered.json()["total"] == 7

    cm_resp = client.get(
        "/api/scholarships?academic_year=2026&application_status=open"
    )
    assert cm_resp.status_code == 200
    assert cm_resp.json()["total"] == 1
    cm_id = cm_resp.json()["items"][0]["id"]

    detail_resp = client.get(f"/api/scholarships/{cm_id}")
    assert detail_resp.status_code == 200
    detail = detail_resp.json()
    assert detail["source_url"] == "https://telanganaepass.cgg.gov.in/OverseasLinks.do"
    assert len(detail["criteria"]) == 1
    assert detail["criteria"][0]["income_limit"] == 500000
    assert detail["criteria"][0]["income_limit_operator"] == "<"
