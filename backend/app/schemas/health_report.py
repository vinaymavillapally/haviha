"""Pydantic v2 schemas for the deterministic Application Health Report."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import DocumentType, DocumentVerificationStatus

HealthStatus = Literal["Healthy", "Needs Attention", "Critical"]
IssueSeverity = Literal["critical", "high", "medium", "low"]
RequirementStatus = Literal["documented", "not_applicable", "unknown"]


class DocumentSlotHealth(BaseModel):
    """Completeness and verification status for one supported document slot."""

    model_config = ConfigDict(extra="forbid")

    document_type: DocumentType
    requirement_status: RequirementStatus
    uploaded: bool
    document_id: int | None = None
    file_name: str | None = None
    verification_status: DocumentVerificationStatus
    summary: str | None = None
    uploaded_at: datetime | None = None
    verified_at: datetime | None = None


class DocumentCompletenessSummary(BaseModel):
    """Aggregated document completeness breakdown across all six core types."""

    model_config = ConfigDict(extra="forbid")

    total_supported_types: int = Field(default=6, ge=1)
    applicable_core_types: int = Field(ge=1, le=6)
    total_uploaded_records: int = Field(ge=0)
    uploaded_documents: list[DocumentType]
    missing_documents: list[DocumentType]
    pending_documents: list[DocumentType]
    verified_documents: list[DocumentType]
    review_required_documents: list[DocumentType]
    mismatch_documents: list[DocumentType]
    not_applicable_documents: list[DocumentType]
    documents: list[DocumentSlotHealth]


class DocumentRequirementAssessment(BaseModel):
    """Transparency report on which document requirements are documented vs unknown."""

    model_config = ConfigDict(extra="forbid")

    evaluation_scope: Literal["scheme_scoped", "general_core_baseline"]
    mandatory_requirements_known: bool
    documented_mandatory_documents: list[DocumentType]
    not_applicable_documents: list[DocumentType]
    unknown_requirement_documents: list[DocumentType]
    limitations: list[str]


class HealthScoreBreakdown(BaseModel):
    """Deterministic numerical breakdown explaining how the health score was computed."""

    model_config = ConfigDict(extra="forbid")

    applicable_slots: int = Field(ge=1, le=6)
    base_completeness_score: float = Field(ge=0.0, le=100.0)
    mismatch_penalty: int = Field(ge=0)
    final_score: int = Field(ge=0, le=100)


class HealthIssue(BaseModel):
    """Single deterministic issue impacting application health."""

    model_config = ConfigDict(extra="forbid")

    code: str
    severity: IssueSeverity
    affected_document: DocumentType | None = None
    message: str
    is_blocking: bool


class CorrectionChecklistItem(BaseModel):
    """Actionable next step derived strictly from recorded verification evidence."""

    model_config = ConfigDict(extra="forbid")

    issue: str
    severity: IssueSeverity
    affected_document: DocumentType | None = None
    recommended_action: str
    is_blocking: bool


class ApplicationHealthReportResponse(BaseModel):
    """Centralized application readiness and correction report for a student."""

    model_config = ConfigDict(extra="forbid")

    student_id: int
    student_name: str
    scholarship_id: int | None = None
    scholarship_name: str | None = None
    application_id: int | None = None
    application_ids: list[int]
    document_summary: DocumentCompletenessSummary
    requirement_assessment: DocumentRequirementAssessment
    health_score: int = Field(ge=0, le=100)
    health_status: HealthStatus
    score_explanation: str
    score_breakdown: HealthScoreBreakdown
    issues: list[HealthIssue]
    correction_checklist: list[CorrectionChecklistItem]
    last_evaluated_at: datetime
