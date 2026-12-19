"""Tests for security hardening: demo defaults, JWT strength, rate limits, proxy IP, headers, CORS."""

from __future__ import annotations

import secrets
from types import SimpleNamespace

from fastapi.testclient import TestClient
import pytest

from app.core.config import Settings, get_settings, validate_jwt_secret_strength
from app.core.security import (
    SlidingWindowRateLimiter,
    resolve_client_ip,
)
from app.main import create_app
from tests.auth_helpers import make_authenticated_client

VALID_PNG = (
    b"\x89PNG\r\n\x1a\n"
    b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    b"\x00\x00\x00\x00IEND\xaeB`\x82"
)


def test_demo_login_disabled_by_default_in_production_and_enabled_in_dev(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Local dev/test default remains enabled
    dev_settings = Settings(environment="development", enable_demo_account=None)
    assert dev_settings.resolved_enable_demo_account is True
    assert client.post("/api/auth/demo-login").status_code == 200

    # Production default disables demo login unless explicitly opted in
    prod_settings = Settings(environment="production", enable_demo_account=None)
    assert prod_settings.resolved_enable_demo_account is False

    # Explicit override still honored
    prod_opt_in = Settings(environment="production", enable_demo_account=True)
    assert prod_opt_in.resolved_enable_demo_account is True

    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.delenv("ENABLE_DEMO_ACCOUNT", raising=False)
    monkeypatch.setenv("JWT_SECRET_KEY", secrets.token_urlsafe(48))
    get_settings.cache_clear()
    assert client.post("/api/auth/demo-login").status_code == 403


def test_production_jwt_secret_strength_validation(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    with pytest.raises(RuntimeError, match="at least 32"):
        validate_jwt_secret_strength("too-short-secret")

    with pytest.raises(RuntimeError, match="weak or placeholder"):
        validate_jwt_secret_strength("this-is-my-dev-secret-value-1234567890")

    with pytest.raises(RuntimeError, match="insufficient character diversity"):
        validate_jwt_secret_strength("a" * 48)

    strong = secrets.token_urlsafe(48)
    assert validate_jwt_secret_strength(strong) == strong

    # create_app fails fast in production when JWT_SECRET_KEY is weak
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("JWT_SECRET_KEY", "short-weak-key")
    get_settings.cache_clear()
    with pytest.raises(RuntimeError):
        create_app()


def test_security_response_headers_and_restricted_cors(client: TestClient) -> None:
    resp = client.get("/api/health", headers={"Origin": "http://localhost:3000"})
    assert resp.status_code == 200
    assert resp.headers["x-content-type-options"] == "nosniff"
    assert resp.headers["x-frame-options"] == "DENY"
    assert resp.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert resp.headers["permissions-policy"] == "camera=(), microphone=(), geolocation=()"
    assert resp.headers["x-permitted-cross-domain-policies"] == "none"
    assert "frame-ancestors 'none'" in resp.headers["content-security-policy"]
    assert "strict-transport-security" not in resp.headers  # dev HTTP

    # Preflight allowed method/header
    preflight_ok = client.options(
        "/api/students/me",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "PATCH",
            "Access-Control-Request-Headers": "Content-Type, X-CSRF-Token",
        },
    )
    assert preflight_ok.status_code == 200
    allow_methods = preflight_ok.headers.get("access-control-allow-methods", "")
    assert "PATCH" in allow_methods
    assert "*" not in allow_methods
    allow_headers = preflight_ok.headers.get("access-control-allow-headers", "").lower()
    assert "x-csrf-token" in allow_headers
    assert "*" not in allow_headers

    # Preflight disallowed method/header
    preflight_bad = client.options(
        "/api/students/me",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "PUT",
            "Access-Control-Request-Headers": "X-Unexpected-Header",
        },
    )
    assert preflight_bad.status_code == 400


def test_production_hsts_and_disabled_docs(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("JWT_SECRET_KEY", secrets.token_urlsafe(48))
    get_settings.cache_clear()
    prod_app = create_app()
    assert prod_app.docs_url is None
    assert prod_app.redoc_url is None
    assert prod_app.openapi_url is None

    with TestClient(prod_app) as prod_client:
        health = prod_client.get("/api/health")
        assert health.status_code == 200
        assert "max-age=31536000" in health.headers["strict-transport-security"]
        assert prod_client.get("/docs").status_code == 404
        assert prod_client.get("/openapi.json").status_code == 404


def test_x_forwarded_for_anti_spoofing() -> None:
    def _fake_request(peer_ip: str, xff_values: list[str]):
        headers = SimpleNamespace(
            getlist=lambda name: xff_values if name.lower() == "x-forwarded-for" else []
        )
        return SimpleNamespace(
            client=SimpleNamespace(host=peer_ip),
            headers=headers,
        )

    # Default: ignore X-Forwarded-For completely
    no_trust = Settings(trust_proxy_headers=False)
    assert resolve_client_ip(_fake_request("203.0.113.5", ["1.2.3.4"]), settings=no_trust) == "203.0.113.5"

    # Trusted proxy with 1 hop uses rightmost IP, ignoring attacker-spoofed leftmost IP
    one_hop = Settings(trust_proxy_headers=True, trusted_proxy_hops=1)
    assert (
        resolve_client_ip(
            _fake_request("10.0.0.1", ["198.51.100.99, 192.0.2.42"]),
            settings=one_hop,
        )
        == "192.0.2.42"
    )

    # Invalid spoofed value falls back to peer IP
    assert (
        resolve_client_ip(
            _fake_request("10.0.0.1", ["not-an-ip"]),
            settings=one_hop,
        )
        == "10.0.0.1"
    )

    # Only trust X-Forwarded-For if peer matches trusted_proxy_ips
    pinned_proxy = Settings(
        trust_proxy_headers=True,
        trusted_proxy_hops=1,
        trusted_proxy_ips=["10.0.0.0/8"],
    )
    assert (
        resolve_client_ip(
            _fake_request("198.51.100.7", ["192.0.2.42"]),
            settings=pinned_proxy,
        )
        == "198.51.100.7"
    )
    assert (
        resolve_client_ip(
            _fake_request("10.1.2.3", ["198.51.100.99, 192.0.2.42"]),
            settings=pinned_proxy,
        )
        == "192.0.2.42"
    )


def test_rate_limiter_automatic_cleanup_and_max_keys(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake_now = 100.0
    monkeypatch.setattr("app.core.security.time.monotonic", lambda: fake_now)
    limiter = SlidingWindowRateLimiter()

    limiter.check("old-1", max_attempts=5, window_seconds=10, cleanup_interval_seconds=5, max_keys=10)
    limiter.check("old-2", max_attempts=5, window_seconds=10, cleanup_interval_seconds=5, max_keys=10)
    assert limiter.tracked_key_count == 2

    # Advance past expiry + cleanup interval -> automatic pruning removes stale keys
    fake_now = 120.0
    limiter.check("fresh", max_attempts=5, window_seconds=10, cleanup_interval_seconds=5, max_keys=10)
    assert limiter.tracked_key_count == 1

    # Hard cap eviction prevents unbounded growth
    for i in range(6):
        limiter.check(f"k-{i}", max_attempts=5, window_seconds=60, cleanup_interval_seconds=600, max_keys=4)
    assert limiter.tracked_key_count <= 4


def test_gemini_endpoint_rate_limiting(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DOCUMENT_RATE_LIMIT_MAX_ATTEMPTS", "2")
    monkeypatch.setenv("RESCUE_RATE_LIMIT_MAX_ATTEMPTS", "2")
    get_settings.cache_clear()

    auth_client, student = make_authenticated_client(email="ratelimit@example.com")

    # Document upload rate limit (2 allowed, 3rd returns 429)
    doc_id = None
    for idx in range(2):
        r = auth_client.post(
            "/api/documents/upload",
            data={"document_type": "Aadhaar"},
            files={"file": (f"doc_{idx}.png", VALID_PNG, "image/png")},
        )
        assert r.status_code == 201
        doc_id = r.json()["id"]

    blocked_upload = auth_client.post(
        "/api/documents/upload",
        data={"document_type": "Aadhaar"},
        files={"file": ("doc_3.png", VALID_PNG, "image/png")},
    )
    assert blocked_upload.status_code == 429
    assert "Retry-After" in blocked_upload.headers

    # Document verify rate limit (independent action bucket, 2 allowed, 3rd 429)
    assert doc_id is not None
    for _ in range(2):
        rv = auth_client.post(f"/api/documents/{doc_id}/verify")
        assert rv.status_code == 503  # Gemini not configured in tests
    blocked_verify = auth_client.post(f"/api/documents/{doc_id}/verify")
    assert blocked_verify.status_code == 429

    # Rescue ask rate limit
    for _ in range(2):
        ra = auth_client.post(
            "/api/rescue/ask",
            json={
                "student_id": student["id"],
                "question": "Why is my verification pending?",
                "preferred_language": "English",
            },
        )
        assert ra.status_code == 200
    blocked_ask = auth_client.post(
        "/api/rescue/ask",
        json={
            "student_id": student["id"],
            "question": "Why is my verification pending?",
            "preferred_language": "English",
        },
    )
    assert blocked_ask.status_code == 429

    # Rescue generate-letter rate limit
    for _ in range(2):
        rl = auth_client.post(
            "/api/rescue/generate-letter",
            json={
                "student_id": student["id"],
                "letter_type": "department_verification_follow_up",
                "preferred_language": "English",
            },
        )
        assert rl.status_code == 200
    blocked_letter = auth_client.post(
        "/api/rescue/generate-letter",
        json={
            "student_id": student["id"],
            "letter_type": "department_verification_follow_up",
            "preferred_language": "English",
        },
    )
    assert blocked_letter.status_code == 429
