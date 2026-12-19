"""Pydantic v2 schemas for the Phase 8 Scholarship Rescue Assistant."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import ApplicationStatus

PreferredLanguage = Literal["English", "Telugu"]
GenerationMode = Literal["gemini_grounded", "deterministic_fallback"]
LetterType = Literal[
    "institute_verification_follow_up",
    "department_verification_follow_up",
    "missing_document_clarification",
    "incorrect_application_details_correction",
    "rejection_clarification_request",
]

_LANGUAGE_ALIASES: dict[str, PreferredLanguage] = {
    "english": "English",
    "en": "English",
    "telugu": "Telugu",
    "te": "Telugu",
}

_LETTER_TYPE_ALIASES: dict[str, LetterType] = {
    "institute_verification_follow_up": "institute_verification_follow_up",
    "institute verification follow-up": "institute_verification_follow_up",
    "institute verification follow up": "institute_verification_follow_up",
    "department_verification_follow_up": "department_verification_follow_up",
    "department verification follow-up": "department_verification_follow_up",
    "department verification follow up": "department_verification_follow_up",
    "missing_document_clarification": "missing_document_clarification",
    "missing document clarification": "missing_document_clarification",
    "incorrect_application_details_correction": "incorrect_application_details_correction",
    "incorrect application details correction": "incorrect_application_details_correction",
    "rejection_clarification_request": "rejection_clarification_request",
    "rejection clarification request": "rejection_clarification_request",
}


def _normalize_language(raw: str) -> PreferredLanguage:
    key = raw.strip().lower()
    if key in _LANGUAGE_ALIASES:
        return _LANGUAGE_ALIASES[key]
    raise ValueError("preferred_language must be 'English' or 'Telugu'.")


class RescueAskRequest(BaseModel):
    """Input payload for POST /api/rescue/ask."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    student_id: int | None = Field(default=None, gt=0)
    application_id: int | None = Field(default=None, gt=0)
    question: str = Field(min_length=3, max_length=1500)
    preferred_language: PreferredLanguage = "English"

    @field_validator("preferred_language", mode="before")
    @classmethod
    def validate_language(cls, value: str) -> PreferredLanguage:
        if isinstance(value, str):
            return _normalize_language(value)
        return value


class GeminiRescueAskDraft(BaseModel):
    """Structured JSON schema requested from Gemini for rescue explanations."""

    model_config = ConfigDict(extra="forbid")

    explanation: str = Field(min_length=1)
    likely_reason: str = Field(min_length=1)
    recommended_steps: list[str] = Field(min_length=1)
    uncertainty_note: str | None = None


class RescueAskResponse(BaseModel):
    """Structured Rescue Assistant guidance response."""

    model_config = ConfigDict(extra="forbid")

    student_id: int
    application_id: int | None = None
    application_reference: str | None = None
    application_status: ApplicationStatus | None = None
    scholarship_name: str | None = None
    preferred_language: PreferredLanguage
    detected_scenarios: list[str]
    reason_verified: bool
    explanation: str
    likely_reason: str
    recommended_next_steps: list[str]
    supporting_evidence: list[str]
    possible_explanations: list[str]
    uncertainty_disclaimer: str
    source_references: list[str]
    ai_used: bool
    generation_mode: GenerationMode
    fallback_reason: str | None = None


class RescueLetterRequest(BaseModel):
    """Input payload for POST /api/rescue/generate-letter."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    student_id: int | None = Field(default=None, gt=0)
    application_id: int | None = Field(default=None, gt=0)
    letter_type: LetterType
    preferred_language: PreferredLanguage = "English"
    additional_context: str | None = Field(default=None, max_length=1000)

    @field_validator("preferred_language", mode="before")
    @classmethod
    def validate_language(cls, value: str) -> PreferredLanguage:
        if isinstance(value, str):
            return _normalize_language(value)
        return value

    @field_validator("letter_type", mode="before")
    @classmethod
    def validate_letter_type(cls, value: str) -> LetterType:
        if isinstance(value, str):
            key = " ".join(value.strip().lower().split())
            if key in _LETTER_TYPE_ALIASES:
                return _LETTER_TYPE_ALIASES[key]
        return value


class GeminiRescueLetterDraft(BaseModel):
    """Structured JSON schema requested from Gemini for grievance letters."""

    model_config = ConfigDict(extra="forbid")

    subject: str = Field(min_length=1)
    salutation: str = Field(min_length=1)
    letter_body: str = Field(min_length=1)
    issue_summary: str = Field(min_length=1)
    requested_action: str = Field(min_length=1)


class RescueLetterResponse(BaseModel):
    """Generated grievance or follow-up letter in English or Telugu."""

    model_config = ConfigDict(extra="forbid")

    student_id: int
    application_id: int | None = None
    application_reference: str | None = None
    scholarship_name: str | None = None
    letter_type: LetterType
    preferred_language: PreferredLanguage
    subject: str
    salutation: str
    letter_body: str
    issue_summary: str
    requested_action: str
    supporting_evidence: list[str]
    placeholders_notice: str
    ai_used: bool
    generation_mode: GenerationMode
    fallback_reason: str | None = None
