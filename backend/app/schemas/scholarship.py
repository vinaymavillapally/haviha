"""Pydantic v2 schemas for scholarship schemes, criteria variants, and responses."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, model_validator

ApplicationWindowStatus = Literal["open", "closed", "requires_confirmation"]
VerificationLevel = Literal["verified", "partially_verified", "needs_confirmation", "unverified"]
IncomeOperator = Literal["<=", "<"]

_NON_NULLABLE_UPDATE_FIELDS = frozenset(
    {
        "name",
        "provider",
        "description",
        "state",
        "category",
        "course",
        "application_status",
        "verification_status",
        "is_active",
    }
)


class ScholarshipCriterionRead(BaseModel):
    """API response schema for a category/region-specific eligibility criterion."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    scholarship_id: int
    category: str
    region_type: str
    education_level: str
    course_scope: str
    income_limit: int | None
    income_limit_operator: str
    is_verified: bool
    notes: str | None


class ScholarshipCreate(BaseModel):
    """Schema for creating a scholarship catalog entry."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    name: str = Field(min_length=2, max_length=200)
    provider: str = Field(min_length=2, max_length=160)
    description: str = Field(min_length=1, max_length=5000)
    state: str = Field(min_length=2, max_length=80)
    category: str = Field(min_length=1, max_length=64)
    course: str = Field(min_length=2, max_length=160)
    income_limit: int | None = Field(default=None, ge=0, le=100_000_000)
    academic_year: str | None = Field(default=None, min_length=4, max_length=32)
    application_open_date: date | None = None
    application_deadline: date | None = None
    application_status: ApplicationWindowStatus = "requires_confirmation"
    official_url: HttpUrl | None = None
    source_url: HttpUrl | None = None
    source_title: str | None = Field(default=None, min_length=2, max_length=255)
    verified_at: date | None = None
    verification_status: VerificationLevel = "unverified"
    eligibility_notes: str | None = Field(default=None, max_length=5000)
    exclusion_notes: str | None = Field(default=None, max_length=5000)
    eligible_regions: str | None = Field(default=None, max_length=160)
    is_active: bool = True


class ScholarshipUpdate(BaseModel):
    """Schema for partially updating a scholarship catalog entry."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    name: str | None = Field(default=None, min_length=2, max_length=200)
    provider: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, min_length=1, max_length=5000)
    state: str | None = Field(default=None, min_length=2, max_length=80)
    category: str | None = Field(default=None, min_length=1, max_length=64)
    course: str | None = Field(default=None, min_length=2, max_length=160)
    income_limit: int | None = Field(default=None, ge=0, le=100_000_000)
    academic_year: str | None = Field(default=None, min_length=4, max_length=32)
    application_open_date: date | None = None
    application_deadline: date | None = None
    application_status: ApplicationWindowStatus | None = None
    official_url: HttpUrl | None = None
    source_url: HttpUrl | None = None
    source_title: str | None = Field(default=None, min_length=2, max_length=255)
    verified_at: date | None = None
    verification_status: VerificationLevel | None = None
    eligibility_notes: str | None = Field(default=None, max_length=5000)
    exclusion_notes: str | None = Field(default=None, max_length=5000)
    eligible_regions: str | None = Field(default=None, max_length=160)
    is_active: bool | None = None

    @model_validator(mode="after")
    def validate_non_null_updates(self) -> "ScholarshipUpdate":
        """Reject explicit null values for required scholarship columns."""
        for field_name in self.model_fields_set:
            if field_name in _NON_NULLABLE_UPDATE_FIELDS and getattr(self, field_name) is None:
                raise ValueError(f"Field '{field_name}' cannot be null.")
        return self


class ScholarshipRead(BaseModel):
    """API response schema for a scholarship scheme with criteria and provenance."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    provider: str
    description: str
    state: str
    category: str
    course: str
    income_limit: int | None
    academic_year: str | None
    application_open_date: date | None
    application_deadline: date | None
    application_status: str
    official_url: str | None
    source_url: str | None
    source_title: str | None
    verified_at: date | None
    verification_status: str
    eligibility_notes: str | None
    exclusion_notes: str | None
    eligible_regions: str | None
    is_active: bool
    criteria: list[ScholarshipCriterionRead] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class ScholarshipListResponse(BaseModel):
    """Paginated API response for scholarship listing."""

    items: list[ScholarshipRead]
    total: int
    limit: int
    offset: int
