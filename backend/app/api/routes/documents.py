"""Authenticated API routes for secure scholarship document upload, verification, and management."""

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Path,
    Response,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session

from app.api.deps import (
    assert_student_ownership,
    get_current_student,
    require_csrf_for_cookie_mutation,
)
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import document_rate_limiter
from app.models.student import StudentProfile
from app.schemas.document import DocumentRead
from app.services.document_service import (
    delete_document,
    get_document,
    list_student_documents,
    upload_and_analyze_document,
    verify_existing_document,
)

router = APIRouter(tags=["documents"])


def _get_owned_document_or_403(
    db: Session, document_id: int, current_student: StudentProfile
):
    document = get_document(db, document_id)
    if document.student_id != current_student.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access another student's document.",
        )
    return document


@router.post(
    "/documents/upload",
    response_model=DocumentRead,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a scholarship document and run AI extraction + validation",
)
async def upload_document_endpoint(
    document_type: str = Form(..., min_length=1, max_length=64),
    file: UploadFile = File(...),
    student_id: int | None = Form(default=None, gt=0),
    current_student: StudentProfile = Depends(get_current_student),
    _: None = Depends(require_csrf_for_cookie_mutation),
    db: Session = Depends(get_db),
) -> DocumentRead:
    """Validate and privately store an uploaded document for the authenticated student."""
    owner_student_id = assert_student_ownership(student_id, current_student)
    settings = get_settings()
    document_rate_limiter.check(
        f"document_upload:student:{owner_student_id}",
        max_attempts=settings.document_rate_limit_max_attempts,
        window_seconds=settings.document_rate_limit_window_seconds,
        detail="Too many document upload attempts. Please wait a minute and retry.",
    )
    document = await upload_and_analyze_document(
        db,
        student_id=owner_student_id,
        raw_document_type=document_type,
        upload=file,
    )
    return DocumentRead.model_validate(document)


@router.get(
    "/students/me/documents",
    response_model=list[DocumentRead],
    summary="List uploaded documents for the authenticated student profile",
)
def list_my_documents_endpoint(
    current_student: StudentProfile = Depends(get_current_student),
    db: Session = Depends(get_db),
) -> list[DocumentRead]:
    """Retrieve all documents associated with the authenticated student profile."""
    docs = list_student_documents(db, current_student.id)
    return [DocumentRead.model_validate(doc) for doc in docs]


@router.get(
    "/documents/{document_id}",
    response_model=DocumentRead,
    summary="Get document verification status and structured findings",
)
def get_document_endpoint(
    document_id: int = Path(gt=0),
    current_student: StudentProfile = Depends(get_current_student),
    db: Session = Depends(get_db),
) -> DocumentRead:
    """Retrieve an owned document record without exposing private storage paths."""
    document = _get_owned_document_or_403(db, document_id, current_student)
    return DocumentRead.model_validate(document)


@router.get(
    "/students/{student_id}/documents",
    response_model=list[DocumentRead],
    summary="List uploaded documents for the authenticated student profile",
)
def list_student_documents_endpoint(
    student_id: int = Path(gt=0),
    current_student: StudentProfile = Depends(get_current_student),
    db: Session = Depends(get_db),
) -> list[DocumentRead]:
    """Retrieve documents belonging strictly to the authenticated student."""
    owner_student_id = assert_student_ownership(student_id, current_student)
    docs = list_student_documents(db, owner_student_id)
    return [DocumentRead.model_validate(doc) for doc in docs]


@router.post(
    "/documents/{document_id}/verify",
    response_model=DocumentRead,
    summary="Run or retry Gemini Vision extraction and validation on an uploaded document",
)
def verify_document_endpoint(
    document_id: int = Path(gt=0),
    current_student: StudentProfile = Depends(get_current_student),
    _: None = Depends(require_csrf_for_cookie_mutation),
    db: Session = Depends(get_db),
) -> DocumentRead:
    """Retry or rerun verification on an owned document."""
    _get_owned_document_or_403(db, document_id, current_student)
    settings = get_settings()
    document_rate_limiter.check(
        f"document_verify:student:{current_student.id}",
        max_attempts=settings.document_rate_limit_max_attempts,
        window_seconds=settings.document_rate_limit_window_seconds,
        detail="Too many document verification attempts. Please wait a minute and retry.",
    )
    document = verify_existing_document(db, document_id)
    return DocumentRead.model_validate(document)


@router.delete(
    "/documents/{document_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a document record and its private stored file",
)
def delete_document_endpoint(
    document_id: int = Path(gt=0),
    current_student: StudentProfile = Depends(get_current_student),
    _: None = Depends(require_csrf_for_cookie_mutation),
    db: Session = Depends(get_db),
) -> Response:
    """Delete an owned document record and safely remove its file from private storage."""
    _get_owned_document_or_403(db, document_id, current_student)
    delete_document(db, document_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
