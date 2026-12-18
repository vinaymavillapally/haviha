"""Domain enumerations shared across ORM models and Pydantic schemas."""

from enum import StrEnum


class DocumentType(StrEnum):
    """Supported core scholarship document types."""

    AADHAAR = "Aadhaar"
    INCOME_CERTIFICATE = "Income certificate"
    CASTE_CERTIFICATE = "Caste certificate"
    SSC_MEMO = "SSC memo"
    BANK_PASSBOOK = "Bank passbook"
    FEE_RECEIPT = "Fee receipt"


class DocumentVerificationStatus(StrEnum):
    """Verification status for a student's document record."""

    PENDING = "Pending"
    VERIFIED = "Verified"
    MISMATCH = "Mismatch"
    MISSING = "Missing"
    MISSING_INFORMATION = "Missing information"
    NEEDS_ACTION = "Needs action"
    NEEDS_REVIEW = "Needs review"


class ApplicationStatus(StrEnum):
    """Supported scholarship application tracking stages."""

    SUBMITTED = "Submitted"
    INSTITUTE_VERIFICATION = "Institute verification"
    DEPARTMENT_VERIFICATION = "Department verification"
    APPROVED = "Approved"
    DISBURSED = "Disbursed"
    REJECTED = "Rejected"
