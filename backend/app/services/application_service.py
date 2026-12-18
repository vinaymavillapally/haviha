"""Transactional database operations for applications and status events."""

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.models.application import Application, ApplicationEvent
from app.models.enums import ApplicationStatus
from app.models.scholarship import Scholarship
from app.models.student import StudentProfile
from app.schemas.application import ApplicationCreate, ApplicationStatusUpdate


def create_application(db: Session, payload: ApplicationCreate) -> Application:
    """Create a scholarship application and its initial ApplicationEvent atomically."""
    student = db.get(StudentProfile, payload.student_id)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student profile {payload.student_id} not found.",
        )

    scholarship = db.get(Scholarship, payload.scholarship_id)
    if scholarship is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Scholarship {payload.scholarship_id} not found.",
        )
    if not scholarship.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Scholarship {payload.scholarship_id} is not active.",
        )

    existing_pair = db.scalar(
        select(Application.id).where(
            Application.student_id == payload.student_id,
            Application.scholarship_id == payload.scholarship_id,
        )
    )
    if existing_pair is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An application already exists for this student and scholarship.",
        )

    existing_ref = db.scalar(
        select(Application.id).where(
            Application.application_reference == payload.application_reference
        )
    )
    if existing_ref is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An application with this reference number already exists.",
        )

    application = Application(
        student_id=payload.student_id,
        scholarship_id=payload.scholarship_id,
        application_reference=payload.application_reference,
        status=payload.status,
    )
    event_description = (
        payload.description
        or f"Application recorded with initial status '{payload.status.value}'."
    )

    try:
        db.add(application)
        db.flush()

        initial_event = ApplicationEvent(
            application_id=application.id,
            previous_status=None,
            new_status=payload.status,
            description=event_description,
        )
        db.add(initial_event)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate application or reference conflict.",
        ) from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create scholarship application.",
        ) from exc

    return get_application(db, application.id)


def list_applications(
    db: Session,
    *,
    student_id: int | None = None,
    scholarship_id: int | None = None,
    status_filter: ApplicationStatus | None = None,
    limit: int = 20,
    offset: int = 0,
) -> tuple[list[Application], int]:
    """Return a paginated, optionally filtered list of tracked applications."""
    filters = []
    if student_id is not None:
        filters.append(Application.student_id == student_id)
    if scholarship_id is not None:
        filters.append(Application.scholarship_id == scholarship_id)
    if status_filter is not None:
        filters.append(Application.status == status_filter)

    total_stmt = select(func.count(Application.id)).where(*filters)
    total = int(db.scalar(total_stmt) or 0)

    items_stmt = (
        select(Application)
        .where(*filters)
        .order_by(Application.submitted_at.desc(), Application.id.desc())
        .offset(offset)
        .limit(limit)
    )
    items = list(db.scalars(items_stmt).all())
    return items, total


def get_application(db: Session, application_id: int) -> Application:
    """Fetch an application with its ordered status events or raise 404."""
    stmt = (
        select(Application)
        .options(selectinload(Application.events))
        .where(Application.id == application_id)
    )
    application = db.scalar(stmt)
    if application is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Application {application_id} not found.",
        )
    return application


def update_application_status(
    db: Session,
    application_id: int,
    payload: ApplicationStatusUpdate,
) -> Application:
    """Update an application's stage and create an ApplicationEvent atomically."""
    application = db.get(Application, application_id)
    if application is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Application {application_id} not found.",
        )

    previous_status = application.status
    if payload.status == previous_status:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Application is already in '{previous_status.value}' status.",
        )

    description = (
        payload.description
        or f"Status changed from '{previous_status.value}' to '{payload.status.value}'."
    )

    try:
        application.status = payload.status
        event = ApplicationEvent(
            application_id=application.id,
            previous_status=previous_status,
            new_status=payload.status,
            description=description,
        )
        db.add(event)
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update application status.",
        ) from exc

    return get_application(db, application.id)
