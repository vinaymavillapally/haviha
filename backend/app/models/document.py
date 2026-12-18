"""SQLAlchemy 2.0 model for student scholarship document metadata."""

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Index,
    Integer,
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
    """Metadata record for a student's supporting scholarship document."""

    __tablename__ = "documents"
    __table_args__ = (
        Index("ix_documents_student_type", "student_id", "document_type"),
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
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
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
