"""Pydantic v2 schemas for document uploads, structured extraction, and validation."""

from datetime import datetime
import re
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.enums import DocumentType, DocumentVerificationStatus

_NON_NULLABLE_UPDATE_FIELDS = frozenset(
    {"document_type", "file_name", "verification_status"}
)

FindingClassification = Literal[
    "verified",
    "mismatch",
    "missing_information",
    "needs_review",
]


def _mask_digits_keep_last_four(raw: str | int | None) -> str | None:
    if raw is None:
        return None
    text = str(raw).strip()
    if not text:
        return None
    digits = re.sub(r"\D", "", text)
    if len(digits) >= 4:
        return f"XXXX-{digits[-4:]}"
    return text


def _extract_last_four_only(raw: str | int | None) -> str | None:
    if raw is None:
        return None
    digits = re.sub(r"\D", "", str(raw))
    if len(digits) >= 4:
        return digits[-4:]
    cleaned = str(raw).strip()
    return cleaned or None


class ExtractedField(BaseModel):
    """Single extracted field with model confidence and readability metadata."""

    model_config = ConfigDict(extra="forbid")

    value: str | int | float | None = None
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    readable: bool = False


class AadhaarExtraction(BaseModel):
    """Structured extraction schema for an Aadhaar document."""

    model_config = ConfigDict(extra="forbid")

    document_readable: bool = True
    readability_notes: str | None = None
    name: ExtractedField = Field(default_factory=ExtractedField)
    date_of_birth: ExtractedField = Field(default_factory=ExtractedField)
    last_four_digits: ExtractedField = Field(default_factory=ExtractedField)
    address: ExtractedField = Field(default_factory=ExtractedField)

    @field_validator("last_four_digits", mode="after")
    @classmethod
    def enforce_last_four_digits_only(cls, field: ExtractedField) -> ExtractedField:
        """Ensure only the last four Aadhaar digits are ever retained."""
        if field.value is not None:
            field.value = _extract_last_four_only(field.value)
        return field


class IncomeCertificateExtraction(BaseModel):
    """Structured extraction schema for an Income Certificate."""

    model_config = ConfigDict(extra="forbid")

    document_readable: bool = True
    readability_notes: str | None = None
    student_or_parent_name: ExtractedField = Field(default_factory=ExtractedField)
    annual_income: ExtractedField = Field(default_factory=ExtractedField)
    certificate_number: ExtractedField = Field(default_factory=ExtractedField)
    issuing_authority: ExtractedField = Field(default_factory=ExtractedField)
    issue_date: ExtractedField = Field(default_factory=ExtractedField)


class CasteCertificateExtraction(BaseModel):
    """Structured extraction schema for a Caste Certificate."""

    model_config = ConfigDict(extra="forbid")

    document_readable: bool = True
    readability_notes: str | None = None
    name: ExtractedField = Field(default_factory=ExtractedField)
    category: ExtractedField = Field(default_factory=ExtractedField)
    certificate_number: ExtractedField = Field(default_factory=ExtractedField)
    issuing_authority: ExtractedField = Field(default_factory=ExtractedField)


class SSCMemoExtraction(BaseModel):
    """Structured extraction schema for an SSC Marks Memo."""

    model_config = ConfigDict(extra="forbid")

    document_readable: bool = True
    readability_notes: str | None = None
    student_name: ExtractedField = Field(default_factory=ExtractedField)
    hall_ticket_number: ExtractedField = Field(default_factory=ExtractedField)
    year_of_passing: ExtractedField = Field(default_factory=ExtractedField)
    school_or_board: ExtractedField = Field(default_factory=ExtractedField)


class BankPassbookExtraction(BaseModel):
    """Structured extraction schema for a Bank Passbook."""

    model_config = ConfigDict(extra="forbid")

    document_readable: bool = True
    readability_notes: str | None = None
    account_holder_name: ExtractedField = Field(default_factory=ExtractedField)
    bank_name: ExtractedField = Field(default_factory=ExtractedField)
    ifsc: ExtractedField = Field(default_factory=ExtractedField)
    masked_account_number: ExtractedField = Field(default_factory=ExtractedField)

    @field_validator("masked_account_number", mode="after")
    @classmethod
    def enforce_masked_account_number(cls, field: ExtractedField) -> ExtractedField:
        """Mask account digits so complete bank account numbers are never stored."""
        if field.value is not None:
            field.value = _mask_digits_keep_last_four(field.value)
        return field


class FeeReceiptExtraction(BaseModel):
    """Structured extraction schema for a College Fee Receipt."""

    model_config = ConfigDict(extra="forbid")

    document_readable: bool = True
    readability_notes: str | None = None
    student_name: ExtractedField = Field(default_factory=ExtractedField)
    institution: ExtractedField = Field(default_factory=ExtractedField)
    amount: ExtractedField = Field(default_factory=ExtractedField)
    academic_year: ExtractedField = Field(default_factory=ExtractedField)
    receipt_number: ExtractedField = Field(default_factory=ExtractedField)


class ValidationCheckItem(BaseModel):
    """Single deterministic validation check outcome."""

    code: str
    status: FindingClassification
    message: str


class ValidationFindings(BaseModel):
    """Deterministic validation summary persisted for a document."""

    classification: FindingClassification
    summary: str
    disclaimer: str = (
        "Automated assessment checks visible field extraction and cross-document "
        "consistency only; it does not verify government issuance or legal authenticity."
    )
    matched_checks: list[str] = Field(default_factory=list)
    mismatches: list[str] = Field(default_factory=list)
    missing_fields: list[str] = Field(default_factory=list)
    review_flags: list[str] = Field(default_factory=list)
    checks: list[ValidationCheckItem] = Field(default_factory=list)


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
            if (
                field_name in _NON_NULLABLE_UPDATE_FIELDS
                and getattr(self, field_name) is None
            ):
                raise ValueError(f"Field '{field_name}' cannot be null.")
        return self


class DocumentRead(BaseModel):
    """API response schema for a document record (never exposes storage_ref paths)."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    student_id: int
    document_type: DocumentType
    file_name: str
    mime_type: str | None = None
    file_size_bytes: int | None = None
    verification_status: DocumentVerificationStatus
    verification_notes: str | None = None
    extracted_data: dict[str, Any] | None = None
    validation_findings: dict[str, Any] | None = None
    verified_at: datetime | None = None
    analysis_error: str | None = None
    uploaded_at: datetime
    updated_at: datetime
