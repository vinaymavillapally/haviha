"""API routes for scholarship applications and status history tracking."""

from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.enums import ApplicationStatus
from app.schemas.application import (
    ApplicationCreate,
    ApplicationDetailRead,
    ApplicationListResponse,
    ApplicationStatusUpdate,
)
from app.services.application_service import (
    create_application,
    get_application,
    list_applications,
    serialize_application_detail,
    serialize_application_read,
    update_application_status,
)

router = APIRouter(prefix="/applications", tags=["applications"])


@router.post(
    "",
    response_model=ApplicationDetailRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a tracked scholarship application",
)
def create_application_endpoint(
    payload: ApplicationCreate,
    db: Session = Depends(get_db),
) -> ApplicationDetailRead:
    """Create an application and record its initial timeline event."""
    application = create_application(db, payload)
    return serialize_application_detail(application)


@router.get(
    "",
    response_model=ApplicationListResponse,
    summary="List tracked scholarship applications with scholarship details and progress",
)
def list_applications_endpoint(
    student_id: int | None = Query(default=None, gt=0),
    scholarship_id: int | None = Query(default=None, gt=0),
    status_filter: ApplicationStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> ApplicationListResponse:
    """Return paginated applications filtered by student, scholarship, or stage."""
    items, total = list_applications(
        db,
        student_id=student_id,
        scholarship_id=scholarship_id,
        status_filter=status_filter,
        limit=limit,
        offset=offset,
    )
    return ApplicationListResponse(
        items=[serialize_application_read(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/{application_id}",
    response_model=ApplicationDetailRead,
    summary="Get application details, tracker progress, and chronological event history",
)
def get_application_endpoint(
    application_id: int = Path(gt=0),
    student_id: int | None = Query(
        default=None,
        gt=0,
        description="Optional student ID to enforce ownership verification.",
    ),
    db: Session = Depends(get_db),
) -> ApplicationDetailRead:
    """Retrieve a tracked application with scholarship summary, progress, and events."""
    application = get_application(db, application_id, student_id=student_id)
    return serialize_application_detail(application)


@router.patch(
    "/{application_id}/status",
    response_model=ApplicationDetailRead,
    summary="Validate stage transition, update application status, and log an ApplicationEvent",
)
def update_application_status_endpoint(
    payload: ApplicationStatusUpdate,
    application_id: int = Path(gt=0),
    student_id: int | None = Query(
        default=None,
        gt=0,
        description="Optional student ID to enforce ownership verification.",
    ),
    db: Session = Depends(get_db),
) -> ApplicationDetailRead:
    """Update an application status and persist an ApplicationEvent in one transaction."""
    application = update_application_status(
        db,
        application_id,
        payload,
        student_id=student_id,
    )
    return serialize_application_detail(application)
