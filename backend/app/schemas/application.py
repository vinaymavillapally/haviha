"""Pydantic v2 schemas for scholarship applications, status updates, and tracker views."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.enums import ApplicationStatus


class ApplicationEventRead(BaseModel):
    """API response schema for an application timeline event."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    application_id: int
    previous_status: ApplicationStatus | None
    new_status: ApplicationStatus
    description: str
    created_at: datetime


class ApplicationScholarshipSummary(BaseModel):
    """Non-sensitive scholarship context attached to tracked applications."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    provider: str
    category: str
    academic_year: str | None = None
    application_deadline: date | None = None
    application_status: str
    official_url: str | None = None
    verification_status: str


DelayIndicatorStatus = Literal[
    "sla_unavailable",
    "completed",
    "approved",
    "rejected",
]


class ApplicationDelayIndicator(BaseModel):
    """Honest elapsed-time tracker without fabricated portal SLAs."""

    model_config = ConfigDict(extra="forbid")

    status: DelayIndicatorStatus
    is_sla_available: bool = False
    is_delayed: bool | None = None
    elapsed_days_since_submission: int = Field(ge=0)
    elapsed_days_in_current_stage: int = Field(ge=0)
    message: str


class ApplicationProgressSummary(BaseModel):
    """Structured stage progress and timestamp metadata for the Tracker UI."""

    model_config = ConfigDict(extra="forbid")

    current_stage: ApplicationStatus
    completed_stages: list[ApplicationStatus]
    remaining_stages: list[ApplicationStatus]
    pipeline_stages: list[ApplicationStatus]
    is_terminal: bool
    last_updated_at: datetime
    delay_indicator: ApplicationDelayIndicator
    tracking_scope_note: str


class ApplicationCreate(BaseModel):
    """Schema for creating a tracked scholarship application."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    student_id: int | None = Field(default=None, gt=0)
    scholarship_id: int = Field(gt=0)
    application_reference: str = Field(min_length=3, max_length=80)
    status: ApplicationStatus = ApplicationStatus.SUBMITTED
    description: str | None = Field(default=None, min_length=1, max_length=1000)


class ApplicationUpdate(BaseModel):
    """Schema for updating non-status application metadata."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    application_reference: str | None = Field(
        default=None, min_length=3, max_length=80
    )

    @model_validator(mode="after")
    def validate_non_null_updates(self) -> "ApplicationUpdate":
        """Reject explicit null values for required application fields."""
        if (
            "application_reference" in self.model_fields_set
            and self.application_reference is None
        ):
            raise ValueError("Field 'application_reference' cannot be null.")
        return self


class ApplicationStatusUpdate(BaseModel):
    """Schema for transitioning an application's status and recording an event."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    status: ApplicationStatus
    description: str | None = Field(default=None, min_length=1, max_length=1000)


class ApplicationRead(BaseModel):
    """Summary API response schema for a tracked application."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    student_id: int
    scholarship_id: int
    application_reference: str
    status: ApplicationStatus
    submitted_at: datetime
    updated_at: datetime
    latest_update: datetime
    scholarship: ApplicationScholarshipSummary
    progress: ApplicationProgressSummary


class ApplicationDetailRead(ApplicationRead):
    """Detailed API response schema including chronological status events."""

    events: list[ApplicationEventRead] = Field(default_factory=list)


class ApplicationListResponse(BaseModel):
    """Paginated API response for application listing."""

    items: list[ApplicationRead]
    total: int
    limit: int
    offset: int
