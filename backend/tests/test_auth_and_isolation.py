"""Phase 12 comprehensive tests for Auth, Security, Multi-User Isolation, and Demo Compatibility."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path
import tempfile

from fastapi.testclient import TestClient
import jwt
import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import Base
from app.core.migrations import apply_migrations
from app.core.security import (
    ACCESS_COOKIE_NAME,
    CSRF_COOKIE_NAME,
    REFRESH_COOKIE_NAME,
)
from app.main import app
from app.models import Application, RefreshSession, Scholarship, StudentProfile, User
from app.seeds.scholarships import seed_verified_scholarships
from app.services.auth_service import ensure_demo_account_seeded
from tests.auth_helpers import DEFAULT_STRONG_PASSWORD, make_authenticated_client

VALID_PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde"
)


def test_registration_password_strength_duplicate_email_and_empty_profile(
    client: TestClient,
    db_session: Session,
) -> None:
    # Weak password rejected
    weak = client.post(
        "/api/auth/register",
        json={
            "full_name": "Meera Nair",
            "email": "meera@example.com",
            "password": "weak",
            "confirm_password": "weak",
        },
    )
    assert weak.status_code == 422

    # Mismatched password confirmation rejected
    mismatch = client.post(
        "/api/auth/register",
        json={
            "full_name": "Meera Nair",
            "email": "meera@example.com",
            "password": DEFAULT_STRONG_PASSWORD,
            "confirm_password": "DifferentPassword!1",
        },
    )
    assert mismatch.status_code == 422

    # Successful registration normalizes email, hashes with Argon2id, leaves optional profile empty
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Meera Nair",
            "email": "  Meera.Nair@Example.COM ",
            "password": DEFAULT_STRONG_PASSWORD,
            "confirm_password": DEFAULT_STRONG_PASSWORD,
        },
    )
    assert reg.status_code == 201
    body = reg.json()
    assert body["authenticated"] is True
    assert body["user"]["email"] == "meera.nair@example.com"
    assert body["user"]["is_demo"] is False
    assert "password_hash" not in body["user"]
    assert "password" not in body["user"]

    student = body["student"]
    assert student["full_name"] == "Meera Nair"
    assert student["state"] is None
    assert student["district"] is None
    assert student["category"] is None
    assert student["annual_family_income"] is None
    assert student["course"] is None
    assert student["current_year"] is None
    assert student["institution_name"] is None
    assert student["profile_completed"] is False

    # Verify Argon2id password hash & HttpOnly cookies
    db_user = db_session.get(User, body["user"]["id"])
    assert db_user is not None
    assert db_user.password_hash.startswith("$argon2id$")
    assert client.cookies.get(ACCESS_COOKIE_NAME)
    assert client.cookies.get(REFRESH_COOKIE_NAME)
    assert client.cookies.get(CSRF_COOKIE_NAME) == body["csrf_token"]

    # Case-insensitive duplicate email rejected cleanly with 409
    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Duplicate Account",
            "email": "MEERA.NAIR@example.com",
            "password": DEFAULT_STRONG_PASSWORD,
            "confirm_password": DEFAULT_STRONG_PASSWORD,
        },
    )
    assert dup.status_code == 409


def test_login_logout_refresh_rotation_replay_and_expired_sessions(
    client: TestClient,
    db_session: Session,
) -> None:
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Arjun Rao",
            "email": "arjun@example.com",
            "password": DEFAULT_STRONG_PASSWORD,
            "confirm_password": DEFAULT_STRONG_PASSWORD,
        },
    )
    assert reg.status_code == 201
    user_id = reg.json()["user"]["id"]
    first_csrf = reg.json()["csrf_token"]
    first_refresh = client.cookies.get(REFRESH_COOKIE_NAME)
    assert first_refresh

    # Wrong password -> 401
    wrong_pw = client.post(
        "/api/auth/login",
        json={"email": "arjun@example.com", "password": "WrongPassword!99"},
    )
    assert wrong_pw.status_code == 401

    # Logout requires CSRF header when cookies exist -> 403 without header
    no_csrf_logout = client.post("/api/auth/logout")
    assert no_csrf_logout.status_code == 403

    # Valid logout revokes session & clears cookies
    ok_logout = client.post("/api/auth/logout", headers={"X-CSRF-Token": first_csrf})
    assert ok_logout.status_code == 200
    assert ok_logout.json()["authenticated"] is False

    # Re-login succeeds and issues a new refresh session
    login_resp = client.post(
        "/api/auth/login",
        json={"email": "arjun@example.com", "password": DEFAULT_STRONG_PASSWORD},
    )
    assert login_resp.status_code == 200
    csrf_1 = login_resp.json()["csrf_token"]
    refresh_1 = client.cookies.get(REFRESH_COOKIE_NAME)
    assert refresh_1 and refresh_1 != first_refresh

    # Refresh rotation issues new tokens & revokes refresh_1
    rot_resp = client.post("/api/auth/refresh", headers={"X-CSRF-Token": csrf_1})
    assert rot_resp.status_code == 200
    csrf_2 = rot_resp.json()["csrf_token"]
    refresh_2 = client.cookies.get(REFRESH_COOKIE_NAME)
    assert refresh_2 and refresh_2 != refresh_1

    # Replaying old rotated token (refresh_1) detects reuse -> revokes family (401)
    replay_client = TestClient(app)
    replay_client.cookies.set(REFRESH_COOKIE_NAME, refresh_1)
    replay_client.cookies.set(CSRF_COOKIE_NAME, csrf_2)
    replay_resp = replay_client.post(
        "/api/auth/refresh",
        headers={"X-CSRF-Token": csrf_2},
    )
    assert replay_resp.status_code == 401

    # Now refresh_2 is also invalidated because entire family was revoked
    after_replay = client.post("/api/auth/refresh", headers={"X-CSRF-Token": csrf_2})
    assert after_replay.status_code == 401

    # Expired access token -> 401 on /api/auth/me
    settings = get_settings()
    expired_access = jwt.encode(
        {
            "sub": str(user_id),
            "sid": reg.json()["student"]["id"],
            "type": "access",
            "jti": "expired-jti",
            "iat": int((datetime.now(timezone.utc) - timedelta(hours=2)).timestamp()),
            "exp": int((datetime.now(timezone.utc) - timedelta(minutes=5)).timestamp()),
        },
        settings.resolved_jwt_secret,
        algorithm=settings.jwt_algorithm,
    )
    expired_client = TestClient(app)
    expired_client.cookies.set(ACCESS_COOKIE_NAME, expired_access)
    assert expired_client.get("/api/auth/me").status_code == 401

    # Inactive user rejected on login & /me
    db_user = db_session.get(User, user_id)
    assert db_user is not None
    db_user.is_active = False
    db_session.commit()
    disabled_login = client.post(
        "/api/auth/login",
        json={"email": "arjun@example.com", "password": DEFAULT_STRONG_PASSWORD},
    )
    assert disabled_login.status_code == 403


def test_unauthenticated_endpoints_rejected_and_csrf_enforced(client: TestClient) -> None:
    protected_gets = [
        "/api/auth/me",
        "/api/students/me",
        "/api/students/1",
        "/api/students/me/health",
        "/api/students/1/health",
        "/api/students/me/documents",
        "/api/students/1/documents",
        "/api/documents/1",
        "/api/applications",
        "/api/applications/1",
    ]
    for path in protected_gets:
        assert client.get(path).status_code == 401, f"Expected 401 for GET {path}"

    assert client.patch("/api/students/me", json={"state": "Telangana"}).status_code == 401
    assert (
        client.post(
            "/api/eligibility/evaluate",
            json={"student_profile": {"state": "Telangana"}},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/rescue/ask",
            json={"question": "Why is application delayed?"},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/documents/upload",
            data={"document_type": "Aadhaar"},
            files={"file": ("a.png", VALID_PNG, "image/png")},
        ).status_code
        == 401
    )

    # Cookie-authenticated mutations without matching CSRF token must fail 403
    authed_client, _ = make_authenticated_client(full_name="CSRF Student")
    no_csrf = TestClient(app)
    for k, v in authed_client.cookies.items():
        no_csrf.cookies.set(k, v)
    assert (
        no_csrf.patch("/api/students/me", json={"district": "Karimnagar"}).status_code
        == 403
    )
    assert (
        no_csrf.patch(
            "/api/students/me",
            json={"district": "Karimnagar"},
            headers={"X-CSRF-Token": "wrong-csrf-token"},
        ).status_code
        == 403
    )


def test_strict_multi_user_isolation_across_all_workspaces(
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seed_verified_scholarships(db_session)
    bc_scheme = (
        db_session.query(Scholarship)
        .filter(Scholarship.name == "Telangana ePASS Post-Matric Scholarship (BC)")
        .first()
    )
    assert bc_scheme is not None

    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    get_settings.cache_clear()
    monkeypatch.setattr(
        "app.services.gemini_vision_service.genai.Client",
        lambda **_k: type(
            "_C",
            (),
            {
                "models": type(
                    "_M",
                    (),
                    {
                        "generate_content": staticmethod(
                            lambda **_kw: type(
                                "_R",
                                (),
                                {
                                    "text": '{"document_readable": true, "name": {"value": "User A Student", "confidence": 0.96, "readable": true}, "last_four_digits": {"value": "4321", "confidence": 0.95, "readable": true}}'
                                },
                            )()
                        )
                    },
                )()
            },
        )(),
    )

    client_a, student_a = make_authenticated_client(
        full_name="User A Student",
        email="user.a@example.com",
        category="BC-B",
        annual_family_income=110000,
    )
    client_b, student_b = make_authenticated_client(
        full_name="User B Student",
        email="user.b@example.com",
        category="SC",
        annual_family_income=190000,
    )
    assert student_a["id"] != student_b["id"]

    # User A uploads a document and creates a tracker application
    doc_a = client_a.post(
        "/api/documents/upload",
        data={"document_type": "Aadhaar"},
        files={"file": ("aadhaar_a.png", VALID_PNG, "image/png")},
    )
    assert doc_a.status_code == 201
    doc_a_id = doc_a.json()["id"]

    app_a = client_a.post(
        "/api/applications",
        json={
            "scholarship_id": bc_scheme.id,
            "application_reference": "TS-USERA-2026-01",
        },
    )
    assert app_a.status_code == 201
    app_a_id = app_a.json()["id"]

    # User B sees empty documents & applications of their own
    assert client_b.get("/api/students/me/documents").json() == []
    assert client_b.get("/api/applications").json()["total"] == 0
    assert client_b.get("/api/students/me/health").json()["health_score"] == 0

    # User B CANNOT access, upload for, verify, delete, rescue, or mutate User A's records
    assert client_b.get(f"/api/students/{student_a['id']}").status_code == 403
    assert (
        client_b.patch(
            f"/api/students/{student_a['id']}", json={"district": "Hack"}
        ).status_code
        == 403
    )
    assert client_b.get(f"/api/students/{student_a['id']}/health").status_code == 403
    assert client_b.get(f"/api/students/{student_a['id']}/documents").status_code == 403
    assert client_b.get(f"/api/documents/{doc_a_id}").status_code == 403
    assert client_b.post(f"/api/documents/{doc_a_id}/verify").status_code == 403
    assert client_b.delete(f"/api/documents/{doc_a_id}").status_code == 403
    assert (
        client_b.post(
            "/api/documents/upload",
            data={"student_id": str(student_a["id"]), "document_type": "Aadhaar"},
            files={"file": ("spoof.png", VALID_PNG, "image/png")},
        ).status_code
        == 403
    )
    assert (
        client_b.post(
            "/api/rescue/ask",
            json={"student_id": student_a["id"], "question": "Read private docs"},
        ).status_code
        == 403
    )
    assert (
        client_b.post(
            "/api/rescue/ask",
            json={"application_id": app_a_id, "question": "Read private app"},
        ).status_code
        == 404
    )
    assert client_b.get(f"/api/applications?student_id={student_a['id']}").status_code == 403
    assert client_b.get(f"/api/applications/{app_a_id}").status_code == 403
    assert (
        client_b.patch(
            f"/api/applications/{app_a_id}/status",
            json={"status": "Institute verification"},
        ).status_code
        == 403
    )

    # Confirm User A's records were never altered by User B
    assert client_a.get(f"/api/documents/{doc_a_id}").status_code == 200
    assert client_a.get(f"/api/applications/{app_a_id}").json()["status"] == "Submitted"


def test_demo_account_compatibility_isolation_and_auth_rate_limit(
    client: TestClient,
    db_session: Session,
) -> None:
    # Real user registers first — receives clean empty account
    real_client, real_student = make_authenticated_client(
        full_name="Real Student",
        email="real@example.com",
        state=None,
        district=None,
        category=None,
        annual_family_income=None,
        course=None,
        current_year=None,
        institution_name=None,
    )
    assert real_student["profile_completed"] is False

    # Demo account logs into isolated is_demo=True Ananya Kotha profile
    demo_resp = client.post("/api/auth/demo-login")
    assert demo_resp.status_code == 200
    demo_body = demo_resp.json()
    assert demo_body["user"]["is_demo"] is True
    assert demo_body["student"]["full_name"] == "Ananya Kotha"
    assert demo_body["student"]["id"] != real_student["id"]

    # Demo user cannot steal or read real user's profile
    assert client.get(f"/api/students/{real_student['id']}").status_code == 403
    # Real user has zero inherited demo records
    assert real_client.get("/api/students/me/documents").json() == []
    assert real_client.get("/api/applications").json()["total"] == 0

    # Rate limit enforcement on login bursts -> 429 Retry-After
    settings = get_settings()
    for _ in range(settings.auth_rate_limit_max_attempts):
        client.post(
            "/api/auth/login",
            json={"email": "nobody@example.com", "password": "BadPassword!1"},
        )
    limited = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "BadPassword!1"},
    )
    assert limited.status_code == 429
    assert "Retry-After" in limited.headers


def test_legacy_sqlite_migration_preserves_existing_demo_data_and_links_demo_user() -> None:
    with tempfile.TemporaryDirectory() as tmpdir:
        db_file = Path(tmpdir) / "legacy_haviha.db"
        engine = create_engine(
            f"sqlite:///{db_file.as_posix()}",
            connect_args={"check_same_thread": False},
        )
        try:
            # Build pre-Phase-12 student_profiles + users tables and seed a legacy Ananya Kotha row
            with engine.begin() as conn:
                conn.execute(
                    text(
                        """
                        CREATE TABLE student_profiles (
                            id INTEGER PRIMARY KEY AUTOINCREMENT,
                            full_name VARCHAR(160) NOT NULL,
                            state VARCHAR(80) NOT NULL,
                            district VARCHAR(80) NOT NULL,
                            category VARCHAR(64) NOT NULL,
                            annual_family_income INTEGER NOT NULL,
                            course VARCHAR(120) NOT NULL,
                            current_year INTEGER NOT NULL,
                            institution_name VARCHAR(200) NOT NULL,
                            created_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
                            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL
                        )
                        """
                    )
                )
                conn.execute(
                    text(
                        """
                        INSERT INTO student_profiles (
                            id, full_name, state, district, category,
                            annual_family_income, course, current_year, institution_name
                        ) VALUES (
                            6, 'Ananya Kotha', 'Telangana', 'Hyderabad', 'BC-B',
                            120000, 'B.Tech CSE', 2, 'JNTUH Demo'
                        )
                        """
                    )
                )
                conn.execute(
                    text(
                        """
                        CREATE TABLE users (
                            id INTEGER PRIMARY KEY AUTOINCREMENT,
                            full_name VARCHAR(160) NOT NULL,
                            email VARCHAR(320) NOT NULL UNIQUE,
                            password_hash VARCHAR(255) NOT NULL,
                            is_active BOOLEAN NOT NULL DEFAULT 1,
                            is_demo BOOLEAN NOT NULL DEFAULT 0,
                            created_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
                            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL
                        )
                        """
                    )
                )

            # Run create_all + idempotent migrations twice
            Base.metadata.create_all(bind=engine)
            apply_migrations(engine)
            apply_migrations(engine)

            with Session(engine) as session:
                demo_user, demo_student = ensure_demo_account_seeded(session)
                assert demo_user.is_demo is True
                assert demo_student.id == 6
                assert demo_student.user_id == demo_user.id
                assert demo_student.profile_completed is True

                # New nullable optional column support works after table rebuild
                fresh_profile = StudentProfile(full_name="Empty New User")
                session.add(fresh_profile)
                session.commit()
                session.refresh(fresh_profile)
                assert fresh_profile.state is None
                assert fresh_profile.profile_completed is False
        finally:
            engine.dispose()
