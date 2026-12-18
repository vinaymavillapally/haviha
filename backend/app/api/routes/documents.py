"""API routes for secure scholarship document upload, verification, and management."""

from fastapi import APIRouter, Depends, File, Form, Path, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.document import DocumentRead
from app.services.document_service import (
    delete_document,
    get_document,
    list_student_documents,
    upload_and_analyze_document,
    verify_existing_document,
)

router = APIRouter(tags=["documents"])


@router.post(
    "/documents/upload",
    response_model=DocumentRead,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a scholarship document and run AI extraction + validation",
)
async def upload_document_endpoint(
    student_id: int = Form(..., gt=0),
    document_type: str = Form(..., min_length=1, max_length=64),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> DocumentRead:
    """Validate and privately store an uploaded document, then analyze it."""
    document = await upload_and_analyze_document(
        db,
        student_id=student_id,
        raw_document_type=document_type,
        upload=file,
    )
    return DocumentRead.model_validate(document)


@router.get(
    "/documents/{document_id}",
    response_model=DocumentRead,
    summary="Get document verification status and structured findings",
)
def get_document_endpoint(
    document_id: int = Path(gt=0),
    db: Session = Depends(get_db),
) -> DocumentRead:
    """Retrieve a single document record without exposing private storage paths."""
    document = get_document(db, document_id)
    return DocumentRead.model_validate(document)


@router.get(
    "/students/{student_id}/documents",
    response_model=list[DocumentRead],
    summary="List uploaded documents for a student profile",
)
def list_student_documents_endpoint(
    student_id: int = Path(gt=0),
    db: Session = Depends(get_db),
) -> list[DocumentRead]:
    """Retrieve all documents associated with a student profile."""
    docs = list_student_documents(db, student_id)
    return [DocumentRead.model_validate(doc) for doc in docs]


@router.post(
    "/documents/{document_id}/verify",
    response_model=DocumentRead,
    summary="Run or retry Gemini Vision extraction and validation on an uploaded document",
)
def verify_document_endpoint(
    document_id: int = Path(gt=0),
    db: Session = Depends(get_db),
) -> DocumentRead:
    """Retry or rerun verification on a previously uploaded document."""
    document = verify_existing_document(db, document_id)
    return DocumentRead.model_validate(document)


@router.delete(
    "/documents/{document_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a document record and its private stored file",
)
def delete_document_endpoint(
    document_id: int = Path(gt=0),
    db: Session = Depends(get_db),
) -> Response:
    """Delete a document record and safely remove its file from private storage."""
    delete_document(db, document_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
