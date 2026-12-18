"""Pydantic v2 response schema for backend health checks."""

from typing import Literal

from pydantic import BaseModel, ConfigDict


class HealthResponse(BaseModel):
    """Structured response payload for GET /api/health."""

    model_config = ConfigDict(from_attributes=True)

    status: Literal["healthy", "unhealthy"]
    service: str
    database: Literal["connected", "unavailable"]
