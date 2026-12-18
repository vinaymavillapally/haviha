"""Tests for health check endpoint and CORS behavior."""

from fastapi.testclient import TestClient
import pytest


def test_health_returns_healthy_and_cors_header(client: TestClient) -> None:
    response = client.get("/api/health", headers={"Origin": "http://localhost:3000"})

    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:3000"
    assert response.json() == {
        "status": "healthy",
        "service": "haviha-backend",
        "database": "connected",
    }


def test_health_returns_503_when_database_unavailable(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        "app.api.routes.health.check_database_connection",
        lambda: False,
    )

    response = client.get("/api/health")

    assert response.status_code == 503
    assert response.json() == {
        "status": "unhealthy",
        "service": "haviha-backend",
        "database": "unavailable",
    }
