"""Authenticated API routes for deterministic student Application Health Reports."""

from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.api.deps import assert_student_ownership, get_current_student
from app.core.database import get_db
from app.models.student import StudentProfile
from app.schemas.health_report import ApplicationHealthReportResponse
from app.services.health_report_service import evaluate_student_application_health

router = APIRouter(tags=["application-health"])


@router.get(
    "/students/me/health",
    response_model=ApplicationHealthReportResponse,
    summary="Evaluate the authenticated student's application health score and checklist",
)
def get_my_application_health_endpoint(
    scholarship_id: int | None = Query(
        default=None,
        gt=0,
        description="Optional scholarship ID to scope documented scheme requirements.",
    ),
    current_student: StudentProfile = Depends(get_current_student),
    db: Session = Depends(get_db),
) -> ApplicationHealthReportResponse:
    """Calculate the deterministic Application Health Report for the current student."""
    return evaluate_student_application_health(
        db,
        current_student.id,
        scholarship_id=scholarship_id,
    )


@router.get(
    "/students/{student_id}/health",
    response_model=ApplicationHealthReportResponse,
    summary="Evaluate the authenticated student's application health score and checklist",
)
def get_student_application_health_endpoint(
    student_id: int = Path(gt=0),
    scholarship_id: int | None = Query(
        default=None,
        gt=0,
        description="Optional scholarship ID to scope documented scheme requirements.",
    ),
    current_student: StudentProfile = Depends(get_current_student),
    db: Session = Depends(get_db),
) -> ApplicationHealthReportResponse:
    """Calculate the Application Health Report after verifying student ownership."""
    owner_student_id = assert_student_ownership(student_id, current_student)
    return evaluate_student_application_health(
        db,
        owner_student_id,
        scholarship_id=scholarship_id,
    )
