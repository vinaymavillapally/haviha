"""Gemini service for Rescue Assistant explanations and grievance letters."""

from __future__ import annotations

import json
import logging
from typing import Any, TypeVar

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, ValidationError

from app.core.config import get_settings
from app.schemas.rescue import (
    GeminiRescueAskDraft,
    GeminiRescueLetterDraft,
    LetterType,
    PreferredLanguage,
)
from app.services.gemini_vision_service import (
    GeminiConfigurationError,
    GeminiMalformedResponseError,
    GeminiRateLimitError,
    GeminiServiceError,
    GeminiTimeoutError,
    build_gemini_response_schema,
)

logger = logging.getLogger(__name__)

_SchemaT = TypeVar("_SchemaT", bound=BaseModel)


def _invoke_gemini_json(
    *,
    prompt: str,
    schema_cls: type[_SchemaT],
    operation: str,
) -> _SchemaT:
    """Call Gemini using shared backend settings and validate structured JSON output."""
    settings = get_settings()
    if not settings.gemini_api_key:
        logger.warning("Gemini rescue skipped: API key is not configured.")
        raise GeminiConfigurationError(
            "AI assistance is temporarily unavailable; showing grounded guidance."
        )

    timeout_ms = max(1000, int(settings.gemini_timeout_seconds * 1000))
    client = genai.Client(
        api_key=settings.gemini_api_key,
        http_options=types.HttpOptions(timeout=timeout_ms),
    )

    try:
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.2,
                response_mime_type="application/json",
                response_schema=build_gemini_response_schema(schema_cls),
            ),
        )
    except TimeoutError as exc:
        logger.warning("Gemini rescue request timed out during %s", operation)
        raise GeminiTimeoutError("Gemini rescue request timed out.") from exc
    except genai_errors.APIError as exc:
        code = getattr(exc, "code", None)
        logger.warning("Gemini rescue APIError status=%s during %s", code, operation)
        if code == 429:
            raise GeminiRateLimitError(
                "Gemini API rate limit exceeded; retry shortly."
            ) from exc
        if code in {408, 504}:
            raise GeminiTimeoutError("Gemini rescue request timed out.") from exc
        if code in {400, 401, 403, 404}:
            logger.warning(
                "Gemini rescue configuration or request error (status=%s, operation=%s)",
                code,
                operation,
            )
            raise GeminiServiceError(
                "AI assistance is temporarily unavailable; showing grounded guidance."
            ) from exc
        raise GeminiServiceError("Gemini rescue service unavailable.") from exc
    except Exception as exc:
        if "timeout" in str(exc).lower() or "timed out" in str(exc).lower():
            raise GeminiTimeoutError("Gemini rescue request timed out.") from exc
        logger.warning(
            "Unexpected Gemini rescue failure (%s) during %s",
            type(exc).__name__,
            operation,
        )
        raise GeminiServiceError("Gemini rescue generation failed.") from exc

    raw_text = getattr(response, "text", None)
    if not raw_text or not isinstance(raw_text, str):
        raise GeminiMalformedResponseError(
            "Gemini returned an empty or non-text response."
        )

    try:
        return schema_cls.model_validate_json(raw_text)
    except ValidationError as exc:
        logger.warning("Malformed Gemini rescue JSON during %s", operation)
        raise GeminiMalformedResponseError(
            "Gemini returned malformed or schema-invalid JSON."
        ) from exc


def generate_rescue_explanation_with_gemini(
    *,
    safe_context: dict[str, Any],
    question: str,
    preferred_language: PreferredLanguage,
) -> GeminiRescueAskDraft:
    """Generate a simple-language student explanation grounded strictly in verified facts."""
    prompt = (
        "You are HAVIHA's Scholarship Rescue Assistant for students in Telangana, India.\n"
        f"Respond strictly in {preferred_language} as valid JSON matching the schema.\n"
        "STRICT RULES:\n"
        "1. Rely ONLY on the verified student, application, document, eligibility, and knowledge-base context provided below.\n"
        "2. Never invent eligibility rules, government orders, deadlines, officer names, phone numbers, emails, or addresses.\n"
        "3. Never claim an application is rejected unless application_status in the context is 'Rejected'.\n"
        "4. Never promise or guarantee scholarship approval or disbursement.\n"
        "5. Clearly distinguish confirmed evidence from possible explanations requiring portal/officer verification.\n"
        "6. Never output complete Aadhaar or bank account numbers.\n\n"
        f"VERIFIED_CONTEXT_JSON:\n{json.dumps(safe_context, ensure_ascii=False)}\n\n"
        f"STUDENT_QUESTION:\n{question}\n"
    )
    return _invoke_gemini_json(
        prompt=prompt,
        schema_cls=GeminiRescueAskDraft,
        operation="rescue_ask",
    )


def generate_rescue_letter_with_gemini(
    *,
    safe_context: dict[str, Any],
    letter_type: LetterType,
    preferred_language: PreferredLanguage,
    additional_context: str | None,
) -> GeminiRescueLetterDraft:
    """Generate a formal grievance/follow-up letter grounded strictly in database records."""
    prompt = (
        "You are drafting an official student scholarship grievance or follow-up letter for HAVIHA.\n"
        f"Write strictly in {preferred_language} as valid JSON matching the schema.\n"
        f"Letter type: {letter_type}.\n"
        "STRICT RULES:\n"
        "1. Use ONLY the student details, application_reference, scholarship_name, and verified issues in VERIFIED_CONTEXT_JSON.\n"
        "2. Address generically (e.g., 'To the Scholarship Verification Officer / Nodal Officer' in English or 'గౌరవనీయ స్కాలర్‌షిప్ అధికారి గారికి' in Telugu). Do NOT invent officer names, street addresses, PIN codes, emails, or phone numbers.\n"
        "3. Include a clear subject, polite salutation, concise issue summary, concrete requested action, and polite closing with student details.\n"
        "4. Never include complete Aadhaar or bank account numbers.\n"
        "5. Never fabricate rules, approval guarantees, or facts not present in the context.\n\n"
        f"VERIFIED_CONTEXT_JSON:\n{json.dumps(safe_context, ensure_ascii=False)}\n\n"
        f"ADDITIONAL_STUDENT_CONTEXT:\n{additional_context or 'None provided'}\n"
    )
    return _invoke_gemini_json(
        prompt=prompt,
        schema_cls=GeminiRescueLetterDraft,
        operation="rescue_generate_letter",
    )
