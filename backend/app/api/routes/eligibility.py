"""Authenticated API route for deterministic scholarship eligibility evaluation."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_student, require_csrf_for_cookie_mutation
from app.core.database import get_db
from app.models.student import StudentProfile
from app.schemas.eligibility import (
    EligibilityEvaluateRequest,
    EligibilityEvaluateResponse,
)
from app.services.eligibility_service import evaluate_eligibility

router = APIRouter(prefix="/eligibility", tags=["eligibility"])


@router.post(
    "/evaluate",
    response_model=EligibilityEvaluateResponse,
    summary="Evaluate student eligibility deterministically across database scholarships",
)
def evaluate_eligibility_endpoint(
    payload: EligibilityEvaluateRequest,
    _current_student: StudentProfile = Depends(get_current_student),
    _: None = Depends(require_csrf_for_cookie_mutation),
    db: Session = Depends(get_db),
) -> EligibilityEvaluateResponse:
    """Evaluate the authenticated user's profile criteria against database scholarships."""
    return evaluate_eligibility(
        db,
        student_profile=payload.student_profile,
        selected_scholarship_id=payload.selected_scholarship_id,
    )
