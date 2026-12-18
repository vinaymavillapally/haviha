"""Tests for student profile CRUD endpoints and validation rules."""

from fastapi.testclient import TestClient


VALID_STUDENT_PAYLOAD = {
    "full_name": "  Ananya Kotha  ",
    "state": "Telangana",
    "district": "Hyderabad",
    "category": "BC-B",
    "annual_family_income": 145000,
    "course": "B.Tech CSE",
    "current_year": 2,
    "institution_name": "JNTUH Constituent College",
}


def test_create_get_and_update_student_profile(client: TestClient) -> None:
    create_resp = client.post("/api/students", json=VALID_STUDENT_PAYLOAD)
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["id"] > 0
    assert created["full_name"] == "Ananya Kotha"
    assert created["state"] == "Telangana"
    assert created["annual_family_income"] == 145000
    assert "created_at" in created and "updated_at" in created

    student_id = created["id"]

    get_resp = client.get(f"/api/students/{student_id}")
    assert get_resp.status_code == 200
    assert get_resp.json()["district"] == "Hyderabad"

    patch_resp = client.patch(
        f"/api/students/{student_id}",
        json={"district": "Rangareddy", "current_year": 3},
    )
    assert patch_resp.status_code == 200
    updated = patch_resp.json()
    assert updated["district"] == "Rangareddy"
    assert updated["current_year"] == 3
    assert updated["full_name"] == "Ananya Kotha"


def test_student_not_found_and_validation_errors(client: TestClient) -> None:
    missing_get = client.get("/api/students/999999")
    assert missing_get.status_code == 404

    invalid_path_id = client.get("/api/students/0")
    assert invalid_path_id.status_code == 422

    bad_payload = client.post(
        "/api/students",
        json={
            **VALID_STUDENT_PAYLOAD,
            "annual_family_income": -100,
            "current_year": 15,
        },
    )
    assert bad_payload.status_code == 422

    extra_field = client.post(
        "/api/students",
        json={**VALID_STUDENT_PAYLOAD, "unexpected": "value"},
    )
    assert extra_field.status_code == 422


def test_student_patch_rejects_empty_body_null_required_fields_and_missing_id(
    client: TestClient,
) -> None:
    created = client.post("/api/students", json=VALID_STUDENT_PAYLOAD).json()
    student_id = created["id"]

    empty_patch = client.patch(f"/api/students/{student_id}", json={})
    assert empty_patch.status_code == 400

    null_patch = client.patch(
        f"/api/students/{student_id}",
        json={"full_name": None},
    )
    assert null_patch.status_code == 422

    missing_patch = client.patch(
        "/api/students/999999",
        json={"district": "Warangal"},
    )
    assert missing_patch.status_code == 404
