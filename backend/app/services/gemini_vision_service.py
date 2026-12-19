"""Gemini Vision extraction service using the official google-genai SDK."""

from __future__ import annotations

import logging
from typing import Any

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, ValidationError

from app.core.config import get_settings
from app.models.enums import DocumentType
from app.schemas.document import (
    AadhaarExtraction,
    BankPassbookExtraction,
    CasteCertificateExtraction,
    FeeReceiptExtraction,
    IncomeCertificateExtraction,
    SSCMemoExtraction,
)

logger = logging.getLogger(__name__)

_EXTRACTION_SCHEMA_MAP: dict[DocumentType, type[BaseModel]] = {
    DocumentType.AADHAAR: AadhaarExtraction,
    DocumentType.INCOME_CERTIFICATE: IncomeCertificateExtraction,
    DocumentType.CASTE_CERTIFICATE: CasteCertificateExtraction,
    DocumentType.SSC_MEMO: SSCMemoExtraction,
    DocumentType.BANK_PASSBOOK: BankPassbookExtraction,
    DocumentType.FEE_RECEIPT: FeeReceiptExtraction,
}

_PROMPT_BY_TYPE: dict[DocumentType, str] = {
    DocumentType.AADHAAR: (
        "Analyze this Aadhaar card document and extract visible fields as JSON. "
        "Extract ONLY the last four digits of the Aadhaar number into 'last_four_digits' "
        "(never return the full 12-digit number). Include name, date_of_birth if visible, "
        "last_four_digits if visible, and address only if visible."
    ),
    DocumentType.INCOME_CERTIFICATE: (
        "Analyze this Income Certificate document and extract visible fields as JSON: "
        "student_or_parent_name, annual_income (numeric integer in INR if readable), "
        "certificate_number if visible, issuing_authority, and issue_date (YYYY-MM-DD if clear)."
    ),
    DocumentType.CASTE_CERTIFICATE: (
        "Analyze this Caste/Community Certificate and extract visible fields as JSON: "
        "name, category, certificate_number if visible, and issuing_authority."
    ),
    DocumentType.SSC_MEMO: (
        "Analyze this SSC / Class 10 Memo and extract visible fields as JSON: "
        "student_name, hall_ticket_number if visible, year_of_passing, and school_or_board."
    ),
    DocumentType.BANK_PASSBOOK: (
        "Analyze this Bank Passbook document and extract visible fields as JSON: "
        "account_holder_name, bank_name, ifsc, and masked_account_number (ONLY masked or "
        "last 4 digits such as XXXX-1234; never return the full account number)."
    ),
    DocumentType.FEE_RECEIPT: (
        "Analyze this College Fee Receipt and extract visible fields as JSON: "
        "student_name, institution, amount, academic_year, and receipt_number if visible."
    ),
}


class GeminiAnalysisError(Exception):
    """Base error raised when Gemini Vision analysis fails cleanly."""

    http_status: int = 503


class GeminiConfigurationError(GeminiAnalysisError):
    http_status = 503


class GeminiTimeoutError(GeminiAnalysisError):
    http_status = 504


class GeminiRateLimitError(GeminiAnalysisError):
    http_status = 429


class GeminiMalformedResponseError(GeminiAnalysisError):
    http_status = 502


class GeminiServiceError(GeminiAnalysisError):
    http_status = 503


def _strip_additional_properties(node: Any) -> Any:
    """Recursively strip JSON Schema keys unsupported by Gemini response_schema."""
    if isinstance(node, dict):
        return {
            key: _strip_additional_properties(val)
            for key, val in node.items()
            if key != "additionalProperties"
        }
    if isinstance(node, list):
        return [_strip_additional_properties(item) for item in node]
    return node


def build_gemini_response_schema(schema_cls: type[BaseModel]) -> dict[str, Any]:
    """Build a Gemini-compatible JSON schema while keeping Pydantic validation strict."""
    return _strip_additional_properties(schema_cls.model_json_schema())


def get_extraction_schema(document_type: DocumentType) -> type[BaseModel]:
    """Return the Pydantic extraction model corresponding to document_type."""
    return _EXTRACTION_SCHEMA_MAP[document_type]


def extract_document_fields_with_gemini(
    *,
    document_type: DocumentType,
    file_bytes: bytes,
    mime_type: str,
) -> dict[str, Any]:
    """Send document bytes directly to Gemini Vision and return validated JSON."""
    settings = get_settings()
    if not settings.gemini_api_key:
        raise GeminiConfigurationError(
            "GEMINI_API_KEY is not configured in backend settings."
        )

    schema_cls = get_extraction_schema(document_type)
    prompt = (
        f"{_PROMPT_BY_TYPE[document_type]} "
        "For every field, return {value, confidence (0.0 to 1.0), readable (boolean)}. "
        "Set value to null and readable to false if missing, obscured, or unreadable. "
        "Never fabricate values. Set document_readable to false if the document cannot be read."
    )

    timeout_ms = max(1000, int(settings.gemini_timeout_seconds * 1000))
    client = genai.Client(
        api_key=settings.gemini_api_key,
        http_options=types.HttpOptions(timeout=timeout_ms),
    )

    try:
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=[
                types.Part.from_bytes(data=file_bytes, mime_type=mime_type),
                prompt,
            ],
            config=types.GenerateContentConfig(
                temperature=0.0,
                response_mime_type="application/json",
                response_schema=build_gemini_response_schema(schema_cls),
            ),
        )
    except TimeoutError as exc:
        logger.warning("Gemini Vision timed out for document_type=%s", document_type.value)
        raise GeminiTimeoutError("Gemini Vision request timed out.") from exc
    except genai_errors.APIError as exc:
        code = getattr(exc, "code", None)
        logger.warning(
            "Gemini Vision APIError status=%s for document_type=%s",
            code,
            document_type.value,
        )
        if code == 429:
            raise GeminiRateLimitError(
                "Gemini Vision rate limit exceeded; retry shortly."
            ) from exc
        if code in {408, 504}:
            raise GeminiTimeoutError("Gemini Vision request timed out.") from exc
        if code in {400, 401, 403, 404}:
            raise GeminiServiceError(
                f"Gemini Vision rejected the request (HTTP {code})."
            ) from exc
        raise GeminiServiceError("Gemini Vision service unavailable.") from exc
    except Exception as exc:
        if "timeout" in str(exc).lower() or "timed out" in str(exc).lower():
            raise GeminiTimeoutError("Gemini Vision request timed out.") from exc
        logger.warning(
            "Unexpected Gemini Vision failure (%s) for document_type=%s",
            type(exc).__name__,
            document_type.value,
        )
        raise GeminiServiceError("Gemini Vision analysis failed.") from exc

    raw_text = getattr(response, "text", None)
    if not raw_text or not isinstance(raw_text, str):
        raise GeminiMalformedResponseError(
            "Gemini Vision returned an empty or non-text response."
        )

    try:
        validated = schema_cls.model_validate_json(raw_text)
    except ValidationError as exc:
        logger.warning(
            "Malformed Gemini Vision JSON for document_type=%s",
            document_type.value,
        )
        raise GeminiMalformedResponseError(
            "Gemini Vision returned malformed or schema-invalid JSON."
        ) from exc

    return validated.model_dump(mode="json")
