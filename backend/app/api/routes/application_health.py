"""API route for deterministic student Application Health Reports."""

from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.health_report import ApplicationHealthReportResponse
from app.services.health_report_service import evaluate_student_application_health

router = APIRouter(tags=["application-health"])


@router.get(
    "/students/{student_id}/health",
    response_model=ApplicationHealthReportResponse,
    summary="Evaluate a student's application health score, document completeness, and correction checklist",
)
def get_student_application_health_endpoint(
    student_id: int = Path(gt=0),
    scholarship_id: int | None = Query(
        default=None,
        gt=0,
        description="Optional scholarship ID to scope documented scheme requirements.",
    ),
    db: Session = Depends(get_db),
) -> ApplicationHealthReportResponse:
    """Calculate the deterministic Application Health Report dynamically from stored records."""
    return evaluate_student_application_health(
        db,
        student_id,
        scholarship_id=scholarship_id,
    )
