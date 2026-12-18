"""Pydantic v2 schemas for scholarship scheme creation, updates, and responses."""

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, model_validator

_NON_NULLABLE_UPDATE_FIELDS = frozenset(
    {"name", "provider", "description", "state", "category", "course", "is_active"}
)


class ScholarshipCreate(BaseModel):
    """Schema for creating a scholarship catalog entry."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    name: str = Field(min_length=2, max_length=200)
    provider: str = Field(min_length=2, max_length=160)
    description: str = Field(min_length=1, max_length=5000)
    state: str = Field(min_length=2, max_length=80)
    category: str = Field(min_length=1, max_length=64)
    course: str = Field(min_length=2, max_length=120)
    income_limit: int | None = Field(default=None, ge=0, le=100_000_000)
    application_deadline: date | None = None
    official_url: HttpUrl | None = None
    is_active: bool = True


class ScholarshipUpdate(BaseModel):
    """Schema for partially updating a scholarship catalog entry."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    name: str | None = Field(default=None, min_length=2, max_length=200)
    provider: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, min_length=1, max_length=5000)
    state: str | None = Field(default=None, min_length=2, max_length=80)
    category: str | None = Field(default=None, min_length=1, max_length=64)
    course: str | None = Field(default=None, min_length=2, max_length=120)
    income_limit: int | None = Field(default=None, ge=0, le=100_000_000)
    application_deadline: date | None = None
    official_url: HttpUrl | None = None
    is_active: bool | None = None

    @model_validator(mode="after")
    def validate_non_null_updates(self) -> "ScholarshipUpdate":
        """Reject explicit null values for required scholarship columns."""
        for field_name in self.model_fields_set:
            if field_name in _NON_NULLABLE_UPDATE_FIELDS and getattr(self, field_name) is None:
                raise ValueError(f"Field '{field_name}' cannot be null.")
        return self


class ScholarshipRead(BaseModel):
    """API response schema for a scholarship scheme."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    provider: str
    description: str
    state: str
    category: str
    course: str
    income_limit: int | None
    application_deadline: date | None
    official_url: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class ScholarshipListResponse(BaseModel):
    """Paginated API response for scholarship listing."""

    items: list[ScholarshipRead]
    total: int
    limit: int
    offset: int
