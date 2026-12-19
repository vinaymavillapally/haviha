"""Authenticated API routes for scholarship applications and status history tracking."""

from fastapi import APIRouter, Depends, HTTPException, Path, Query, status
from sqlalchemy.orm import Session

from app.api.deps import (
    assert_student_ownership,
    get_current_student,
    require_csrf_for_cookie_mutation,
)
from app.core.database import get_db
from app.models.enums import ApplicationStatus
from app.models.student import StudentProfile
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
    current_student: StudentProfile = Depends(get_current_student),
    _: None = Depends(require_csrf_for_cookie_mutation),
    db: Session = Depends(get_db),
) -> ApplicationDetailRead:
    """Create an application scoped strictly to the authenticated student."""
    owner_student_id = assert_student_ownership(payload.student_id, current_student)
    scoped_payload = payload.model_copy(update={"student_id": owner_student_id})
    application = create_application(db, scoped_payload)
    return serialize_application_detail(application)


@router.get(
    "",
    response_model=ApplicationListResponse,
    summary="List tracked scholarship applications for the authenticated student",
)
def list_applications_endpoint(
    student_id: int | None = Query(default=None, gt=0),
    scholarship_id: int | None = Query(default=None, gt=0),
    status_filter: ApplicationStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_student: StudentProfile = Depends(get_current_student),
    db: Session = Depends(get_db),
) -> ApplicationListResponse:
    """Return paginated applications strictly for the authenticated student."""
    owner_student_id = assert_student_ownership(student_id, current_student)
    items, total = list_applications(
        db,
        student_id=owner_student_id,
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
        description="Optional student ID checked against the authenticated user.",
    ),
    current_student: StudentProfile = Depends(get_current_student),
    db: Session = Depends(get_db),
) -> ApplicationDetailRead:
    """Retrieve an owned tracked application with scholarship summary, progress, and events."""
    owner_student_id = assert_student_ownership(student_id, current_student)
    application = get_application(db, application_id)
    if application.student_id != owner_student_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access another student's application.",
        )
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
        description="Optional student ID checked against the authenticated user.",
    ),
    current_student: StudentProfile = Depends(get_current_student),
    _: None = Depends(require_csrf_for_cookie_mutation),
    db: Session = Depends(get_db),
) -> ApplicationDetailRead:
    """Update an owned application status and persist an ApplicationEvent in one transaction."""
    owner_student_id = assert_student_ownership(student_id, current_student)
    existing = get_application(db, application_id)
    if existing.student_id != owner_student_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to modify another student's application.",
        )
    application = update_application_status(
        db,
        application_id,
        payload,
        student_id=owner_student_id,
    )
    return serialize_application_detail(application)
