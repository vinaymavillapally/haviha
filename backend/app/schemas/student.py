"""Pydantic v2 schemas for student profile creation, updates, and responses."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

_NON_NULLABLE_UPDATE_FIELDS = frozenset(
    {
        "full_name",
        "state",
        "district",
        "category",
        "annual_family_income",
        "course",
        "current_year",
        "institution_name",
    }
)


class StudentProfileCreate(BaseModel):
    """Schema for creating a new student profile."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    full_name: str = Field(min_length=2, max_length=160)
    state: str = Field(min_length=2, max_length=80)
    district: str = Field(min_length=2, max_length=80)
    category: str = Field(min_length=1, max_length=64)
    annual_family_income: int = Field(ge=0, le=100_000_000)
    course: str = Field(min_length=2, max_length=120)
    current_year: int = Field(ge=1, le=10)
    institution_name: str = Field(min_length=2, max_length=200)


class StudentProfileUpdate(BaseModel):
    """Schema for partially updating an existing student profile."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    full_name: str | None = Field(default=None, min_length=2, max_length=160)
    state: str | None = Field(default=None, min_length=2, max_length=80)
    district: str | None = Field(default=None, min_length=2, max_length=80)
    category: str | None = Field(default=None, min_length=1, max_length=64)
    annual_family_income: int | None = Field(default=None, ge=0, le=100_000_000)
    course: str | None = Field(default=None, min_length=2, max_length=120)
    current_year: int | None = Field(default=None, ge=1, le=10)
    institution_name: str | None = Field(default=None, min_length=2, max_length=200)

    @model_validator(mode="after")
    def validate_non_null_updates(self) -> "StudentProfileUpdate":
        """Reject explicit null values for required profile columns."""
        for field_name in self.model_fields_set:
            if field_name in _NON_NULLABLE_UPDATE_FIELDS and getattr(self, field_name) is None:
                raise ValueError(f"Field '{field_name}' cannot be null.")
        return self


class StudentProfileRead(BaseModel):
    """API response schema for a student profile."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int | None = None
    full_name: str
    state: str | None = None
    district: str | None = None
    category: str | None = None
    annual_family_income: int | None = None
    course: str | None = None
    current_year: int | None = None
    institution_name: str | None = None
    profile_completed: bool = False
    created_at: datetime
    updated_at: datetime
