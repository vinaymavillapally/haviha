"""Health check routes for service and database readiness."""

from fastapi import APIRouter, status
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.database import check_database_connection
from app.schemas.health import HealthResponse

router = APIRouter(tags=["health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Check HAVIHA backend service and SQLite database health",
)
def read_health() -> HealthResponse | JSONResponse:
    """Return service health and verify database connectivity."""
    settings = get_settings()
    db_ok = check_database_connection()

    if not db_ok:
        payload = HealthResponse(
            status="unhealthy",
            service=settings.service_name,
            database="unavailable",
        )
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=payload.model_dump(),
        )

    return HealthResponse(
        status="healthy",
        service=settings.service_name,
        database="connected",
    )
