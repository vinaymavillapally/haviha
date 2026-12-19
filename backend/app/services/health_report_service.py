"""Deterministic Application Health Report engine for HAVIHA."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.application import Application
from app.models.document import Document
from app.models.enums import DocumentType, DocumentVerificationStatus
from app.models.scholarship import Scholarship
from app.models.student import StudentProfile
from app.schemas.health_report import (
    ApplicationHealthReportResponse,
    CorrectionChecklistItem,
    DocumentCompletenessSummary,
    DocumentRequirementAssessment,
    DocumentSlotHealth,
    HealthIssue,
    HealthScoreBreakdown,
    HealthStatus,
    IssueSeverity,
    RequirementStatus,
)

CORE_DOCUMENT_ORDER: tuple[DocumentType, ...] = (
    DocumentType.AADHAAR,
    DocumentType.INCOME_CERTIFICATE,
    DocumentType.CASTE_CERTIFICATE,
    DocumentType.SSC_MEMO,
    DocumentType.BANK_PASSBOOK,
    DocumentType.FEE_RECEIPT,
)

# Slot contribution ratios prior to confirmed-mismatch penalties.
_STATUS_WEIGHTS: dict[DocumentVerificationStatus, float] = {
    DocumentVerificationStatus.VERIFIED: 1.00,
    DocumentVerificationStatus.NEEDS_REVIEW: 0.70,
    DocumentVerificationStatus.PENDING: 0.55,
    DocumentVerificationStatus.MISSING_INFORMATION: 0.30,
    DocumentVerificationStatus.NEEDS_ACTION: 0.30,
    DocumentVerificationStatus.MISMATCH: 0.10,
    DocumentVerificationStatus.MISSING: 0.00,
}

_MISMATCH_PENALTY_PER_DOC = 15

_SEVERITY_RANK: dict[IssueSeverity, int] = {
    "critical": 0,
    "high": 1,
    "medium": 2,
    "low": 3,
}

_NON_CASTE_CATEGORIES = frozenset({"ebc", "oc-ebc", "economically backward", "general", "oc"})
_CASTE_SCHEME_CATEGORIES = frozenset({"SC", "ST", "BC"})


def _get_student_or_404(db: Session, student_id: int) -> StudentProfile:
    student = db.get(StudentProfile, student_id)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student profile {student_id} not found.",
        )
    return student


def _get_scholarship_or_404(db: Session, scholarship_id: int) -> Scholarship:
    stmt = (
        select(Scholarship)
        .options(selectinload(Scholarship.criteria))
        .where(Scholarship.id == scholarship_id)
    )
    scholarship = db.scalars(stmt).first()
    if scholarship is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Scholarship {scholarship_id} not found.",
        )
    return scholarship


def _select_latest_documents_by_type(
    documents: list[Document],
) -> dict[DocumentType, Document]:
    """Return the most recently uploaded Document record for each DocumentType."""
    ordered = sorted(
        documents,
        key=lambda doc: (
            doc.uploaded_at.timestamp() if doc.uploaded_at is not None else 0.0,
            doc.id,
        ),
        reverse=True,
    )
    latest: dict[DocumentType, Document] = {}
    for doc in ordered:
        if doc.document_type not in latest:
            latest[doc.document_type] = doc
    return latest


def _resolve_requirement_statuses(
    student: StudentProfile,
    target_scholarships: list[Scholarship],
) -> tuple[dict[DocumentType, RequirementStatus], list[str], bool]:
    """Determine documented vs not_applicable vs unknown document requirements.

    Never assumes all 6 core documents are mandatory for every scheme when
    authoritative checklists are absent from the database.
    """
    statuses: dict[DocumentType, RequirementStatus] = {
        doc_type: "unknown" for doc_type in CORE_DOCUMENT_ORDER
    }
    limitations: list[str] = []

    if not target_scholarships:
        cat_norm = (student.category or "").strip().lower()
        if cat_norm in _NON_CASTE_CATEGORIES or cat_norm.startswith("ebc"):
            statuses[DocumentType.CASTE_CERTIFICATE] = "not_applicable"
        limitations.append(
            "No target scholarship is linked to this health check; mandatory document "
            "requirements vary by scheme and remain unconfirmed until evaluated against a specific scholarship."
        )
        limitations.append(
            "Complete scheme-specific document checklists (such as disability certificates, "
            "bonafide letters, or overseas admission letters) are not stored in the database."
        )
        return statuses, limitations, False

    has_verified_income_limit = False
    has_aadhaar_ssc_note = False
    has_caste_scheme = False
    has_only_non_caste_schemes = True
    has_partial_or_unverified_scheme = False

    for scheme in target_scholarships:
        if scheme.verification_status != "verified":
            has_partial_or_unverified_scheme = True

        scheme_cat = scheme.category.strip()
        if scheme_cat in _CASTE_SCHEME_CATEGORIES:
            has_caste_scheme = True
            has_only_non_caste_schemes = False
        elif scheme_cat.upper() not in {"EBC", "GENERAL", "OC"}:
            has_only_non_caste_schemes = False

        # Check verified income ceiling criteria in the database
        if scheme.verification_status == "verified" and (
            scheme.income_limit is not None
            or any(c.is_verified and c.income_limit is not None for c in scheme.criteria)
        ):
            has_verified_income_limit = True

        notes_lower = (scheme.eligibility_notes or "").lower()
        if "aadhaar" in notes_lower and "ssc" in notes_lower:
            has_aadhaar_ssc_note = True

    if has_verified_income_limit:
        statuses[DocumentType.INCOME_CERTIFICATE] = "documented"
    if has_aadhaar_ssc_note:
        statuses[DocumentType.AADHAAR] = "documented"
        statuses[DocumentType.SSC_MEMO] = "documented"
    if has_caste_scheme and any(s.verification_status == "verified" for s in target_scholarships):
        statuses[DocumentType.CASTE_CERTIFICATE] = "documented"
    elif has_only_non_caste_schemes:
        statuses[DocumentType.CASTE_CERTIFICATE] = "not_applicable"

    if has_partial_or_unverified_scheme:
        limitations.append(
            "One or more linked scholarships are only partially verified or unverified in the "
            "database; scheme-specific mandatory document lists may include additional requirements."
        )

    unknown_docs = [dt.value for dt, req in statuses.items() if req == "unknown"]
    if unknown_docs:
        limitations.append(
            f"The database does not store an authoritative mandatory document checklist for: "
            f"{', '.join(unknown_docs)}. These are evaluated as HAVIHA core readiness documents "
            f"rather than guaranteed scheme mandates."
        )

    limitations.append(
        "Health checks evaluate visible extraction consistency only and do not verify legal "
        "authenticity, government issuance, or institutional portal submission status."
    )

    mandatory_known = (not unknown_docs) and (not has_partial_or_unverified_scheme)
    return statuses, limitations, mandatory_known


def _map_check_to_checklist_item(
    doc_type: DocumentType,
    doc: Document,
    check: dict[str, Any],
) -> tuple[HealthIssue, CorrectionChecklistItem]:
    """Convert one recorded validation check into a HealthIssue and ChecklistItem."""
    code = str(check.get("code") or "validation_issue")
    check_status = str(check.get("status") or "needs_review")
    message = str(check.get("message") or f"Review required for {doc_type.value}.")

    if check_status == "mismatch":
        if code == "student_name_profile" or code.startswith("name_vs_"):
            severity: IssueSeverity = "critical"
            action = (
                f"Correct the name mismatch on your {doc_type.value} so it matches your "
                f"student profile and other uploaded documents."
            )
        elif code == "income_consistency":
            severity = "critical"
            action = (
                "Resolve the income mismatch by uploading an accurate Income Certificate "
                "or updating your declared annual family income."
            )
        elif code == "category_consistency":
            severity = "critical"
            action = (
                "Resolve the category mismatch between your Caste Certificate and "
                "student profile before submission."
            )
        elif code == "ifsc_format":
            severity = "high"
            action = (
                "Verify the 11-character IFSC code on your Bank Passbook (4 letters, '0', "
                "6 alphanumeric characters) and re-upload a clear page."
            )
        else:
            severity = "high"
            action = f"Review and resolve the inconsistency reported for {doc_type.value}."
        is_blocking = True
    elif check_status == "missing_information":
        severity = "high"
        action = (
            f"Re-upload a clearer {doc_type.value} showing all required fields legibly."
        )
        is_blocking = True
    elif code == "document_readability":
        severity = "high"
        action = (
            f"Re-upload a sharp, readable JPEG, PNG, or PDF copy of your {doc_type.value}."
        )
        is_blocking = True
    elif code.startswith("low_confidence_"):
        severity = "medium"
        action = (
            f"Verify extracted details on {doc_type.value} due to low extraction confidence; "
            f"re-upload a clearer scan if any field is misread."
        )
        is_blocking = False
    elif code == "income_holder_name":
        severity = "medium"
        action = (
            "Confirm that the person named on the Income Certificate is the student or "
            "registered parent/guardian."
        )
        is_blocking = False
    elif code.startswith("income_issue_date"):
        severity = "medium"
        action = (
            "Confirm your Income Certificate meets current-cycle MeeSeva validity rules "
            "and ensure the issue date is clearly visible."
        )
        is_blocking = False
    else:
        severity = "medium"
        action = f"Manually review {doc_type.value} or re-run verification if needed."
        is_blocking = False

    issue = HealthIssue(
        code=code,
        severity=severity,
        affected_document=doc_type,
        message=message,
        is_blocking=is_blocking,
    )
    checklist_item = CorrectionChecklistItem(
        issue=message,
        severity=severity,
        affected_document=doc_type,
        recommended_action=action,
        is_blocking=is_blocking,
    )
    return issue, checklist_item


def _build_issues_and_checklist(
    slots: list[DocumentSlotHealth],
    latest_by_type: dict[DocumentType, Document],
) -> tuple[list[HealthIssue], list[CorrectionChecklistItem]]:
    """Build ordered issues and correction checklist strictly from recorded evidence."""
    issues: list[HealthIssue] = []
    checklist: list[CorrectionChecklistItem] = []

    for slot in slots:
        doc_type = slot.document_type
        doc = latest_by_type.get(doc_type)

        if not slot.uploaded:
            if slot.requirement_status == "not_applicable":
                continue
            if slot.requirement_status == "documented":
                msg = f"Required {doc_type.value} has not been uploaded."
                issues.append(
                    HealthIssue(
                        code=f"missing_{doc_type.name.lower()}",
                        severity="high",
                        affected_document=doc_type,
                        message=msg,
                        is_blocking=True,
                    )
                )
                checklist.append(
                    CorrectionChecklistItem(
                        issue=msg,
                        severity="high",
                        affected_document=doc_type,
                        recommended_action=f"Upload missing {doc_type.value} (JPEG, PNG, or PDF).",
                        is_blocking=True,
                    )
                )
            else:
                msg = (
                    f"{doc_type.value} has not been uploaded "
                    f"(mandatory status unconfirmed in scheme database)."
                )
                issues.append(
                    HealthIssue(
                        code=f"unconfirmed_missing_{doc_type.name.lower()}",
                        severity="medium",
                        affected_document=doc_type,
                        message=msg,
                        is_blocking=False,
                    )
                )
                checklist.append(
                    CorrectionChecklistItem(
                        issue=msg,
                        severity="medium",
                        affected_document=doc_type,
                        recommended_action=(
                            f"Upload {doc_type.value} if required by your target scholarship."
                        ),
                        is_blocking=False,
                    )
                )
            continue

        assert doc is not None
        if doc.verification_status == DocumentVerificationStatus.VERIFIED:
            continue

        if doc.verification_status == DocumentVerificationStatus.PENDING:
            msg = (
                f"{doc_type.value} verification is pending."
                if not doc.analysis_error
                else f"{doc_type.value} verification is pending: {doc.analysis_error}"
            )
            issues.append(
                HealthIssue(
                    code=f"pending_{doc_type.name.lower()}",
                    severity="medium",
                    affected_document=doc_type,
                    message=msg,
                    is_blocking=True,
                )
            )
            checklist.append(
                CorrectionChecklistItem(
                    issue=msg,
                    severity="medium",
                    affected_document=doc_type,
                    recommended_action=(
                        f"Trigger document verification (POST /api/documents/{doc.id}/verify) "
                        f"for {doc_type.value}."
                    ),
                    is_blocking=True,
                )
            )
            continue

        findings = doc.validation_findings if isinstance(doc.validation_findings, dict) else None
        raw_checks = findings.get("checks") if findings else None
        non_verified_checks = [
            c
            for c in (raw_checks or [])
            if isinstance(c, dict) and c.get("status") != "verified"
        ]

        if non_verified_checks:
            for check in non_verified_checks:
                issue, item = _map_check_to_checklist_item(doc_type, doc, check)
                issues.append(issue)
                checklist.append(item)
        else:
            # Evidence fallback when status was set without structured check entries (e.g. Gemini error)
            detail = doc.analysis_error or doc.verification_notes or (
                f"{doc_type.value} has status '{doc.verification_status.value}' without structured check details."
            )
            is_mismatch = doc.verification_status == DocumentVerificationStatus.MISMATCH
            severity: IssueSeverity = "high" if is_mismatch else "medium"
            issues.append(
                HealthIssue(
                    code=f"status_{doc_type.name.lower()}",
                    severity=severity,
                    affected_document=doc_type,
                    message=detail,
                    is_blocking=doc.verification_status
                    in {
                        DocumentVerificationStatus.MISMATCH,
                        DocumentVerificationStatus.MISSING_INFORMATION,
                        DocumentVerificationStatus.NEEDS_ACTION,
                    },
                )
            )
            checklist.append(
                CorrectionChecklistItem(
                    issue=detail,
                    severity=severity,
                    affected_document=doc_type,
                    recommended_action=(
                        f"Retry verification (POST /api/documents/{doc.id}/verify) or "
                        f"re-upload a clear {doc_type.value}."
                    ),
                    is_blocking=doc.verification_status
                    in {
                        DocumentVerificationStatus.MISMATCH,
                        DocumentVerificationStatus.MISSING_INFORMATION,
                        DocumentVerificationStatus.NEEDS_ACTION,
                    },
                )
            )

    doc_pos = {dt: idx for idx, dt in enumerate(CORE_DOCUMENT_ORDER)}
    issues.sort(
        key=lambda i: (
            _SEVERITY_RANK[i.severity],
            doc_pos.get(i.affected_document, 99) if i.affected_document else 99,
        )
    )
    checklist.sort(
        key=lambda c: (
            _SEVERITY_RANK[c.severity],
            doc_pos.get(c.affected_document, 99) if c.affected_document else 99,
        )
    )
    return issues, checklist


def _compute_health_score(
    slots: list[DocumentSlotHealth],
    *,
    verified_count: int,
    pending_count: int,
    review_count: int,
    mismatch_count: int,
    missing_count: int,
) -> tuple[int, HealthStatus, HealthScoreBreakdown, str]:
    """Compute deterministic 0-100 readiness score, status, breakdown, and explanation."""
    applicable_slots = [
        slot
        for slot in slots
        if not (slot.requirement_status == "not_applicable" and not slot.uploaded)
    ]
    if not applicable_slots:
        applicable_slots = slots

    total_weight = sum(
        _STATUS_WEIGHTS[slot.verification_status] for slot in applicable_slots
    )
    base_score = round((total_weight / len(applicable_slots)) * 100.0, 2)
    mismatch_penalty = _MISMATCH_PENALTY_PER_DOC * mismatch_count
    final_score = max(0, min(100, round(base_score - mismatch_penalty)))

    all_applicable_uploaded = all(slot.uploaded for slot in applicable_slots)
    has_missing_info_or_action = any(
        slot.verification_status
        in {
            DocumentVerificationStatus.MISSING_INFORMATION,
            DocumentVerificationStatus.NEEDS_ACTION,
        }
        for slot in applicable_slots
    )

    if final_score < 50 or mismatch_count >= 2:
        health_status: HealthStatus = "Critical"
    elif (
        final_score >= 80
        and mismatch_count == 0
        and pending_count == 0
        and review_count == 0
        and not has_missing_info_or_action
        and all_applicable_uploaded
    ):
        health_status = "Healthy"
    else:
        health_status = "Needs Attention"

    breakdown = HealthScoreBreakdown(
        applicable_slots=len(applicable_slots),
        base_completeness_score=base_score,
        mismatch_penalty=mismatch_penalty,
        final_score=final_score,
    )

    parts: list[str] = [
        f"Score {final_score}/100 ({health_status}): {verified_count} of {len(applicable_slots)} "
        f"applicable core documents verified"
    ]
    if missing_count:
        parts.append(f"{missing_count} missing")
    if pending_count:
        parts.append(f"{pending_count} pending verification")
    if review_count:
        parts.append(f"{review_count} needing review or missing information")
    if mismatch_count:
        parts.append(
            f"{mismatch_count} with confirmed mismatch (-{mismatch_penalty} penalty points)"
        )

    explanation = "; ".join(parts) + "."
    return final_score, health_status, breakdown, explanation


def evaluate_student_application_health(
    db: Session,
    student_id: int,
    *,
    scholarship_id: int | None = None,
) -> ApplicationHealthReportResponse:
    """Dynamically evaluate application readiness from persisted student, doc, and scheme data."""
    student = _get_student_or_404(db, student_id)

    applications = list(
        db.scalars(
            select(Application)
            .options(
                selectinload(Application.scholarship).selectinload(Scholarship.criteria)
            )
            .where(Application.student_id == student.id)
            .order_by(Application.id.asc())
        ).all()
    )

    target_scholarship: Scholarship | None = None
    matching_application: Application | None = None
    if scholarship_id is not None:
        target_scholarship = _get_scholarship_or_404(db, scholarship_id)
        target_scholarships = [target_scholarship]
        matching_application = next(
            (app for app in applications if app.scholarship_id == scholarship_id),
            None,
        )
    elif applications:
        target_scholarships = [app.scholarship for app in applications]
        if len(applications) == 1:
            matching_application = applications[0]
            target_scholarship = applications[0].scholarship
    else:
        target_scholarships = []

    req_statuses, limitations, mandatory_known = _resolve_requirement_statuses(
        student, target_scholarships
    )

    all_docs = list(
        db.scalars(
            select(Document).where(Document.student_id == student.id)
        ).all()
    )
    latest_by_type = _select_latest_documents_by_type(all_docs)

    slots: list[DocumentSlotHealth] = []
    uploaded_documents: list[DocumentType] = []
    missing_documents: list[DocumentType] = []
    pending_documents: list[DocumentType] = []
    verified_documents: list[DocumentType] = []
    review_required_documents: list[DocumentType] = []
    mismatch_documents: list[DocumentType] = []
    not_applicable_documents: list[DocumentType] = []

    for doc_type in CORE_DOCUMENT_ORDER:
        req_status = req_statuses[doc_type]
        doc = latest_by_type.get(doc_type)
        is_uploaded = (
            doc is not None
            and doc.verification_status != DocumentVerificationStatus.MISSING
        )

        if not is_uploaded:
            if req_status == "not_applicable":
                not_applicable_documents.append(doc_type)
            else:
                missing_documents.append(doc_type)
            slots.append(
                DocumentSlotHealth(
                    document_type=doc_type,
                    requirement_status=req_status,
                    uploaded=False,
                    document_id=doc.id if doc else None,
                    file_name=None,
                    verification_status=DocumentVerificationStatus.MISSING,
                    summary=doc.verification_notes if doc else None,
                    uploaded_at=None,
                    verified_at=None,
                )
            )
            continue

        assert doc is not None
        uploaded_documents.append(doc_type)
        v_status = doc.verification_status
        if v_status == DocumentVerificationStatus.VERIFIED:
            verified_documents.append(doc_type)
        elif v_status == DocumentVerificationStatus.PENDING:
            pending_documents.append(doc_type)
        elif v_status == DocumentVerificationStatus.MISMATCH:
            mismatch_documents.append(doc_type)
        elif v_status in {
            DocumentVerificationStatus.NEEDS_REVIEW,
            DocumentVerificationStatus.MISSING_INFORMATION,
            DocumentVerificationStatus.NEEDS_ACTION,
        }:
            review_required_documents.append(doc_type)

        slots.append(
            DocumentSlotHealth(
                document_type=doc_type,
                requirement_status=req_status,
                uploaded=True,
                document_id=doc.id,
                file_name=doc.file_name,
                verification_status=v_status,
                summary=doc.verification_notes,
                uploaded_at=doc.uploaded_at,
                verified_at=doc.verified_at,
            )
        )

    issues, checklist = _build_issues_and_checklist(slots, latest_by_type)
    score, health_status, breakdown, explanation = _compute_health_score(
        slots,
        verified_count=len(verified_documents),
        pending_count=len(pending_documents),
        review_count=len(review_required_documents),
        mismatch_count=len(mismatch_documents),
        missing_count=len(missing_documents),
    )

    total_uploaded_records = sum(
        1
        for doc in all_docs
        if doc.verification_status != DocumentVerificationStatus.MISSING
    )

    summary = DocumentCompletenessSummary(
        total_supported_types=len(CORE_DOCUMENT_ORDER),
        applicable_core_types=breakdown.applicable_slots,
        total_uploaded_records=total_uploaded_records,
        uploaded_documents=uploaded_documents,
        missing_documents=missing_documents,
        pending_documents=pending_documents,
        verified_documents=verified_documents,
        review_required_documents=review_required_documents,
        mismatch_documents=mismatch_documents,
        not_applicable_documents=not_applicable_documents,
        documents=slots,
    )

    assessment = DocumentRequirementAssessment(
        evaluation_scope="scheme_scoped" if target_scholarships else "general_core_baseline",
        mandatory_requirements_known=mandatory_known,
        documented_mandatory_documents=[
            dt for dt in CORE_DOCUMENT_ORDER if req_statuses[dt] == "documented"
        ],
        not_applicable_documents=[
            dt for dt in CORE_DOCUMENT_ORDER if req_statuses[dt] == "not_applicable"
        ],
        unknown_requirement_documents=[
            dt for dt in CORE_DOCUMENT_ORDER if req_statuses[dt] == "unknown"
        ],
        limitations=limitations,
    )

    return ApplicationHealthReportResponse(
        student_id=student.id,
        student_name=student.full_name,
        scholarship_id=target_scholarship.id if target_scholarship else None,
        scholarship_name=target_scholarship.name if target_scholarship else None,
        application_id=matching_application.id if matching_application else None,
        application_ids=[app.id for app in applications],
        document_summary=summary,
        requirement_assessment=assessment,
        health_score=score,
        health_status=health_status,
        score_explanation=explanation,
        score_breakdown=breakdown,
        issues=issues,
        correction_checklist=checklist,
        last_evaluated_at=datetime.now(timezone.utc),
    )
