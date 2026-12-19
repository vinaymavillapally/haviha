"""Transactional database operations and tracker progress for scholarship applications."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.models.application import Application, ApplicationEvent
from app.models.enums import ApplicationStatus
from app.models.scholarship import Scholarship
from app.models.student import StudentProfile
from app.schemas.application import (
    ApplicationCreate,
    ApplicationDelayIndicator,
    ApplicationDetailRead,
    ApplicationEventRead,
    ApplicationProgressSummary,
    ApplicationRead,
    ApplicationScholarshipSummary,
    ApplicationStatusUpdate,
)

PIPELINE_STAGES: tuple[ApplicationStatus, ...] = (
    ApplicationStatus.SUBMITTED,
    ApplicationStatus.INSTITUTE_VERIFICATION,
    ApplicationStatus.DEPARTMENT_VERIFICATION,
    ApplicationStatus.APPROVED,
    ApplicationStatus.DISBURSED,
)

# Valid forward lifecycle transitions for HAVIHA internal application tracking.
ALLOWED_STATUS_TRANSITIONS: dict[ApplicationStatus, frozenset[ApplicationStatus]] = {
    ApplicationStatus.SUBMITTED: frozenset(
        {
            ApplicationStatus.INSTITUTE_VERIFICATION,
            ApplicationStatus.DEPARTMENT_VERIFICATION,
            ApplicationStatus.APPROVED,
            ApplicationStatus.REJECTED,
        }
    ),
    ApplicationStatus.INSTITUTE_VERIFICATION: frozenset(
        {
            ApplicationStatus.DEPARTMENT_VERIFICATION,
            ApplicationStatus.APPROVED,
            ApplicationStatus.REJECTED,
        }
    ),
    ApplicationStatus.DEPARTMENT_VERIFICATION: frozenset(
        {
            ApplicationStatus.APPROVED,
            ApplicationStatus.REJECTED,
        }
    ),
    ApplicationStatus.APPROVED: frozenset(
        {
            ApplicationStatus.DISBURSED,
            ApplicationStatus.REJECTED,
        }
    ),
    ApplicationStatus.DISBURSED: frozenset(),
    ApplicationStatus.REJECTED: frozenset(),
}

_TRACKING_SCOPE_NOTE = (
    "Internal HAVIHA tracker record only; status changes do not reflect or submit live "
    "updates on the official Telangana ePASS portal."
)


def _ensure_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def build_application_progress(
    application: Application,
    *,
    now: datetime | None = None,
) -> ApplicationProgressSummary:
    """Compute stage progress and non-arbitrary elapsed time from stored timestamps."""
    ref_now = _ensure_utc(now or datetime.now(timezone.utc))
    current = application.status

    latest_event_dt = (
        application.events[-1].created_at if application.events else application.updated_at
    )
    last_updated = _ensure_utc(latest_event_dt or application.updated_at)
    submitted_utc = _ensure_utc(application.submitted_at)

    elapsed_submission = max(0, (ref_now - submitted_utc).days)
    elapsed_stage = max(0, (ref_now - last_updated).days)

    if current == ApplicationStatus.REJECTED:
        reached = {
            st
            for ev in application.events
            for st in (ev.previous_status, ev.new_status)
            if st in PIPELINE_STAGES
        }
        completed = [stage for stage in PIPELINE_STAGES if stage in reached]
        remaining: list[ApplicationStatus] = []
        is_terminal = True
        delay = ApplicationDelayIndicator(
            status="rejected",
            is_sla_available=False,
            is_delayed=None,
            elapsed_days_since_submission=elapsed_submission,
            elapsed_days_in_current_stage=elapsed_stage,
            message=(
                f"Application marked Rejected in HAVIHA ({elapsed_stage} day(s) since status update; "
                f"{elapsed_submission} day(s) since submission)."
            ),
        )
    elif current == ApplicationStatus.DISBURSED:
        completed = list(PIPELINE_STAGES)
        remaining = []
        is_terminal = True
        delay = ApplicationDelayIndicator(
            status="completed",
            is_sla_available=False,
            is_delayed=False,
            elapsed_days_since_submission=elapsed_submission,
            elapsed_days_in_current_stage=elapsed_stage,
            message=(
                f"Application marked Disbursed in HAVIHA ({elapsed_submission} day(s) after submission)."
            ),
        )
    else:
        idx = PIPELINE_STAGES.index(current)
        completed = list(PIPELINE_STAGES[:idx])
        remaining = list(PIPELINE_STAGES[idx + 1 :])
        is_terminal = False
        if current == ApplicationStatus.APPROVED:
            delay_status = "approved"
            msg = (
                f"In 'Approved' stage for {elapsed_stage} day(s) ({elapsed_submission} day(s) since "
                f"submission), awaiting disbursement. Official disbursement SLA is not stored in HAVIHA."
            )
        else:
            delay_status = "sla_unavailable"
            msg = (
                f"In '{current.value}' for {elapsed_stage} day(s) ({elapsed_submission} day(s) since "
                f"submission). Official Telangana ePASS processing SLAs are not stored in HAVIHA, "
                f"so overdue status cannot be asserted."
            )
        delay = ApplicationDelayIndicator(
            status=delay_status,
            is_sla_available=False,
            is_delayed=None,
            elapsed_days_since_submission=elapsed_submission,
            elapsed_days_in_current_stage=elapsed_stage,
            message=msg,
        )

    return ApplicationProgressSummary(
        current_stage=current,
        completed_stages=completed,
        remaining_stages=remaining,
        pipeline_stages=list(PIPELINE_STAGES),
        is_terminal=is_terminal,
        last_updated_at=last_updated,
        delay_indicator=delay,
        tracking_scope_note=_TRACKING_SCOPE_NOTE,
    )


def serialize_application_read(application: Application) -> ApplicationRead:
    """Serialize an Application ORM instance into ApplicationRead with scholarship & progress."""
    progress = build_application_progress(application)
    return ApplicationRead(
        id=application.id,
        student_id=application.student_id,
        scholarship_id=application.scholarship_id,
        application_reference=application.application_reference,
        status=application.status,
        submitted_at=application.submitted_at,
        updated_at=application.updated_at,
        latest_update=progress.last_updated_at,
        scholarship=ApplicationScholarshipSummary.model_validate(application.scholarship),
        progress=progress,
    )


def serialize_application_detail(application: Application) -> ApplicationDetailRead:
    """Serialize an Application ORM instance with full chronological events."""
    base = serialize_application_read(application)
    return ApplicationDetailRead(
        **base.model_dump(),
        events=[ApplicationEventRead.model_validate(ev) for ev in application.events],
    )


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
        .options(
            selectinload(Application.scholarship),
            selectinload(Application.events),
        )
        .where(*filters)
        .order_by(Application.submitted_at.desc(), Application.id.desc())
        .offset(offset)
        .limit(limit)
    )
    items = list(db.scalars(items_stmt).all())
    return items, total


def get_application(
    db: Session,
    application_id: int,
    *,
    student_id: int | None = None,
) -> Application:
    """Fetch an application with scholarship and events, verifying optional student ownership."""
    stmt = (
        select(Application)
        .options(
            selectinload(Application.scholarship),
            selectinload(Application.events),
        )
        .execution_options(populate_existing=True)
        .where(Application.id == application_id)
    )
    application = db.scalar(stmt)
    if application is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Application {application_id} not found.",
        )
    if student_id is not None and application.student_id != student_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Application {application_id} not found for student {student_id}.",
        )
    return application


def update_application_status(
    db: Session,
    application_id: int,
    payload: ApplicationStatusUpdate,
    *,
    student_id: int | None = None,
) -> Application:
    """Validate transition, update stage, and create ApplicationEvent atomically."""
    application = db.get(Application, application_id)
    if application is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Application {application_id} not found.",
        )
    if student_id is not None and application.student_id != student_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Application {application_id} not found for student {student_id}.",
        )

    previous_status = application.status
    if payload.status == previous_status:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Application is already in '{previous_status.value}' status.",
        )

    allowed_next = ALLOWED_STATUS_TRANSITIONS.get(previous_status, frozenset())
    if payload.status not in allowed_next:
        allowed_labels = ", ".join(s.value for s in sorted(allowed_next, key=lambda x: x.value))
        hint = (
            f" Allowed next stages: {allowed_labels}."
            if allowed_labels
            else " This stage is terminal and cannot transition further."
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Invalid status transition from '{previous_status.value}' to "
                f"'{payload.status.value}'.{hint}"
            ),
        )

    description = (
        payload.description
        or f"Status changed from '{previous_status.value}' to '{payload.status.value}'."
    )

    try:
        application.status = payload.status
        application.updated_at = datetime.now(timezone.utc)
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
