"""Database and verification orchestration for uploaded scholarship documents."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.document import Document
from app.models.enums import DocumentType, DocumentVerificationStatus
from app.models.student import StudentProfile
from app.services.document_validation_service import validate_extracted_document
from app.services.gemini_vision_service import (
    GeminiAnalysisError,
    GeminiConfigurationError,
    GeminiInvalidDocumentError,
    extract_document_fields_with_gemini,
)
from app.services.storage_service import (
    delete_private_file,
    read_private_file,
    validate_and_store_upload,
)

_DOC_TYPE_ALIASES: dict[str, DocumentType] = {
    doc_type.value.lower(): doc_type for doc_type in DocumentType
}


def parse_document_type(raw_type: str) -> DocumentType:
    """Normalize supported document type labels or raise 422."""
    cleaned = " ".join(raw_type.strip().split()).lower()
    matched = _DOC_TYPE_ALIASES.get(cleaned)
    if matched is None:
        supported = ", ".join(dt.value for dt in DocumentType)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Unsupported document_type '{raw_type}'. Supported types: {supported}.",
        )
    return matched


def _get_student_or_404(db: Session, student_id: int) -> StudentProfile:
    student = db.get(StudentProfile, student_id)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student profile {student_id} not found.",
        )
    return student


def _get_document_or_404(db: Session, document_id: int) -> Document:
    document = db.get(Document, document_id)
    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Document {document_id} not found.",
        )
    return document


def _run_analysis_for_document(
    db: Session,
    *,
    document: Document,
    student: StudentProfile,
    file_bytes: bytes,
    mime_type: str,
) -> None:
    """Execute Gemini extraction + deterministic validation and apply results cleanly."""
    extracted = extract_document_fields_with_gemini(
        document_type=document.document_type,
        file_bytes=file_bytes,
        mime_type=mime_type,
    )

    all_peer_docs = list(
        db.scalars(
            select(Document)
            .where(
                Document.student_id == student.id,
                Document.id != document.id,
                Document.document_type != document.document_type,
                Document.verification_status != DocumentVerificationStatus.MISSING,
            )
            .order_by(Document.uploaded_at.desc(), Document.id.desc())
        ).all()
    )
    latest_peer_by_type: dict[DocumentType, Document] = {}
    for peer in all_peer_docs:
        if peer.document_type not in latest_peer_by_type:
            latest_peer_by_type[peer.document_type] = peer
    other_docs = list(latest_peer_by_type.values())

    findings, doc_status = validate_extracted_document(
        document_type=document.document_type,
        extracted_data=extracted,
        student=student,
        other_documents=other_docs,
    )

    document.extracted_data = extracted
    document.validation_findings = findings.model_dump(mode="json")
    document.verification_status = doc_status
    document.verification_notes = findings.summary
    document.verified_at = datetime.now(timezone.utc)
    document.analysis_error = None


async def upload_and_analyze_document(
    db: Session,
    *,
    student_id: int,
    raw_document_type: str,
    upload: UploadFile,
) -> Document:
    """Store a verified file privately and run Gemini Vision + deterministic validation."""
    student = _get_student_or_404(db, student_id)
    doc_type = parse_document_type(raw_document_type)
    stored = await validate_and_store_upload(upload)

    document = Document(
        student_id=student.id,
        document_type=doc_type,
        storage_ref=stored.storage_ref,
        file_name=stored.sanitized_filename,
        mime_type=stored.mime_type,
        file_size_bytes=stored.file_size_bytes,
        verification_status=DocumentVerificationStatus.PENDING,
    )

    try:
        db.add(document)
        db.flush()
    except SQLAlchemyError as exc:
        db.rollback()
        delete_private_file(stored.storage_ref)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save document metadata.",
        ) from exc

    try:
        _run_analysis_for_document(
            db,
            document=document,
            student=student,
            file_bytes=stored.content,
            mime_type=stored.mime_type,
        )
    except GeminiConfigurationError as exc:
        document.verification_status = DocumentVerificationStatus.PENDING
        document.verification_notes = (
            "Uploaded safely; automated analysis pending Gemini configuration."
        )
        document.analysis_error = str(exc)
    except GeminiInvalidDocumentError as exc:
        document.verification_status = DocumentVerificationStatus.NEEDS_REVIEW
        document.verification_notes = (
            "Uploaded file could not be read by Gemini Vision; check format and re-upload."
        )
        document.analysis_error = str(exc)
    except GeminiAnalysisError as exc:
        # Preserve the uploaded file & DB row so verification can be retried later.
        document.verification_status = DocumentVerificationStatus.NEEDS_REVIEW
        document.verification_notes = (
            "Uploaded safely, but automated analysis failed and needs retry."
        )
        document.analysis_error = str(exc)

    try:
        db.commit()
        db.refresh(document)
    except SQLAlchemyError as exc:
        db.rollback()
        delete_private_file(stored.storage_ref)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to finalize uploaded document record.",
        ) from exc

    return document


def get_document(db: Session, document_id: int) -> Document:
    """Return a single document record or raise 404."""
    return _get_document_or_404(db, document_id)


def list_student_documents(db: Session, student_id: int) -> list[Document]:
    """Return all documents belonging to a verified student profile."""
    _get_student_or_404(db, student_id)
    stmt = (
        select(Document)
        .where(Document.student_id == student_id)
        .order_by(Document.uploaded_at.desc(), Document.id.desc())
    )
    return list(db.scalars(stmt).all())


def verify_existing_document(db: Session, document_id: int) -> Document:
    """Run or retry Gemini Vision extraction and deterministic validation on a stored file."""
    document = _get_document_or_404(db, document_id)
    student = _get_student_or_404(db, document.student_id)
    file_bytes = read_private_file(document.storage_ref)
    mime_type = document.mime_type or "application/pdf"

    try:
        _run_analysis_for_document(
            db,
            document=document,
            student=student,
            file_bytes=file_bytes,
            mime_type=mime_type,
        )
        db.commit()
        db.refresh(document)
        return document
    except GeminiAnalysisError as exc:
        if isinstance(exc, GeminiConfigurationError):
            document.verification_status = DocumentVerificationStatus.PENDING
            if document.extracted_data is None:
                document.verification_notes = (
                    "Uploaded safely; automated analysis pending Gemini configuration."
                )
        elif isinstance(exc, GeminiInvalidDocumentError):
            document.verification_status = DocumentVerificationStatus.NEEDS_REVIEW
            if document.extracted_data is None:
                document.verification_notes = (
                    "Uploaded file could not be read by Gemini Vision; check format and re-upload."
                )
        else:
            document.verification_status = DocumentVerificationStatus.NEEDS_REVIEW
            if document.extracted_data is None:
                document.verification_notes = (
                    "Uploaded safely, but automated analysis failed and needs retry."
                )
        document.analysis_error = str(exc)
        try:
            db.commit()
        except SQLAlchemyError:
            db.rollback()
        raise HTTPException(status_code=exc.http_status, detail=str(exc)) from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to persist verification results.",
        ) from exc


def delete_document(db: Session, document_id: int) -> None:
    """Delete a document database record and remove its private stored file."""
    document = _get_document_or_404(db, document_id)
    storage_ref = document.storage_ref

    try:
        db.delete(document)
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete document record.",
        ) from exc

    delete_private_file(storage_ref)
