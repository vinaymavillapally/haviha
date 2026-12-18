"""Pydantic v2 schemas for deterministic scholarship eligibility evaluation."""

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

EligibilityDecision = Literal["eligible", "not_eligible", "needs_review"]
LocationType = Literal["Rural", "Urban"]


class EligibilityStudentInput(BaseModel):
    """Student profile input accepted by the eligibility evaluation engine."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    state: str | None = Field(default=None, min_length=2, max_length=80)
    category: str | None = Field(default=None, min_length=1, max_length=64)
    annual_family_income: int | None = Field(default=None, ge=0, le=100_000_000)
    location_type: LocationType | None = None
    course: str | None = Field(default=None, min_length=1, max_length=160)
    education_level: str | None = Field(default=None, min_length=1, max_length=80)
    current_year: int | None = Field(default=None, ge=1, le=10)
    institution_type: str | None = Field(default=None, min_length=1, max_length=80)
    admission_type: str | None = Field(default=None, min_length=1, max_length=80)
    has_disability: bool | None = None
    disability_percentage: float | None = Field(default=None, ge=0, le=100)
    scholarship_academic_year: str | None = Field(
        default=None, min_length=4, max_length=32
    )
    has_foreign_admission: bool | None = None
    qualifying_exam_percentage: float | None = Field(default=None, ge=0, le=100)
    has_language_or_aptitude_score: bool | None = None
    evaluation_date: date | None = None

    @field_validator("location_type", mode="before")
    @classmethod
    def normalize_location_type(cls, value: str | None) -> str | None:
        """Accept case-insensitive 'rural' or 'urban' strings cleanly."""
        if value is None:
            return None
        if isinstance(value, str):
            lowered = value.strip().lower()
            if lowered == "rural":
                return "Rural"
            if lowered == "urban":
                return "Urban"
        return value


class EligibilityEvaluateRequest(BaseModel):
    """Request payload for POST /api/eligibility/evaluate."""

    model_config = ConfigDict(extra="forbid")

    student_profile: EligibilityStudentInput
    selected_scholarship_id: int | None = Field(default=None, gt=0)


class SchemeEligibilityResult(BaseModel):
    """Deterministic eligibility evaluation result and explanation for one scheme."""

    scholarship_id: int
    scholarship_name: str
    provider: str
    overall_status: EligibilityDecision
    matched_criteria: list[str] = Field(default_factory=list)
    failed_criteria: list[str] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    unverified_criteria: list[str] = Field(default_factory=list)
    explanation: str
    official_url: str | None = None
    source_url: str | None = None
    source_title: str | None = None
    verification_status: str
    verified_at: date | None = None
    academic_year: str | None = None
    application_deadline: date | None = None
    application_status: str


class EligibilityEvaluateResponse(BaseModel):
    """Structured eligibility evaluation across selected and alternative schemes."""

    evaluation_date: date
    selected_scholarship: SchemeEligibilityResult | None = None
    eligible_alternatives: list[SchemeEligibilityResult] = Field(default_factory=list)
    review_alternatives: list[SchemeEligibilityResult] = Field(default_factory=list)
    not_eligible_schemes: list[SchemeEligibilityResult] = Field(default_factory=list)
    all_evaluations: list[SchemeEligibilityResult] = Field(default_factory=list)
