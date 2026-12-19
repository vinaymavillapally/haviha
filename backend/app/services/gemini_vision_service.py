"""Gemini Vision extraction service using the official google-genai SDK."""

from __future__ import annotations

import json
import logging
import time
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


class GeminiInvalidDocumentError(GeminiAnalysisError):
    http_status = 422


class GeminiServiceError(GeminiAnalysisError):
    http_status = 503


_SUPPORTED_VISION_MIME_TYPES: dict[str, str] = {
    "image/jpeg": "image/jpeg",
    "image/jpg": "image/jpeg",
    "image/png": "image/png",
    "application/pdf": "application/pdf",
}

_TRANSIENT_HTTP_CODES = frozenset({500, 502, 503})
_TRANSIENT_RETRY_DELAYS_SECONDS = (0.6, 1.2)


def _normalize_vision_mime_type(mime_type: str) -> str:
    cleaned = (mime_type or "").split(";")[0].strip().lower()
    normalized = _SUPPORTED_VISION_MIME_TYPES.get(cleaned)
    if normalized is None:
        raise GeminiInvalidDocumentError(
            f"Unsupported MIME type '{mime_type or 'unknown'}' for Gemini Vision. "
            "Allowed formats: JPEG, PNG, and PDF."
        )
    return normalized


def _classify_gemini_api_error(
    exc: genai_errors.APIError, *, model_name: str
) -> GeminiAnalysisError:
    """Map google-genai APIError codes and reasons to specific safe error classes."""
    code = getattr(exc, "code", None)
    status_text = str(getattr(exc, "status", "") or "").upper()
    raw_message = str(getattr(exc, "message", "") or exc).lower()

    if code == 429 or "resource_exhausted" in status_text or "quota" in raw_message:
        return GeminiRateLimitError(
            "Gemini Vision API rate limit or quota exceeded. Please retry shortly."
        )
    if code in {408, 504} or "deadline_exceeded" in status_text:
        return GeminiTimeoutError(
            "Gemini Vision request timed out before analysis completed. Retry extraction."
        )
    if (
        "api key" in raw_message
        or "api_key_invalid" in raw_message
        or "api_key" in status_text.lower()
    ):
        logger.warning("Gemini Vision authentication configuration rejected (code=%s)", code)
        return GeminiConfigurationError(
            "Automated document analysis is temporarily unavailable. Please try again later."
        )
    if code in {401, 403} or status_text in {"UNAUTHENTICATED", "PERMISSION_DENIED"}:
        logger.warning("Gemini Vision permission/auth failure (code=%s, status=%s)", code, status_text)
        return GeminiConfigurationError(
            "Automated document analysis is temporarily unavailable. Please try again later."
        )
    if (
        code == 404
        or status_text == "NOT_FOUND"
        or "is not found" in raw_message
        or "not supported for generatecontent" in raw_message
    ):
        logger.warning(
            "Configured Gemini Vision model '%s' is unavailable (code=%s, status=%s)",
            model_name,
            code,
            status_text,
        )
        return GeminiConfigurationError(
            "Automated document analysis is temporarily unavailable. Please try again later."
        )
    if code == 400 or status_text == "INVALID_ARGUMENT":
        if "mime" in raw_message:
            return GeminiInvalidDocumentError(
                "Gemini Vision rejected this document's MIME type. Upload a valid JPEG, PNG, or PDF."
            )
        if any(
            token in raw_message
            for token in (
                "unable to process",
                "invalid image",
                "image",
                "pdf",
                "no pages",
                "corrupt",
                "password",
                "encrypted",
                "decode",
            )
        ):
            return GeminiInvalidDocumentError(
                "Document bytes could not be decoded by Gemini Vision (corrupt, password-protected, or unsupported format). Re-upload a clear JPEG, PNG, or unencrypted PDF."
            )
        return GeminiInvalidDocumentError(
            "Gemini Vision rejected the document payload as invalid. Re-upload a valid JPEG, PNG, or PDF."
        )
    if code in _TRANSIENT_HTTP_CODES or status_text in {"UNAVAILABLE", "INTERNAL"}:
        logger.warning(
            "Gemini Vision model '%s' temporarily unavailable (code=%s, status=%s)",
            model_name,
            code,
            status_text,
        )
        return GeminiServiceError(
            "Automated document analysis is temporarily unavailable. Please retry shortly."
        )
    logger.warning(
        "Gemini Vision upstream error (code=%s, status=%s)",
        code,
        status_text,
    )
    return GeminiServiceError(
        "Automated document analysis failed temporarily. Please retry shortly."
    )


def _describe_empty_response(response: Any) -> str:
    """Inspect candidate finish_reason or prompt_feedback without exposing content."""
    prompt_feedback = getattr(response, "prompt_feedback", None)
    block_reason = getattr(prompt_feedback, "block_reason", None)
    if block_reason:
        return (
            f"Gemini Vision blocked extraction ({block_reason}). "
            "Upload a cropped, clearer copy or verify manually."
        )
    candidates = getattr(response, "candidates", None) or []
    if candidates:
        finish_reason = getattr(candidates[0], "finish_reason", None)
        if finish_reason:
            reason_str = str(finish_reason)
            upper = reason_str.upper()
            if "SAFETY" in upper or "RECITATION" in upper or "PROHIBITED" in upper:
                return (
                    f"Gemini Vision stopped extraction due to content filter ({reason_str}). "
                    "Upload a clearer cropped copy or verify manually."
                )
            if "MAX_TOKENS" in upper:
                return (
                    "Gemini Vision response exceeded token limit before finishing JSON output; retry extraction."
                )
            return f"Gemini Vision returned an empty response (finish_reason={reason_str})."
    return "Gemini Vision returned an empty or non-text response."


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
        logger.warning("Gemini Vision skipped: API key is not configured.")
        raise GeminiConfigurationError(
            "Automated document analysis is temporarily unavailable. Please try again later."
        )
    if not file_bytes:
        raise GeminiInvalidDocumentError("Uploaded document file is empty.")

    normalized_mime = _normalize_vision_mime_type(mime_type)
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
    response_schema = build_gemini_response_schema(schema_cls)

    response: Any = None
    last_transient_error: GeminiAnalysisError | None = None
    max_attempts = 1 + len(_TRANSIENT_RETRY_DELAYS_SECONDS)

    for attempt in range(max_attempts):
        try:
            response = client.models.generate_content(
                model=settings.gemini_model,
                contents=[
                    types.Part.from_bytes(data=file_bytes, mime_type=normalized_mime),
                    prompt,
                ],
                config=types.GenerateContentConfig(
                    temperature=0.0,
                    response_mime_type="application/json",
                    response_schema=response_schema,
                ),
            )
            last_transient_error = None
            break
        except TimeoutError as exc:
            logger.warning(
                "Gemini Vision timed out for document_type=%s", document_type.value
            )
            raise GeminiTimeoutError(
                "Gemini Vision request timed out before completing extraction. Retry extraction."
            ) from exc
        except genai_errors.APIError as exc:
            code = getattr(exc, "code", None)
            mapped = _classify_gemini_api_error(exc, model_name=settings.gemini_model)
            logger.warning(
                "Gemini Vision APIError status=%s attempt=%s/%s for document_type=%s",
                code,
                attempt + 1,
                max_attempts,
                document_type.value,
            )
            if (
                code in _TRANSIENT_HTTP_CODES
                and attempt < len(_TRANSIENT_RETRY_DELAYS_SECONDS)
            ):
                last_transient_error = mapped
                time.sleep(_TRANSIENT_RETRY_DELAYS_SECONDS[attempt])
                continue
            raise mapped from exc
        except Exception as exc:
            err_lower = str(exc).lower()
            if "timeout" in err_lower or "timed out" in err_lower:
                logger.warning(
                    "Gemini Vision timeout exception (%s) for document_type=%s",
                    type(exc).__name__,
                    document_type.value,
                )
                raise GeminiTimeoutError(
                    "Gemini Vision request timed out before completing extraction. Retry extraction."
                ) from exc
            if (
                isinstance(exc, ConnectionError)
                and attempt < len(_TRANSIENT_RETRY_DELAYS_SECONDS)
            ):
                logger.warning(
                    "Transient Gemini Vision connection error (%s) attempt=%s/%s for document_type=%s",
                    type(exc).__name__,
                    attempt + 1,
                    max_attempts,
                    document_type.value,
                )
                last_transient_error = GeminiServiceError(
                    "Network connection to Gemini Vision failed temporarily. Retry extraction."
                )
                time.sleep(_TRANSIENT_RETRY_DELAYS_SECONDS[attempt])
                continue
            logger.warning(
                "Unexpected Gemini Vision failure (%s) for document_type=%s",
                type(exc).__name__,
                document_type.value,
            )
            raise GeminiServiceError(
                "Automated document analysis failed unexpectedly. Please retry extraction."
            ) from exc

    if last_transient_error is not None:
        raise last_transient_error

    raw_text = getattr(response, "text", None)
    if not raw_text or not isinstance(raw_text, str) or not raw_text.strip():
        raise GeminiMalformedResponseError(_describe_empty_response(response))

    try:
        parsed_payload = json.loads(raw_text)
    except json.JSONDecodeError as exc:
        logger.warning(
            "Malformed non-JSON Gemini Vision output for document_type=%s",
            document_type.value,
        )
        raise GeminiMalformedResponseError(
            "Gemini Vision returned malformed non-JSON output; retry extraction."
        ) from exc

    try:
        validated = schema_cls.model_validate(parsed_payload)
    except ValidationError as exc:
        logger.warning(
            "Pydantic validation failed on Gemini Vision output for document_type=%s (%s)",
            document_type.value,
            type(exc).__name__,
        )
        raise GeminiMalformedResponseError(
            "Gemini Vision output failed malformed-schema or field validation; retry extraction."
        ) from exc

    return validated.model_dump(mode="json")
