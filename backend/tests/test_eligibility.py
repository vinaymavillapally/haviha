"""Comprehensive pytest coverage for the deterministic Smart Scholarship Eligibility Engine."""

from datetime import date

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Scholarship, ScholarshipEligibilityCriterion
from app.seeds.scholarships import seed_verified_scholarships
from tests.auth_helpers import register_and_authenticate

EVAL_DATE_OPEN = "2026-12-19"


@pytest.fixture(autouse=True)
def _authenticate_eligibility_client(client: TestClient) -> None:
    register_and_authenticate(client)


def _scheme_id_by_name(db_session: Session, name: str) -> int:
    scheme = db_session.scalar(select(Scholarship).where(Scholarship.name == name))
    assert scheme is not None
    return scheme.id


def test_sc_income_at_and_above_250k(client: TestClient, db_session: Session) -> None:
    seed_verified_scholarships(db_session)
    sc_id = _scheme_id_by_name(db_session, "Telangana ePASS Post-Matric Scholarship (SC)")

    base_profile = {
        "state": "Telangana",
        "category": "SC",
        "location_type": "Rural",
        "course": "B.Tech CSE",
        "education_level": "Post-Matric",
        "current_year": 2,
        "evaluation_date": EVAL_DATE_OPEN,
    }

    at_limit = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {**base_profile, "annual_family_income": 250000},
            "selected_scholarship_id": sc_id,
        },
    )
    assert at_limit.status_code == 200
    selected_ok = at_limit.json()["selected_scholarship"]
    assert selected_ok["overall_status"] == "eligible"
    assert selected_ok["failed_criteria"] == []
    assert selected_ok["missing_information"] == []
    assert selected_ok["unverified_criteria"] == []
    assert "250,000" in " ".join(selected_ok["matched_criteria"])

    above_limit = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {**base_profile, "annual_family_income": 250001},
            "selected_scholarship_id": sc_id,
        },
    )
    assert above_limit.status_code == 200
    selected_fail = above_limit.json()["selected_scholarship"]
    assert selected_fail["overall_status"] == "not_eligible"
    assert any("250,000" in item for item in selected_fail["failed_criteria"])


def test_st_income_at_and_above_200k(client: TestClient, db_session: Session) -> None:
    seed_verified_scholarships(db_session)
    st_id = _scheme_id_by_name(db_session, "Telangana ePASS Post-Matric Scholarship (ST)")

    base_profile = {
        "state": "Telangana",
        "category": "ST",
        "location_type": "Urban",
        "course": "B.Tech ECE",
        "education_level": "Post-Matric",
        "evaluation_date": EVAL_DATE_OPEN,
    }

    at_limit = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {**base_profile, "annual_family_income": 200000},
            "selected_scholarship_id": st_id,
        },
    )
    assert at_limit.status_code == 200
    assert at_limit.json()["selected_scholarship"]["overall_status"] == "eligible"

    above_limit = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {**base_profile, "annual_family_income": 200001},
            "selected_scholarship_id": st_id,
        },
    )
    assert above_limit.status_code == 200
    assert above_limit.json()["selected_scholarship"]["overall_status"] == "not_eligible"


def test_bc_ebc_minority_rural_and_urban_income_thresholds(
    client: TestClient,
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)

    cases = [
        ("BC-B", "Telangana ePASS Post-Matric Scholarship (BC)"),
        ("EBC", "Telangana ePASS Post-Matric Scholarship (EBC)"),
        ("Minority", "Telangana ePASS Post-Matric Scholarship (Minority)"),
    ]

    for category_input, scheme_name in cases:
        scheme_id = _scheme_id_by_name(db_session, scheme_name)

        # Rural <= 1,50,000 passes; 1,50,001 fails
        rural_ok = client.post(
            "/api/eligibility/evaluate",
            json={
                "student_profile": {
                    "state": "Telangana",
                    "category": category_input,
                    "location_type": "Rural",
                    "annual_family_income": 150000,
                    "course": "B.Tech",
                    "evaluation_date": EVAL_DATE_OPEN,
                },
                "selected_scholarship_id": scheme_id,
            },
        )
        assert rural_ok.status_code == 200
        assert rural_ok.json()["selected_scholarship"]["overall_status"] == "eligible"

        rural_fail = client.post(
            "/api/eligibility/evaluate",
            json={
                "student_profile": {
                    "state": "Telangana",
                    "category": category_input,
                    "location_type": "Rural",
                    "annual_family_income": 150001,
                    "course": "B.Tech",
                    "evaluation_date": EVAL_DATE_OPEN,
                },
                "selected_scholarship_id": scheme_id,
            },
        )
        assert rural_fail.status_code == 200
        assert (
            rural_fail.json()["selected_scholarship"]["overall_status"]
            == "not_eligible"
        )

        # Urban <= 2,00,000 passes; 2,00,001 fails
        urban_ok = client.post(
            "/api/eligibility/evaluate",
            json={
                "student_profile": {
                    "state": "Telangana",
                    "category": category_input,
                    "location_type": "Urban",
                    "annual_family_income": 200000,
                    "course": "B.Tech",
                    "evaluation_date": EVAL_DATE_OPEN,
                },
                "selected_scholarship_id": scheme_id,
            },
        )
        assert urban_ok.status_code == 200
        assert urban_ok.json()["selected_scholarship"]["overall_status"] == "eligible"

        urban_fail = client.post(
            "/api/eligibility/evaluate",
            json={
                "student_profile": {
                    "state": "Telangana",
                    "category": category_input,
                    "location_type": "Urban",
                    "annual_family_income": 200001,
                    "course": "B.Tech",
                    "evaluation_date": EVAL_DATE_OPEN,
                },
                "selected_scholarship_id": scheme_id,
            },
        )
        assert urban_fail.status_code == 200
        assert (
            urban_fail.json()["selected_scholarship"]["overall_status"]
            == "not_eligible"
        )


def test_disabled_welfare_income_threshold_and_partial_verification(
    client: TestClient,
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)
    dw_id = _scheme_id_by_name(
        db_session, "Telangana ePASS Post-Matric Scholarship (Disabled Welfare)"
    )

    # Even with all fields filled, Disabled Welfare is partially_verified -> needs_review
    at_limit = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {
                "state": "Telangana",
                "category": "Disabled Welfare",
                "has_disability": True,
                "disability_percentage": 50.0,
                "annual_family_income": 100000,
                "course": "B.Tech",
                "evaluation_date": EVAL_DATE_OPEN,
            },
            "selected_scholarship_id": dw_id,
        },
    )
    assert at_limit.status_code == 200
    selected = at_limit.json()["selected_scholarship"]
    assert selected["overall_status"] == "needs_review"
    assert len(selected["unverified_criteria"]) >= 1

    above_limit = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {
                "state": "Telangana",
                "category": "Disabled Welfare",
                "has_disability": True,
                "disability_percentage": 50.0,
                "annual_family_income": 100001,
                "course": "B.Tech",
                "evaluation_date": EVAL_DATE_OPEN,
            },
            "selected_scholarship_id": dw_id,
        },
    )
    assert above_limit.status_code == 200
    assert (
        above_limit.json()["selected_scholarship"]["overall_status"] == "not_eligible"
    )


def test_btech_course_matching_exclusions_and_unsupported_course(
    client: TestClient,
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)
    bc_id = _scheme_id_by_name(db_session, "Telangana ePASS Post-Matric Scholarship (BC)")
    pre_id = _scheme_id_by_name(db_session, "Telangana ePASS Pre-Matric Scholarship")

    # B.Tech matches BC Post-Matric Group-I and fails Pre-Matric
    btech_resp = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {
                "state": "Telangana",
                "category": "BC",
                "location_type": "Rural",
                "annual_family_income": 140000,
                "course": "B.Tech CSE",
                "education_level": "Undergraduate Engineering",
                "evaluation_date": EVAL_DATE_OPEN,
            },
            "selected_scholarship_id": pre_id,
        },
    )
    assert btech_resp.status_code == 200
    assert (
        btech_resp.json()["selected_scholarship"]["overall_status"] == "not_eligible"
    )
    eligible_names = [
        item["scholarship_name"]
        for item in btech_resp.json()["eligible_alternatives"]
    ]
    assert "Telangana ePASS Post-Matric Scholarship (BC)" in eligible_names

    # Management quota admission is excluded
    mgmt_resp = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {
                "state": "Telangana",
                "category": "BC",
                "location_type": "Rural",
                "annual_family_income": 120000,
                "course": "B.Tech CSE",
                "admission_type": "Management Quota",
                "evaluation_date": EVAL_DATE_OPEN,
            },
            "selected_scholarship_id": bc_id,
        },
    )
    assert mgmt_resp.status_code == 200
    assert mgmt_resp.json()["selected_scholarship"]["overall_status"] == "not_eligible"

    # Unsupported / excluded course fails
    unsupported_resp = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {
                "state": "Telangana",
                "category": "BC",
                "location_type": "Rural",
                "annual_family_income": 120000,
                "course": "Private Pilot License Training",
                "evaluation_date": EVAL_DATE_OPEN,
            },
            "selected_scholarship_id": bc_id,
        },
    )
    assert unsupported_resp.status_code == 200
    assert (
        unsupported_resp.json()["selected_scholarship"]["overall_status"]
        == "not_eligible"
    )


def test_category_mismatch_missing_income_and_missing_location(
    client: TestClient,
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)
    sc_id = _scheme_id_by_name(db_session, "Telangana ePASS Post-Matric Scholarship (SC)")
    bc_id = _scheme_id_by_name(db_session, "Telangana ePASS Post-Matric Scholarship (BC)")

    # Category mismatch
    cat_mismatch = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {
                "state": "Telangana",
                "category": "BC",
                "location_type": "Rural",
                "annual_family_income": 120000,
                "course": "B.Tech",
                "evaluation_date": EVAL_DATE_OPEN,
            },
            "selected_scholarship_id": sc_id,
        },
    )
    assert cat_mismatch.status_code == 200
    sc_res = cat_mismatch.json()["selected_scholarship"]
    assert sc_res["overall_status"] == "not_eligible"
    assert any("Category mismatch" in msg for msg in sc_res["failed_criteria"])

    # Missing income must never pass as 0
    missing_income = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {
                "state": "Telangana",
                "category": "SC",
                "course": "B.Tech",
                "evaluation_date": EVAL_DATE_OPEN,
            },
            "selected_scholarship_id": sc_id,
        },
    )
    assert missing_income.status_code == 200
    miss_res = missing_income.json()["selected_scholarship"]
    assert miss_res["overall_status"] == "needs_review"
    assert any("Annual family income" in msg for msg in miss_res["missing_information"])

    # Missing rural/urban location on BC scheme (even when income is low) -> needs_review
    missing_loc = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {
                "state": "Telangana",
                "category": "BC",
                "annual_family_income": 140000,
                "course": "B.Tech",
                "evaluation_date": EVAL_DATE_OPEN,
            },
            "selected_scholarship_id": bc_id,
        },
    )
    assert missing_loc.status_code == 200
    loc_res = missing_loc.json()["selected_scholarship"]
    assert loc_res["overall_status"] == "needs_review"
    assert any("Rural/Urban" in msg for msg in loc_res["missing_information"])


def test_deadline_passed_closed_unconfirmed_and_overseas_missing_admission(
    client: TestClient,
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)
    bc_id = _scheme_id_by_name(db_session, "Telangana ePASS Post-Matric Scholarship (BC)")
    cm_overseas_id = _scheme_id_by_name(
        db_session, "Chief Minister's Overseas Scholarship Scheme for Minorities"
    )
    ambedkar_id = _scheme_id_by_name(
        db_session, "Dr. B.R. Ambedkar Overseas Vidya Nidhi (SC/ST)"
    )

    # Registration deadline passed (after 2027-03-31)
    past_deadline = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {
                "state": "Telangana",
                "category": "BC",
                "location_type": "Rural",
                "annual_family_income": 120000,
                "course": "B.Tech",
                "evaluation_date": "2027-04-01",
            },
            "selected_scholarship_id": bc_id,
        },
    )
    assert past_deadline.status_code == 200
    assert (
        past_deadline.json()["selected_scholarship"]["overall_status"] == "not_eligible"
    )
    assert any(
        "deadline" in msg.lower()
        for msg in past_deadline.json()["selected_scholarship"]["failed_criteria"]
    )

    # Closed custom scheme -> not_eligible
    closed_scheme = Scholarship(
        name="Closed Custom Grant",
        provider="Test Dept",
        description="Closed registration test scheme",
        state="Telangana",
        category="SC",
        course="Post-Matric Group-I (B.Tech)",
        income_limit=250000,
        academic_year="2026-27",
        application_deadline=date(2027, 3, 31),
        application_status="closed",
        verification_status="verified",
        is_active=True,
    )
    db_session.add(closed_scheme)
    db_session.commit()
    db_session.refresh(closed_scheme)

    closed_resp = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {
                "state": "Telangana",
                "category": "SC",
                "annual_family_income": 100000,
                "course": "B.Tech",
                "evaluation_date": EVAL_DATE_OPEN,
            },
            "selected_scholarship_id": closed_scheme.id,
        },
    )
    assert closed_resp.status_code == 200
    assert closed_resp.json()["selected_scholarship"]["overall_status"] == "not_eligible"

    # Unconfirmed registration (Ambedkar Overseas) -> needs_review, never eligible
    unconfirmed_resp = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {
                "state": "Telangana",
                "category": "SC",
                "annual_family_income": 300000,
                "course": "Overseas MS Computer Science",
                "education_level": "Overseas PG",
                "has_foreign_admission": True,
                "qualifying_exam_percentage": 75.0,
                "has_language_or_aptitude_score": True,
                "evaluation_date": EVAL_DATE_OPEN,
            },
            "selected_scholarship_id": ambedkar_id,
        },
    )
    assert unconfirmed_resp.status_code == 200
    amb_res = unconfirmed_resp.json()["selected_scholarship"]
    assert amb_res["overall_status"] == "needs_review"
    assert len(amb_res["unverified_criteria"]) >= 1

    # Overseas scholarship with missing admission / test requirements -> needs_review
    overseas_missing = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {
                "state": "Telangana",
                "category": "Minority",
                "annual_family_income": 350000,
                "course": "Overseas Master's in Data Science",
                "education_level": "Overseas PG",
                "evaluation_date": EVAL_DATE_OPEN,
            },
            "selected_scholarship_id": cm_overseas_id,
        },
    )
    assert overseas_missing.status_code == 200
    cm_res = overseas_missing.json()["selected_scholarship"]
    assert cm_res["overall_status"] == "needs_review"
    assert len(cm_res["missing_information"]) == 3


def test_alternative_recommendations_and_unknown_criteria_never_pass(
    client: TestClient,
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)
    sc_id = _scheme_id_by_name(db_session, "Telangana ePASS Post-Matric Scholarship (SC)")

    # Add a scheme claiming to be "open" and "verified" but with unknown income_limit (None)
    unknown_limit_scheme = Scholarship(
        name="Unverified Limit Test Scheme",
        provider="Test Dept",
        description="Tests unknown criterion safety",
        state="Telangana",
        category="BC",
        course="Post-Matric Group-I (B.Tech)",
        income_limit=None,
        academic_year="2026-27",
        application_deadline=date(2027, 3, 31),
        application_status="open",
        verification_status="verified",
        is_active=True,
    )
    db_session.add(unknown_limit_scheme)
    db_session.flush()
    db_session.add(
        ScholarshipEligibilityCriterion(
            scholarship_id=unknown_limit_scheme.id,
            category="BC",
            region_type="All",
            education_level="Post-Matric",
            course_scope="B.Tech / Engineering",
            income_limit=None,
            is_verified=False,
        )
    )
    db_session.commit()

    # BC student selects SC scheme -> not_eligible, BC Post-Matric is eligible alternative,
    # and unknown-limit scheme lands in review_alternatives (NEVER eligible_alternatives).
    resp = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {
                "state": "Telangana",
                "category": "BC-A",
                "location_type": "Rural",
                "annual_family_income": 120000,
                "course": "B.Tech IT",
                "evaluation_date": EVAL_DATE_OPEN,
            },
            "selected_scholarship_id": sc_id,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["selected_scholarship"]["overall_status"] == "not_eligible"

    eligible_names = [s["scholarship_name"] for s in body["eligible_alternatives"]]
    review_names = [s["scholarship_name"] for s in body["review_alternatives"]]

    assert "Telangana ePASS Post-Matric Scholarship (BC)" in eligible_names
    assert "Unverified Limit Test Scheme" not in eligible_names
    assert "Unverified Limit Test Scheme" in review_names

    # Missing selected_scholarship_id returns 404; negative income returns 422
    not_found = client.post(
        "/api/eligibility/evaluate",
        json={
            "student_profile": {"state": "Telangana", "category": "BC"},
            "selected_scholarship_id": 999999,
        },
    )
    assert not_found.status_code == 404

    bad_income = client.post(
        "/api/eligibility/evaluate",
        json={"student_profile": {"annual_family_income": -1}},
    )
    assert bad_income.status_code == 422
