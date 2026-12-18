"""API routes for Phase 8 Scholarship Rescue Assistant and Letter Generator."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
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
    db: Session = Depends(get_db),
) -> RescueAskResponse:
    """Provide grounded English or Telugu guidance from student, app, document, and health context."""
    return ask_rescue_assistant(db, payload)


@router.post(
    "/generate-letter",
    response_model=RescueLetterResponse,
    summary="Generate a grounded grievance or verification follow-up letter in English or Telugu",
)
def generate_rescue_letter_endpoint(
    payload: RescueLetterRequest,
    db: Session = Depends(get_db),
) -> RescueLetterResponse:
    """Draft a formal scholarship follow-up or grievance letter from verified records."""
    return generate_rescue_letter(db, payload)
