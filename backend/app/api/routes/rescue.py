"""Authenticated API routes for Phase 8 Scholarship Rescue Assistant and Letter Generator."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import (
    assert_student_ownership,
    get_current_student,
    require_csrf_for_cookie_mutation,
)
from app.core.database import get_db
from app.models.student import StudentProfile
from app.schemas.rescue import (
    RescueAskRequest,
    RescueAskResponse,
    RescueLetterRequest,
    RescueLetterResponse,
)
from app.services.rescue_service import ask_rescue_assistant, generate_rescue_letter

router = APIRouter(prefix="/rescue", tags=["rescue"])


@router.post(
    "/ask",
    response_model=RescueAskResponse,
    summary="Explain scholarship rejection reasons, delays, and recommended actions",
)
def ask_rescue_endpoint(
    payload: RescueAskRequest,
    current_student: StudentProfile = Depends(get_current_student),
    _: None = Depends(require_csrf_for_cookie_mutation),
    db: Session = Depends(get_db),
) -> RescueAskResponse:
    """Provide grounded English or Telugu guidance strictly for the authenticated student."""
    owner_student_id = assert_student_ownership(payload.student_id, current_student)
    scoped_payload = payload.model_copy(update={"student_id": owner_student_id})
    return ask_rescue_assistant(db, scoped_payload)


@router.post(
    "/generate-letter",
    response_model=RescueLetterResponse,
    summary="Generate a grounded grievance or verification follow-up letter in English or Telugu",
)
def generate_rescue_letter_endpoint(
    payload: RescueLetterRequest,
    current_student: StudentProfile = Depends(get_current_student),
    _: None = Depends(require_csrf_for_cookie_mutation),
    db: Session = Depends(get_db),
) -> RescueLetterResponse:
    """Draft a formal scholarship letter strictly for the authenticated student."""
    owner_student_id = assert_student_ownership(payload.student_id, current_student)
    scoped_payload = payload.model_copy(update={"student_id": owner_student_id})
    return generate_rescue_letter(db, scoped_payload)
