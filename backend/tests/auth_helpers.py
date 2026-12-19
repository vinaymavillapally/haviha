"""Shared authentication helpers for backend pytest suites."""

from __future__ import annotations

import itertools

from fastapi.testclient import TestClient

from app.main import app

_COUNTER = itertools.count(1)
DEFAULT_STRONG_PASSWORD = "HavihaUser!2026"


def register_and_authenticate(
    client: TestClient,
    *,
    full_name: str = "Ananya Kotha",
    email: str | None = None,
    password: str = DEFAULT_STRONG_PASSWORD,
    state: str | None = "Telangana",
    district: str | None = "Hyderabad",
    category: str | None = "BC-B",
    annual_family_income: int | None = 140000,
    course: str | None = "B.Tech CSE",
    current_year: int | None = 2,
    institution_name: str | None = "JNTUH College of Engineering",
) -> dict:
    """Register a fresh user on `client`, store cookies+CSRF, and optionally fill profile."""
    seq = next(_COUNTER)
    resolved_email = email or f"student{seq}@haviha.test"
    reg_resp = client.post(
        "/api/auth/register",
        json={
            "full_name": full_name,
            "email": resolved_email,
            "password": password,
            "confirm_password": password,
        },
    )
    assert reg_resp.status_code == 201, reg_resp.text
    payload = reg_resp.json()
    client.headers["X-CSRF-Token"] = payload["csrf_token"]

    profile_patch: dict = {}
    if state is not None:
        profile_patch["state"] = state
    if district is not None:
        profile_patch["district"] = district
    if category is not None:
        profile_patch["category"] = category
    if annual_family_income is not None:
        profile_patch["annual_family_income"] = annual_family_income
    if course is not None:
        profile_patch["course"] = course
    if current_year is not None:
        profile_patch["current_year"] = current_year
    if institution_name is not None:
        profile_patch["institution_name"] = institution_name

    if profile_patch:
        patch_resp = client.patch("/api/students/me", json=profile_patch)
        assert patch_resp.status_code == 200, patch_resp.text
        return patch_resp.json()

    return payload["student"]


def make_authenticated_client(**student_kwargs: object) -> tuple[TestClient, dict]:
    """Create an isolated TestClient with its own cookie jar and authenticated student."""
    user_client = TestClient(app)
    student = register_and_authenticate(user_client, **student_kwargs)  # type: ignore[arg-type]
    return user_client, student
