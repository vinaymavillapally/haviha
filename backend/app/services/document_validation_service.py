"""Deterministic Python validation for Gemini-extracted document fields."""

from __future__ import annotations

from datetime import date, datetime
import re
from typing import Any

from app.models.document import Document
from app.models.enums import DocumentType, DocumentVerificationStatus
from app.models.student import StudentProfile
from app.schemas.document import (
    FindingClassification,
    ValidationCheckItem,
    ValidationFindings,
)

_IFSC_REGEX = re.compile(r"^[A-Z]{4}0[A-Z0-9]{6}$")
_LOW_CONFIDENCE_THRESHOLD = 0.70

_REQUIRED_FIELDS_BY_TYPE: dict[DocumentType, tuple[str, ...]] = {
    DocumentType.AADHAAR: ("name",),
    DocumentType.INCOME_CERTIFICATE: (
        "student_or_parent_name",
        "annual_income",
        "issuing_authority",
        "issue_date",
    ),
    DocumentType.CASTE_CERTIFICATE: ("name", "category", "issuing_authority"),
    DocumentType.SSC_MEMO: ("student_name", "year_of_passing", "school_or_board"),
    DocumentType.BANK_PASSBOOK: (
        "account_holder_name",
        "bank_name",
        "ifsc",
        "masked_account_number",
    ),
    DocumentType.FEE_RECEIPT: (
        "student_name",
        "institution",
        "amount",
        "academic_year",
    ),
}

_NAME_FIELD_BY_TYPE: dict[DocumentType, str] = {
    DocumentType.AADHAAR: "name",
    DocumentType.INCOME_CERTIFICATE: "student_or_parent_name",
    DocumentType.CASTE_CERTIFICATE: "name",
    DocumentType.SSC_MEMO: "student_name",
    DocumentType.BANK_PASSBOOK: "account_holder_name",
    DocumentType.FEE_RECEIPT: "student_name",
}

_CATEGORY_CANONICAL: dict[str, str] = {
    "sc": "SC",
    "scheduled caste": "SC",
    "st": "ST",
    "scheduled tribe": "ST",
    "bc": "BC",
    "bc-a": "BC",
    "bc-b": "BC",
    "bc-c": "BC",
    "bc-d": "BC",
    "bc-e": "BC",
    "backward class": "BC",
    "ebc": "EBC",
    "minority": "Minority",
    "muslim": "Minority",
    "christian": "Minority",
    "sikh": "Minority",
    "buddhist": "Minority",
    "jain": "Minority",
    "parsi": "Minority",
    "disabled welfare": "Disabled Welfare",
    "pwd": "Disabled Welfare",
    "general": "General",
    "oc": "General",
}


def _normalize_name(raw: str) -> str:
    cleaned = re.sub(r"[^a-z0-9\s]", " ", raw.lower())
    return re.sub(r"\s+", " ", cleaned).strip()


def _normalize_category(raw: str) -> str:
    key = re.sub(r"\s+", " ", raw.strip().lower())
    return _CATEGORY_CANONICAL.get(key, raw.strip().upper())


def _parse_int_amount(raw: Any) -> int | None:
    if isinstance(raw, bool) or raw is None:
        return None
    if isinstance(raw, (int, float)):
        return int(raw)
    digits = re.sub(r"[^\d]", "", str(raw))
    return int(digits) if digits else None


def _parse_issue_date(raw: Any) -> date | None:
    if not raw or not isinstance(raw, str):
        return None
    text = raw.strip()
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%Y/%m/%d", "%d %b %Y", "%d %B %Y"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def _extract_peer_names(
    other_documents: list[Document],
) -> list[tuple[DocumentType, str]]:
    peers: list[tuple[DocumentType, str]] = []
    for doc in other_documents:
        if not isinstance(doc.extracted_data, dict):
            continue
        # For income certificate, name may belong to parent; only compare student-named docs directly.
        if doc.document_type == DocumentType.INCOME_CERTIFICATE:
            continue
        name_key = _NAME_FIELD_BY_TYPE.get(doc.document_type)
        if not name_key:
            continue
        field_obj = doc.extracted_data.get(name_key)
        if isinstance(field_obj, dict) and field_obj.get("readable") and field_obj.get("value"):
            peers.append((doc.document_type, str(field_obj["value"]).strip()))
    return peers


def validate_extracted_document(
    *,
    document_type: DocumentType,
    extracted_data: dict[str, Any],
    student: StudentProfile,
    other_documents: list[Document],
    reference_date: date | None = None,
) -> tuple[ValidationFindings, DocumentVerificationStatus]:
    """Run deterministic consistency and completeness checks over extracted fields."""
    eval_today = reference_date or date.today()
    checks: list[ValidationCheckItem] = []
    matched: list[str] = []
    mismatches: list[str] = []
    missing_fields: list[str] = []
    review_flags: list[str] = []

    def add_check(code: str, finding: FindingClassification, message: str) -> None:
        checks.append(ValidationCheckItem(code=code, status=finding, message=message))
        if finding == "verified":
            matched.append(message)
        elif finding == "mismatch":
            mismatches.append(message)
        elif finding == "missing_information":
            missing_fields.append(message)
        else:
            review_flags.append(message)

    if not extracted_data.get("document_readable", True):
        note = extracted_data.get("readability_notes") or "Document image/PDF could not be read reliably."
        add_check("document_readability", "needs_review", f"Document is unreadable or unclear: {note}")

    # 1. Required fields presence and confidence checks
    required_keys = _REQUIRED_FIELDS_BY_TYPE[document_type]
    for key in required_keys:
        field = extracted_data.get(key)
        if not isinstance(field, dict):
            add_check(f"missing_{key}", "missing_information", f"Required field '{key}' is missing.")
            continue

        value = field.get("value")
        readable = bool(field.get("readable"))
        confidence = float(field.get("confidence", 0.0))

        if value is None or (isinstance(value, str) and not value.strip()):
            add_check(
                f"missing_{key}",
                "missing_information",
                f"Required field '{key}' was not detected in the uploaded document.",
            )
            continue

        if not readable:
            add_check(
                f"unreadable_{key}",
                "missing_information",
                f"Required field '{key}' is marked unreadable.",
            )
            continue

        if confidence < _LOW_CONFIDENCE_THRESHOLD:
            add_check(
                f"low_confidence_{key}",
                "needs_review",
                f"Field '{key}' has low extraction confidence ({confidence:.2f}); manual review recommended instead of rejection.",
            )

    # 2. Student name consistency against profile and peer uploaded documents
    name_key = _NAME_FIELD_BY_TYPE[document_type]
    name_field = extracted_data.get(name_key)
    if (
        isinstance(name_field, dict)
        and name_field.get("readable")
        and name_field.get("value")
    ):
        extracted_name = str(name_field["value"]).strip()
        norm_extracted = _normalize_name(extracted_name)
        norm_student = _normalize_name(student.full_name)

        if document_type == DocumentType.INCOME_CERTIFICATE:
            # Income certificates may name either the student or parent/guardian.
            if norm_extracted == norm_student:
                add_check(
                    "income_holder_name",
                    "verified",
                    f"Name on Income Certificate matches student profile ('{extracted_name}').",
                )
            else:
                add_check(
                    "income_holder_name",
                    "needs_review",
                    f"Income Certificate names '{extracted_name}', which differs from student '{student.full_name}' (may be parent/guardian name).",
                )
        else:
            if norm_extracted == norm_student:
                add_check(
                    "student_name_profile",
                    "verified",
                    f"Extracted name '{extracted_name}' matches student profile.",
                )
            else:
                add_check(
                    "student_name_profile",
                    "mismatch",
                    f"Name mismatch on {document_type.value}: extracted '{extracted_name}', expected '{student.full_name}'.",
                )

            for peer_type, peer_name in _extract_peer_names(other_documents):
                if _normalize_name(peer_name) != norm_extracted:
                    add_check(
                        f"name_vs_{peer_type.name.lower()}",
                        "mismatch",
                        f"Name differs between {document_type.value} ('{extracted_name}') and {peer_type.value} ('{peer_name}').",
                    )

    # 3. Document-type-specific deterministic validations
    if document_type == DocumentType.INCOME_CERTIFICATE:
        inc_field = extracted_data.get("annual_income")
        if isinstance(inc_field, dict) and inc_field.get("readable") and inc_field.get("value") is not None:
            cert_income = _parse_int_amount(inc_field["value"])
            if cert_income is None:
                add_check(
                    "income_parse",
                    "needs_review",
                    f"Could not parse annual income value '{inc_field['value']}' deterministically.",
                )
            elif student.annual_family_income is None:
                add_check(
                    "income_profile_missing",
                    "needs_review",
                    f"Income Certificate lists Rs. {cert_income:,}; complete declared family income in your profile to verify consistency.",
                )
            elif cert_income != student.annual_family_income:
                add_check(
                    "income_consistency",
                    "mismatch",
                    f"Income mismatch: certificate shows Rs. {cert_income:,}, while declared profile income is Rs. {student.annual_family_income:,}.",
                )
            else:
                add_check(
                    "income_consistency",
                    "verified",
                    f"Income on certificate (Rs. {cert_income:,}) matches declared profile income.",
                )

        issue_field = extracted_data.get("issue_date")
        if isinstance(issue_field, dict) and issue_field.get("readable") and issue_field.get("value"):
            parsed_issue = _parse_issue_date(issue_field["value"])
            if parsed_issue is None:
                add_check(
                    "income_issue_date_parse",
                    "needs_review",
                    "Income Certificate issue date format could not be parsed; verify manually.",
                )
            elif (eval_today - parsed_issue).days > 365:
                add_check(
                    "income_issue_date_age",
                    "needs_review",
                    f"Income Certificate issue date ({parsed_issue.isoformat()}) is over 1 year old; confirm current-cycle MeeSeva validity.",
                )
            else:
                add_check(
                    "income_issue_date_recent",
                    "verified",
                    f"Income Certificate issue date ({parsed_issue.isoformat()}) is within the current 12-month window.",
                )

    elif document_type == DocumentType.CASTE_CERTIFICATE:
        cat_field = extracted_data.get("category")
        if isinstance(cat_field, dict) and cat_field.get("readable") and cat_field.get("value"):
            extracted_cat = str(cat_field["value"]).strip()
            if not student.category or not student.category.strip():
                add_check(
                    "category_profile_missing",
                    "needs_review",
                    f"Caste Certificate lists '{extracted_cat}'; complete social category in your profile to verify consistency.",
                )
            elif _normalize_category(extracted_cat) == _normalize_category(student.category):
                add_check(
                    "category_consistency",
                    "verified",
                    f"Extracted category '{extracted_cat}' aligns with profile category '{student.category}'.",
                )
            else:
                add_check(
                    "category_consistency",
                    "mismatch",
                    f"Category mismatch: Caste Certificate lists '{extracted_cat}', while profile specifies '{student.category}'.",
                )

    elif document_type == DocumentType.BANK_PASSBOOK:
        ifsc_field = extracted_data.get("ifsc")
        if isinstance(ifsc_field, dict) and ifsc_field.get("readable") and ifsc_field.get("value"):
            ifsc_code = str(ifsc_field["value"]).strip().upper()
            if _IFSC_REGEX.fullmatch(ifsc_code):
                add_check(
                    "ifsc_format",
                    "verified",
                    f"IFSC code '{ifsc_code}' matches the valid 11-character format.",
                )
            else:
                add_check(
                    "ifsc_format",
                    "mismatch",
                    f"Invalid IFSC format '{ifsc_code}'; expected 11 characters (4 letters, '0', 6 alphanumeric).",
                )

    # 4. Aggregate final finding and DocumentVerificationStatus
    if mismatches:
        classification: FindingClassification = "mismatch"
        doc_status = DocumentVerificationStatus.MISMATCH
        summary = mismatches[0]
    elif missing_fields:
        classification = "missing_information"
        doc_status = DocumentVerificationStatus.MISSING_INFORMATION
        summary = missing_fields[0]
    elif review_flags:
        classification = "needs_review"
        doc_status = DocumentVerificationStatus.NEEDS_REVIEW
        summary = review_flags[0]
    else:
        classification = "verified"
        doc_status = DocumentVerificationStatus.VERIFIED
        summary = (
            f"All required visible fields extracted cleanly and consistent with profile for {document_type.value}."
        )

    findings = ValidationFindings(
        classification=classification,
        summary=summary,
        matched_checks=matched,
        mismatches=mismatches,
        missing_fields=missing_fields,
        review_flags=review_flags,
        checks=checks,
    )
    return findings, doc_status
