"""Pydantic v2 schemas package."""

from app.schemas.application import (
    ApplicationCreate,
    ApplicationDetailRead,
    ApplicationEventRead,
    ApplicationListResponse,
    ApplicationRead,
    ApplicationStatusUpdate,
    ApplicationUpdate,
)
from app.schemas.document import DocumentCreate, DocumentRead, DocumentUpdate
from app.schemas.health import HealthResponse
from app.schemas.scholarship import (
    ScholarshipCreate,
    ScholarshipListResponse,
    ScholarshipRead,
    ScholarshipUpdate,
)
from app.schemas.student import (
    StudentProfileCreate,
    StudentProfileRead,
    StudentProfileUpdate,
)

__all__ = [
    "ApplicationCreate",
    "ApplicationDetailRead",
    "ApplicationEventRead",
    "ApplicationListResponse",
    "ApplicationRead",
    "ApplicationStatusUpdate",
    "ApplicationUpdate",
    "DocumentCreate",
    "DocumentRead",
    "DocumentUpdate",
    "HealthResponse",
    "ScholarshipCreate",
    "ScholarshipListResponse",
    "ScholarshipRead",
    "ScholarshipUpdate",
    "StudentProfileCreate",
    "StudentProfileRead",
    "StudentProfileUpdate",
]
