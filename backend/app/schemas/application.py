"""Pydantic v2 schemas for scholarship applications, status updates, and event history."""

from datetime import datetime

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


class ApplicationCreate(BaseModel):
    """Schema for creating a tracked scholarship application."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    student_id: int = Field(gt=0)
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
    """Summary API response schema for an application."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    student_id: int
    scholarship_id: int
    application_reference: str
    status: ApplicationStatus
    submitted_at: datetime
    updated_at: datetime


class ApplicationDetailRead(ApplicationRead):
    """Detailed API response schema including chronological status events."""

    events: list[ApplicationEventRead] = Field(default_factory=list)


class ApplicationListResponse(BaseModel):
    """Paginated API response for application listing."""

    items: list[ApplicationRead]
    total: int
    limit: int
    offset: int
