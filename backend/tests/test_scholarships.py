"""Tests for scholarship listing, filtering, pagination, and detail endpoints."""

from datetime import date

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Scholarship


def _seed_scholarships(db_session: Session) -> list[Scholarship]:
    records = [
        Scholarship(
            name="State Merit Support A",
            provider="Telangana Welfare Dept",
            description="Synthetic test record A",
            state="Telangana",
            category="BC",
            course="B.Tech",
            income_limit=200000,
            application_deadline=date(2026, 12, 31),
            official_url="https://example.org/a",
            is_active=True,
        ),
        Scholarship(
            name="Central Technical Award B",
            provider="National Technical Board",
            description="Synthetic test record B",
            state="All India",
            category="General",
            course="B.Tech",
            income_limit=450000,
            application_deadline=date(2026, 11, 30),
            official_url="https://example.org/b",
            is_active=True,
        ),
        Scholarship(
            name="Closed Diploma Grant C",
            provider="State Skill Council",
            description="Synthetic inactive test record C",
            state="Telangana",
            category="SC",
            course="Diploma",
            income_limit=250000,
            application_deadline=date(2025, 10, 15),
            official_url="https://example.org/c",
            is_active=False,
        ),
    ]
    db_session.add_all(records)
    db_session.commit()
    for item in records:
        db_session.refresh(item)
    return records


def test_list_scholarships_empty(client: TestClient) -> None:
    response = client.get("/api/scholarships")
    assert response.status_code == 200
    assert response.json() == {"items": [], "total": 0, "limit": 20, "offset": 0}


def test_list_scholarships_pagination_and_filters(
    client: TestClient,
    db_session: Session,
) -> None:
    records = _seed_scholarships(db_session)

    # Active filter + pagination
    page_1 = client.get("/api/scholarships?is_active=true&limit=1&offset=0")
    assert page_1.status_code == 200
    data_1 = page_1.json()
    assert data_1["total"] == 2
    assert data_1["limit"] == 1
    assert data_1["offset"] == 0
    assert len(data_1["items"]) == 1
    # Earlier deadline (Nov 30) precedes Dec 31
    assert data_1["items"][0]["id"] == records[1].id

    page_2 = client.get("/api/scholarships?is_active=true&limit=1&offset=1")
    assert page_2.status_code == 200
    assert page_2.json()["items"][0]["id"] == records[0].id

    # Case-insensitive state/category/course filtering + search
    filtered = client.get(
        "/api/scholarships?state=telangana&category=bc&course=b.tech&search=Merit"
    )
    assert filtered.status_code == 200
    assert filtered.json()["total"] == 1
    assert filtered.json()["items"][0]["id"] == records[0].id

    # Detail lookup & 404
    detail = client.get(f"/api/scholarships/{records[0].id}")
    assert detail.status_code == 200
    assert detail.json()["name"] == "State Merit Support A"

    missing = client.get("/api/scholarships/999999")
    assert missing.status_code == 404
