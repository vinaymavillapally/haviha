"""Phase 13 tests for authenticated scholarship discovery, filtering, sorting, and detail assessment."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.seeds.scholarships import VERIFIED_TELANGANA_SCHOLARSHIPS, seed_verified_scholarships
from tests.auth_helpers import make_authenticated_client, register_and_authenticate


def test_discovery_and_detail_require_authentication(
    client: TestClient,
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)
    assert client.get("/api/scholarships/discover").status_code == 401
    assert client.get("/api/scholarships/1/detail").status_code == 401


def test_discovery_search_filters_sorting_closing_soon_and_empty_results(
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)
    sc_client, _ = make_authenticated_client(
        full_name="Karthikeya V",
        state="Telangana",
        district="Hyderabad",
        category="SC",
        annual_family_income=180000,
        course="B.Tech CSE",
        current_year=2,
        institution_name="JNTUH",
    )

    resp = sc_client.get(
        "/api/scholarships/discover?evaluation_date=2026-12-19&location_type=Urban"
    )
    assert resp.status_code == 200
    body = resp.json()
    summary = body["summary"]
    assert summary["total_available"] == len(VERIFIED_TELANGANA_SCHOLARSHIPS)
    assert summary["eligible_count"] == 1
    assert summary["closing_soon_count"] == 1  # CM Overseas Minority closes 2026-12-31
    assert summary["profile_completed"] is True

    # Relevance puts Eligible SC Post-Matric first
    items = body["items"]
    assert len(items) == len(VERIFIED_TELANGANA_SCHOLARSHIPS)
    assert items[0]["discovery_status"] == "Eligible"
    assert "SC" in items[0]["scholarship"]["name"]
    assert items[0]["verified_amount"] is None

    # Search filter
    search_res = sc_client.get("/api/scholarships/discover?search=Ambedkar")
    assert search_res.status_code == 200
    assert len(search_res.json()["items"]) == 1
    assert "Ambedkar" in search_res.json()["items"][0]["scholarship"]["name"]

    # Every individual filter
    edu_res = sc_client.get("/api/scholarships/discover?education_level=Pre-Matric")
    assert edu_res.status_code == 200
    assert len(edu_res.json()["items"]) == 1

    cat_res = sc_client.get("/api/scholarships/discover?category=Minority")
    assert cat_res.status_code == 200
    assert len(cat_res.json()["items"]) == 2  # Post-Matric Minority + CM Overseas Minority

    state_res = sc_client.get("/api/scholarships/discover?state=Telangana")
    assert state_res.status_code == 200
    assert len(state_res.json()["items"]) == len(VERIFIED_TELANGANA_SCHOLARSHIPS)

    type_res = sc_client.get("/api/scholarships/discover?scholarship_type=Overseas")
    assert type_res.status_code == 200
    assert len(type_res.json()["items"]) == 3

    status_res = sc_client.get(
        "/api/scholarships/discover?application_status=requires_confirmation"
    )
    assert status_res.status_code == 200
    assert len(status_res.json()["items"]) == 3  # Pre-Matric, Ambedkar, MJP Overseas

    # Sort by deadline puts soonest non-null deadline first (2026-12-31 before 2027-03-31 before null)
    dl_sort = sc_client.get(
        "/api/scholarships/discover?sort_by=deadline&evaluation_date=2026-12-19"
    )
    assert dl_sort.status_code == 200
    deadlines = [it["scholarship"]["application_deadline"] for it in dl_sort.json()["items"]]
    assert deadlines[0] == "2026-12-31"
    assert deadlines[1] == "2027-03-31"
    assert deadlines[-1] is None

    # Past evaluation date marks schemes past deadline as 'Deadline Passed'
    past_res = sc_client.get("/api/scholarships/discover?evaluation_date=2027-04-15")
    assert past_res.status_code == 200
    passed_items = [
        it for it in past_res.json()["items"] if it["scholarship"]["application_deadline"] is not None
    ]
    assert all(it["discovery_status"] == "Deadline Passed" for it in passed_items)

    # Empty search results return cleanly without error
    empty_res = sc_client.get("/api/scholarships/discover?search=NonExistentXYZScheme")
    assert empty_res.status_code == 200
    assert empty_res.json()["items"] == []


def test_missing_student_information_never_implies_eligibility_and_detail_errors(
    client: TestClient,
    db_session: Session,
) -> None:
    seed_verified_scholarships(db_session)
    # Register fresh student WITHOUT filling optional profile fields
    register_and_authenticate(
        client,
        full_name="Incomplete Student",
        state=None,
        district=None,
        category=None,
        annual_family_income=None,
        course=None,
        current_year=None,
        institution_name=None,
    )

    disc = client.get("/api/scholarships/discover?evaluation_date=2026-12-19")
    assert disc.status_code == 200
    body = disc.json()
    assert body["summary"]["profile_completed"] is False
    assert body["summary"]["eligible_count"] == 0
    assert body["summary"]["information_missing_count"] == len(VERIFIED_TELANGANA_SCHOLARSHIPS)
    assert all(
        item["discovery_status"] == "Information Missing" for item in body["items"]
    )

    # Detail assessment on valid ID
    first_id = body["items"][0]["scholarship"]["id"]
    detail = client.get(f"/api/scholarships/{first_id}/detail?evaluation_date=2026-12-19")
    assert detail.status_code == 200
    d_body = detail.json()
    assert d_body["discovery_status"] == "Information Missing"
    assert len(d_body["eligibility"]["missing_information"]) > 0
    assert len(d_body["required_documents"]) > 0
    assert len(d_body["application_instructions"]) > 0
    assert d_body["verified_amount"] is None

    # Invalid / missing scholarship IDs return proper errors
    assert client.get("/api/scholarships/999999/detail").status_code == 404
    assert client.get("/api/scholarships/0/detail").status_code == 422
    assert client.get("/api/scholarships/abc/detail").status_code == 422
