"""Pydantic v2 schemas for document metadata creation, updates, and responses."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.enums import DocumentType, DocumentVerificationStatus

_NON_NULLABLE_UPDATE_FIELDS = frozenset(
    {"document_type", "file_name", "verification_status"}
)


class DocumentCreate(BaseModel):
    """Schema for recording document metadata for a student profile."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    student_id: int = Field(gt=0)
    document_type: DocumentType
    file_name: str = Field(min_length=1, max_length=255)
    verification_status: DocumentVerificationStatus = DocumentVerificationStatus.PENDING
    verification_notes: str | None = Field(default=None, max_length=2000)


class DocumentUpdate(BaseModel):
    """Schema for updating stored document metadata."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    document_type: DocumentType | None = None
    file_name: str | None = Field(default=None, min_length=1, max_length=255)
    verification_status: DocumentVerificationStatus | None = None
    verification_notes: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def validate_non_null_updates(self) -> "DocumentUpdate":
        """Reject explicit null values for required document columns."""
        for field_name in self.model_fields_set:
            if field_name in _NON_NULLABLE_UPDATE_FIELDS and getattr(self, field_name) is None:
                raise ValueError(f"Field '{field_name}' cannot be null.")
        return self


class DocumentRead(BaseModel):
    """API response schema for a document metadata record."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    student_id: int
    document_type: DocumentType
    file_name: str
    verification_status: DocumentVerificationStatus
    verification_notes: str | None
    uploaded_at: datetime
    updated_at: datetime
