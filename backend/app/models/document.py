"""SQLAlchemy 2.0 model for student scholarship documents and verification results."""

from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import DocumentType, DocumentVerificationStatus

if TYPE_CHECKING:
    from app.models.student import StudentProfile


class Document(Base):
    """Uploaded document metadata, extracted JSON, and deterministic findings."""

    __tablename__ = "documents"
    __table_args__ = (
        Index("ix_documents_student_type", "student_id", "document_type"),
        CheckConstraint(
            "file_size_bytes IS NULL OR file_size_bytes >= 0",
            name="ck_documents_file_size_non_negative",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("student_profiles.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    document_type: Mapped[DocumentType] = mapped_column(
        SAEnum(
            DocumentType,
            values_callable=lambda enum_cls: [item.value for item in enum_cls],
            native_enum=False,
            length=48,
        ),
        nullable=False,
        index=True,
    )
    storage_ref: Mapped[str | None] = mapped_column(
        String(255), nullable=True, unique=True
    )
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    file_size_bytes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    verification_status: Mapped[DocumentVerificationStatus] = mapped_column(
        SAEnum(
            DocumentVerificationStatus,
            values_callable=lambda enum_cls: [item.value for item in enum_cls],
            native_enum=False,
            length=32,
        ),
        nullable=False,
        default=DocumentVerificationStatus.PENDING,
        index=True,
    )
    verification_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    extracted_data: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    validation_findings: Mapped[dict[str, Any] | None] = mapped_column(
        JSON, nullable=True
    )
    verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    analysis_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    student: Mapped["StudentProfile"] = relationship(back_populates="documents")
