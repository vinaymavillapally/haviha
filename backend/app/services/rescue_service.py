"""Orchestration service for Phase 8 Scholarship Rescue Assistant & Letter Generator."""

from __future__ import annotations

from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.application import Application
from app.models.enums import ApplicationStatus
from app.models.scholarship import Scholarship
from app.models.student import StudentProfile
from app.schemas.eligibility import EligibilityStudentInput
from app.schemas.rescue import (
    GenerationMode,
    LetterType,
    PreferredLanguage,
    RescueAskRequest,
    RescueAskResponse,
    RescueLetterRequest,
    RescueLetterResponse,
)
from app.services.eligibility_service import evaluate_eligibility
from app.services.gemini_vision_service import GeminiAnalysisError
from app.services.health_report_service import evaluate_student_application_health
from app.services.rescue_gemini_service import (
    generate_rescue_explanation_with_gemini,
    generate_rescue_letter_with_gemini,
)
from app.services.rescue_knowledge_base import (
    RESCUE_KNOWLEDGE_BASE,
    RescueScenarioEntry,
    mask_sensitive_numbers,
)

_QUESTION_KEYWORDS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("income_certificate_mismatch", ("income", "salary", "ఆదాయ")),
    ("caste_category_mismatch", ("caste", "category", "community", "కుల")),
    ("invalid_bank_details", ("bank", "ifsc", "passbook", "account", "బ్యాంక్")),
    ("name_mismatch", ("name mismatch", "spelling", "aadhaar", "ssc", "పేరు")),
    ("missing_documents", ("missing", "upload", "document", "unreadable", "పత్ర")),
    ("institution_verification_pending", ("institute", "college", "principal", "కళాశాల")),
    ("department_verification_pending", ("department", "welfare office", "officer", "విభాగ")),
    ("attendance_related_rejection", ("attendance", "75%", "హాజరు")),
    ("eligibility_related_rejection", ("eligible", "eligibility", "ineligible", "quota", "course", "అర్హత")),
    ("application_rejected", ("reject", "rejected", "rejection", "denied", "తిరస్కర")),
)

_GENERIC_NOTE_MARKERS = frozenset(
    {
        "application recorded with initial status 'rejected'.",
        "rejected",
        "application rejected.",
        "status changed to rejected.",
    }
)


def _get_student_or_404(db: Session, student_id: int) -> StudentProfile:
    student = db.get(StudentProfile, student_id)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student profile {student_id} not found.",
        )
    return student


def _get_application_for_student(
    db: Session,
    *,
    student_id: int,
    application_id: int | None,
) -> tuple[Application | None, list[Application]]:
    applications = list(
        db.scalars(
            select(Application)
            .options(
                selectinload(Application.scholarship).selectinload(Scholarship.criteria),
                selectinload(Application.events),
            )
            .where(Application.student_id == student_id)
            .order_by(Application.id.desc())
        ).all()
    )
    if application_id is not None:
        match = next((app for app in applications if app.id == application_id), None)
        if match is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Application {application_id} not found for student {student_id}.",
            )
        return match, applications

    if len(applications) == 1:
        return applications[0], applications
    return None, applications


def _detect_scenarios_and_evidence(
    *,
    student: StudentProfile,
    primary_app: Application | None,
    all_apps: list[Application],
    health_issues: list[Any],
    failed_eligibility: list[str],
    text_query: str,
) -> tuple[list[str], bool, list[str], list[str], list[str]]:
    """Derive matched KB keys, reason_verified flag, evidence, possible explanations, sources."""
    scenarios: list[str] = []
    evidence: list[str] = []
    possible: list[str] = []
    sources: list[str] = []
    reason_verified = False

    def _add_scenario(key: str) -> None:
        if key in RESCUE_KNOWLEDGE_BASE and key not in scenarios:
            scenarios.append(key)
            ref = RESCUE_KNOWLEDGE_BASE[key].source_reference
            if ref and ref not in sources:
                sources.append(ref)

    # 1. Application status and event facts
    target_apps = [primary_app] if primary_app is not None else all_apps
    for app in target_apps:
        evidence.append(
            mask_sensitive_numbers(
                f"Application '{app.application_reference}' for '{app.scholarship.name}' has status '{app.status.value}'."
            )
        )
        if app.status in {
            ApplicationStatus.SUBMITTED,
            ApplicationStatus.INSTITUTE_VERIFICATION,
        }:
            _add_scenario("institution_verification_pending")
            reason_verified = True
        elif app.status == ApplicationStatus.DEPARTMENT_VERIFICATION:
            _add_scenario("department_verification_pending")
            reason_verified = True
        elif app.status == ApplicationStatus.REJECTED:
            _add_scenario("application_rejected")

        for event in app.events:
            desc = mask_sensitive_numbers(event.description.strip())
            if desc:
                evidence.append(
                    f"Timeline [{event.new_status.value}]: {desc}"
                )
            lowered_desc = desc.lower()
            if event.new_status == ApplicationStatus.REJECTED and (
                lowered_desc not in _GENERIC_NOTE_MARKERS and len(lowered_desc) > 12
            ):
                for key, keywords in _QUESTION_KEYWORDS:
                    if key != "application_rejected" and any(kw in lowered_desc for kw in keywords):
                        _add_scenario(key)
                        reason_verified = True

    # 2. Document health findings (deterministic Phase 6 + 7 facts)
    for issue in health_issues:
        evidence.append(mask_sensitive_numbers(f"Document Health [{issue.severity}]: {issue.message}"))
        code = issue.code.lower()
        if code == "income_consistency":
            _add_scenario("income_certificate_mismatch")
            reason_verified = True
        elif code == "category_consistency":
            _add_scenario("caste_category_mismatch")
            reason_verified = True
        elif code == "ifsc_format" or (
            issue.affected_document and issue.affected_document.value == "Bank passbook" and issue.is_blocking
        ):
            _add_scenario("invalid_bank_details")
            reason_verified = True
        elif code == "student_name_profile" or code.startswith("name_vs_"):
            _add_scenario("name_mismatch")
            reason_verified = True
        elif issue.is_blocking and (code.startswith("missing_") or code.startswith("unreadable_") or code == "document_readability"):
            _add_scenario("missing_documents")
            reason_verified = True

    # 3. Eligibility engine failures
    for failure in failed_eligibility:
        evidence.append(mask_sensitive_numbers(f"Eligibility check: {failure}"))
        _add_scenario("eligibility_related_rejection")
        reason_verified = True

    # 4. Question / additional-context keywords (only mark verified if backed by DB evidence!)
    lowered_q = text_query.lower()
    has_rejected_app = any(app.status == ApplicationStatus.REJECTED for app in target_apps)
    asked_about_rejection = any(
        kw in lowered_q for kw in _QUESTION_KEYWORDS[-1][1]
    )
    for key, keywords in _QUESTION_KEYWORDS:
        if key == "application_rejected" and target_apps and not has_rejected_app:
            continue
        if any(kw in lowered_q for kw in keywords):
            _add_scenario(key)

    # Reject claim guard: if user asks about rejection when application is NOT rejected
    if asked_about_rejection and not has_rejected_app:
        evidence.append(
            "Note: No linked application in HAVIHA currently has status 'Rejected'."
        )

    # If application IS Rejected (or user asks why rejected) with no confirmed root cause:
    if ("application_rejected" in scenarios or not scenarios) and not reason_verified:
        possible.extend(
            [
                "Unverified possibility: Income or Caste certificate mismatch or exceeding category ceiling.",
                "Unverified possibility: Aadhaar-SSC student name discrepancy or invalid bank IFSC/DBT details.",
                "Unverified possibility: Institution/department attendance requirement (<75% quarterly attendance) or incomplete verification.",
            ]
        )

    if not scenarios:
        # Default fallback scenario if question didn't hit a specific keyword and no issues exist
        _add_scenario("missing_documents" if health_issues else "application_rejected")

    # Add scholarship source_url if present on primary app
    if primary_app is not None and primary_app.scholarship.source_url:
        s_url = primary_app.scholarship.source_url
        if s_url not in sources:
            sources.append(s_url)

    return scenarios, reason_verified, evidence, possible, sources


def _build_safe_prompt_context(
    *,
    student: StudentProfile,
    primary_app: Application | None,
    health_score: int,
    health_status: str,
    checklist: list[Any],
    scenarios: list[str],
    reason_verified: bool,
    evidence: list[str],
    possible: list[str],
    sources: list[str],
) -> dict[str, Any]:
    """Assemble PII-minimized context dictionary safe to send to Gemini."""
    kb_entries = [
        {
            "key": key,
            "title": RESCUE_KNOWLEDGE_BASE[key].title,
            "official_rule_documented": RESCUE_KNOWLEDGE_BASE[key].is_documented_official_rule,
            "summary": RESCUE_KNOWLEDGE_BASE[key].summary_en,
            "source_reference": RESCUE_KNOWLEDGE_BASE[key].source_reference,
        }
        for key in scenarios
        if key in RESCUE_KNOWLEDGE_BASE
    ]
    return {
        "student": {
            "full_name": student.full_name,
            "state": student.state,
            "district": student.district,
            "category": student.category,
            "course": student.course,
            "current_year": student.current_year,
            "institution_name": student.institution_name,
        },
        "application": (
            {
                "application_reference": primary_app.application_reference,
                "status": primary_app.status.value,
                "scholarship_name": primary_app.scholarship.name,
                "provider": primary_app.scholarship.provider,
                "academic_year": primary_app.scholarship.academic_year,
            }
            if primary_app is not None
            else None
        ),
        "health_summary": {
            "score": health_score,
            "status": health_status,
            "top_checklist_actions": [
                mask_sensitive_numbers(item.recommended_action) for item in checklist[:5]
            ],
        },
        "reason_verified_in_records": reason_verified,
        "confirmed_evidence": [mask_sensitive_numbers(e) for e in evidence],
        "possible_unverified_explanations": possible,
        "matched_knowledge_base": kb_entries,
        "verified_source_urls": sources,
    }


def _fallback_ask_content(
    *,
    preferred_language: PreferredLanguage,
    primary_app: Application | None,
    scenarios: list[str],
    reason_verified: bool,
    checklist: list[Any],
    possible: list[str],
) -> tuple[str, str, list[str], str]:
    """Build deterministic grounded explanation & steps when Gemini is unavailable."""
    entries: list[RescueScenarioEntry] = [
        RESCUE_KNOWLEDGE_BASE[k] for k in scenarios if k in RESCUE_KNOWLEDGE_BASE
    ]
    is_te = preferred_language == "Telugu"

    summaries = [e.summary_te if is_te else e.summary_en for e in entries]
    if primary_app is not None:
        if is_te:
            status_line = (
                f"మీ దరఖాస్తు ({primary_app.application_reference} - {primary_app.scholarship.name}) "
                f"ప్రస్తుత స్థితి: '{primary_app.status.value}'."
            )
        else:
            status_line = (
                f"Your tracked application ({primary_app.application_reference} for "
                f"{primary_app.scholarship.name}) currently has status '{primary_app.status.value}'."
            )
        explanation = f"{status_line} " + " ".join(summaries)
    else:
        explanation = " ".join(summaries)

    primary_entry = entries[0]
    if reason_verified:
        likely_reason = (
            f"నిర్ధారిత అంశం: {primary_entry.summary_te}"
            if is_te
            else f"Confirmed from your HAVIHA records: {primary_entry.title}."
        )
    else:
        likely_reason = (
            "మీ ఖాతాలో ఖచ్చితమైన అధికారిక తిరస్కరణ కారణం నమోదు కాలేదు; "
            "దరఖాస్తు స్థితి లేదా అధికారిక పోర్టల్ వివరాలను ధృవీకరించాలి."
            if is_te
            else (
                "Exact official reason is not confirmed in recorded HAVIHA events; "
                "below are documented possibilities requiring portal/officer verification."
            )
        )

    steps: list[str] = []
    if not is_te:
        for item in checklist:
            if item.is_blocking and item.recommended_action not in steps:
                steps.append(mask_sensitive_numbers(item.recommended_action))
    for e in entries:
        for step in (e.steps_te if is_te else e.steps_en):
            if step not in steps:
                steps.append(step)
    if not steps and possible:
        steps = possible[:3]

    disclaimer = (
        "గమనిక: HAVIHA మీ నమోదైన పత్రాలు మరియు దరఖాస్తు వివరాల ఆధారంగా మార్గదర్శకత్వం అందిస్తుంది; "
        "తుది అర్హత మరియు ఆమోదం అధికారిక తెలంగాణ స్కాలర్‌షిప్ పోర్టల్ మరియు సంబంధిత అధికారి నిర్ణయంపై ఆధారపడి ఉంటాయి."
        if is_te
        else (
            "Disclaimer: HAVIHA explains recorded verification findings and documented scheme rules only. "
            "Unverified causes require confirmation on the official Telangana ePASS portal or with your "
            "institution/department officer, and approval cannot be guaranteed."
        )
    )
    return explanation, likely_reason, steps[:6], disclaimer


def _fallback_letter_content(
    *,
    student: StudentProfile,
    primary_app: Application | None,
    letter_type: LetterType,
    preferred_language: PreferredLanguage,
    issue_summary: str,
    requested_action: str,
) -> tuple[str, str, str]:
    """Deterministic formal grievance/follow-up letter template in English or Telugu."""
    app_ref = primary_app.application_reference if primary_app else "Not yet linked in HAVIHA"
    scheme_name = (
        primary_app.scholarship.name
        if primary_app
        else "Applicable Telangana Scholarship Scheme"
    )

    course_label = student.course or "Course not yet specified"
    year_label = (
        str(student.current_year) if student.current_year is not None else "Not specified"
    )
    institution_label = student.institution_name or "Institution not yet specified"
    district_label = student.district or "District not specified"
    state_label = student.state or "Telangana"
    category_label = student.category or "Category not specified"

    if preferred_language == "Telugu":
        subjects_te: dict[LetterType, str] = {
            "institute_verification_follow_up": f"విషయం: స్కాలర్‌షిప్ దరఖాస్తు ({app_ref}) సంస్థ స్థాయి ధృవీకరణపై అభ్యర్థన",
            "department_verification_follow_up": f"విషయం: స్కాలర్‌షిప్ దరఖాస్తు ({app_ref}) విభాగీయ ధృవీకరణ స్థితిపై వినతి",
            "missing_document_clarification": f"విషయం: స్కాలర్‌షిప్ దరఖాస్తు ({app_ref}) పత్రాల స్పష్టత / సమర్పణపై అభ్యర్థన",
            "incorrect_application_details_correction": f"విషయం: స్కాలర్‌షిప్ దరఖాస్తు ({app_ref}) వివరాల సవరణపై వినతి",
            "rejection_clarification_request": f"విషయం: స్కాలర్‌షిప్ దరఖాస్తు ({app_ref}) తిరస్కరణ కారణంపై వివరణ అభ్యర్థన",
        }
        salutation = "గౌరవనీయ స్కాలర్‌షిప్ ధృవీకరణ అధికారి / ప్రిన్సిపాల్ గారికి,"
        body = (
            f"{salutation}\n\n"
            f"నేను {student.full_name}, {institution_label} ({district_label}, {state_label}) లో "
            f"{course_label} ({year_label}వ సంవత్సరం) చదువుతున్నాను (వర్గం: {category_label}).\n\n"
            f"నా {scheme_name} దరఖాస్తు (రిఫరెన్స్ నంబర్: {app_ref}) కు సంబంధించి ఈ క్రింది అంశాన్ని "
            f"మీ దృష్టికి తీసుకువస్తున్నాను:\n"
            f"- అంశం / సమస్య: {issue_summary}\n"
            f"- అభ్యర్థన: {requested_action}\n\n"
            f"దయచేసి నా దరఖాస్తును పరిశీలించి తగిన సహాయం చేయగలరని మనవి.\n\n"
            f"ధన్యవాదాలతో,\n"
            f"{student.full_name}\n"
            f"{course_label}, సంవత్సరం {year_label}\n"
            f"{institution_label}\n"
            f"దరఖాస్తు రిఫరెన్స్: {app_ref}"
        )
        return subjects_te[letter_type], salutation, body

    subjects_en: dict[LetterType, str] = {
        "institute_verification_follow_up": f"Request for Institution Verification of Scholarship Application ({app_ref})",
        "department_verification_follow_up": f"Follow-Up on Department Verification for Scholarship Application ({app_ref})",
        "missing_document_clarification": f"Clarification and Submission Regarding Supporting Documents ({app_ref})",
        "incorrect_application_details_correction": f"Request for Correction of Application / Document Details ({app_ref})",
        "rejection_clarification_request": f"Request for Clarification on Rejection Status ({app_ref})",
    }
    salutation = "To the Concerned Scholarship Verification Officer / Nodal Officer,"
    body = (
        f"{salutation}\n\n"
        f"Subject: {subjects_en[letter_type]}\n\n"
        f"Respected Sir/Madam,\n\n"
        f"I am {student.full_name}, currently enrolled in {course_label} (Year {year_label}) "
        f"at {institution_label}, {district_label}, {state_label} (Category: {category_label}).\n\n"
        f"I am writing regarding my application for {scheme_name} (Application Reference: {app_ref}). "
        f"Summary of issue: {issue_summary}\n\n"
        f"Requested action: {requested_action}\n\n"
        f"I kindly request you to review my application records and guide me on any further formalities needed. "
        f"I remain ready to provide any supporting documents required by your office.\n\n"
        f"Thanking you,\n"
        f"Yours sincerely,\n"
        f"{student.full_name}\n"
        f"{course_label} (Year {year_label}), {institution_label}\n"
        f"Application Reference: {app_ref}"
    )
    return subjects_en[letter_type], salutation, body


def ask_rescue_assistant(
    db: Session,
    payload: RescueAskRequest,
) -> RescueAskResponse:
    """Answer a student's rejection, delay, or correction question using grounded context."""
    student = _get_student_or_404(db, payload.student_id)
    primary_app, all_apps = _get_application_for_student(
        db, student_id=student.id, application_id=payload.application_id
    )

    health = evaluate_student_application_health(
        db,
        student.id,
        scholarship_id=primary_app.scholarship_id if primary_app else None,
    )

    failed_eligibility: list[str] = []
    if primary_app is not None:
        elig_resp = evaluate_eligibility(
            db,
            student_profile=EligibilityStudentInput(
                state=student.state,
                category=student.category,
                annual_family_income=student.annual_family_income,
                course=student.course,
                current_year=student.current_year,
            ),
            selected_scholarship_id=primary_app.scholarship_id,
        )
        if elig_resp.selected_scholarship is not None:
            failed_eligibility = elig_resp.selected_scholarship.failed_criteria

    sanitized_question = mask_sensitive_numbers(payload.question)
    scenarios, reason_verified, evidence, possible, sources = _detect_scenarios_and_evidence(
        student=student,
        primary_app=primary_app,
        all_apps=all_apps,
        health_issues=health.issues,
        failed_eligibility=failed_eligibility,
        text_query=sanitized_question,
    )

    safe_context = _build_safe_prompt_context(
        student=student,
        primary_app=primary_app,
        health_score=health.health_score,
        health_status=health.health_status,
        checklist=health.correction_checklist,
        scenarios=scenarios,
        reason_verified=reason_verified,
        evidence=evidence,
        possible=possible,
        sources=sources,
    )

    ai_used = False
    generation_mode: GenerationMode = "deterministic_fallback"
    fallback_reason: str | None = None

    fb_explanation, fb_reason, fb_steps, fb_disclaimer = _fallback_ask_content(
        preferred_language=payload.preferred_language,
        primary_app=primary_app,
        scenarios=scenarios,
        reason_verified=reason_verified,
        checklist=health.correction_checklist,
        possible=possible,
    )

    try:
        draft = generate_rescue_explanation_with_gemini(
            safe_context=safe_context,
            question=sanitized_question,
            preferred_language=payload.preferred_language,
        )
        explanation = mask_sensitive_numbers(draft.explanation)
        likely_reason = mask_sensitive_numbers(draft.likely_reason)
        steps = [mask_sensitive_numbers(s) for s in draft.recommended_steps if s.strip()] or fb_steps
        disclaimer = mask_sensitive_numbers(draft.uncertainty_note or fb_disclaimer)
        ai_used = True
        generation_mode = "gemini_grounded"
    except GeminiAnalysisError as exc:
        explanation = fb_explanation
        likely_reason = fb_reason
        steps = fb_steps
        disclaimer = fb_disclaimer
        fallback_reason = str(exc)

    return RescueAskResponse(
        student_id=student.id,
        application_id=primary_app.id if primary_app else None,
        application_reference=primary_app.application_reference if primary_app else None,
        application_status=primary_app.status if primary_app else None,
        scholarship_name=primary_app.scholarship.name if primary_app else None,
        preferred_language=payload.preferred_language,
        detected_scenarios=scenarios,
        reason_verified=reason_verified,
        explanation=mask_sensitive_numbers(explanation),
        likely_reason=mask_sensitive_numbers(likely_reason),
        recommended_next_steps=[mask_sensitive_numbers(s) for s in steps],
        supporting_evidence=[mask_sensitive_numbers(e) for e in evidence],
        possible_explanations=[mask_sensitive_numbers(p) for p in possible],
        uncertainty_disclaimer=mask_sensitive_numbers(disclaimer),
        source_references=sources,
        ai_used=ai_used,
        generation_mode=generation_mode,
        fallback_reason=fallback_reason,
    )


def generate_rescue_letter(
    db: Session,
    payload: RescueLetterRequest,
) -> RescueLetterResponse:
    """Generate a formal English or Telugu grievance/follow-up letter from verified records."""
    student = _get_student_or_404(db, payload.student_id)
    primary_app, all_apps = _get_application_for_student(
        db, student_id=student.id, application_id=payload.application_id
    )
    health = evaluate_student_application_health(
        db,
        student.id,
        scholarship_id=primary_app.scholarship_id if primary_app else None,
    )

    sanitized_extra = (
        mask_sensitive_numbers(payload.additional_context)
        if payload.additional_context
        else None
    )
    scenarios, reason_verified, evidence, possible, sources = _detect_scenarios_and_evidence(
        student=student,
        primary_app=primary_app,
        all_apps=all_apps,
        health_issues=health.issues,
        failed_eligibility=[],
        text_query=f"{payload.letter_type} {sanitized_extra or ''}",
    )

    # Derive grounded issue_summary and requested_action
    blocking_issues = [i for i in health.issues if i.is_blocking]
    if blocking_issues:
        issue_summary = "; ".join(mask_sensitive_numbers(i.message) for i in blocking_issues[:3])
    elif primary_app is not None:
        issue_summary = (
            f"Application {primary_app.application_reference} is currently in "
            f"'{primary_app.status.value}' status."
        )
    else:
        issue_summary = "Requesting verification review and status clarification for my scholarship records."

    if sanitized_extra:
        issue_summary = f"{issue_summary} Additional context: {sanitized_extra}"

    action_map: dict[LetterType, tuple[str, str]] = {
        "institute_verification_follow_up": (
            "Please verify my academic/fee records and forward my application on the scholarship portal.",
            "దయచేసి నా కళాశాల/ఫీజు వివరాలను పరిశీలించి నా దరఖాస్తును తదుపరి దశకు ఫార్వర్డ్ చేయగలరు.",
        ),
        "department_verification_follow_up": (
            "Please review the current department verification stage of my application and advise if any further action is required.",
            "దయచేసి విభాగ స్థాయిలో ఉన్న నా దరఖాస్తు స్థితిని పరిశీలించి తదుపరి చర్యల గురించి తెలియజేయగలరు.",
        ),
        "missing_document_clarification": (
            "Please accept and review the clarified/uploaded supporting documents for my application.",
            "దయచేసి నా దరఖాస్తుకు సంబంధించిన సహాయక పత్రాలను స్వీకరించి పరిశీలించగలరు.",
        ),
        "incorrect_application_details_correction": (
            "Please enable correction or consider my updated verified details to resolve the discrepancy in my records.",
            "దయచేసి నా దరఖాస్తు/పత్రాలలో ఉన్న వివరాల తేడాను సరిదిద్దేందుకు తగిన చర్యలు తీసుకోగలరు.",
        ),
        "rejection_clarification_request": (
            "Please provide the specific documented ground for the rejection status and advise on permissible next steps.",
            "దయచేసి నా దరఖాస్తు తిరస్కరణకు గల స్పష్టమైన కారణాన్ని తెలియజేసి, తదుపరి అవకాశాలపై మార్గదర్శకత్వం అందించగలరు.",
        ),
    }
    req_en, req_te = action_map[payload.letter_type]
    requested_action = req_te if payload.preferred_language == "Telugu" else req_en

    safe_context = _build_safe_prompt_context(
        student=student,
        primary_app=primary_app,
        health_score=health.health_score,
        health_status=health.health_status,
        checklist=health.correction_checklist,
        scenarios=scenarios,
        reason_verified=reason_verified,
        evidence=evidence,
        possible=possible,
        sources=sources,
    )

    fb_subject, fb_salutation, fb_body = _fallback_letter_content(
        student=student,
        primary_app=primary_app,
        letter_type=payload.letter_type,
        preferred_language=payload.preferred_language,
        issue_summary=issue_summary,
        requested_action=requested_action,
    )

    ai_used = False
    generation_mode: GenerationMode = "deterministic_fallback"
    fallback_reason: str | None = None

    try:
        draft = generate_rescue_letter_with_gemini(
            safe_context=safe_context,
            letter_type=payload.letter_type,
            preferred_language=payload.preferred_language,
            additional_context=sanitized_extra,
        )
        subject = mask_sensitive_numbers(draft.subject)
        salutation = mask_sensitive_numbers(draft.salutation)
        letter_body = mask_sensitive_numbers(draft.letter_body)
        final_issue = mask_sensitive_numbers(draft.issue_summary)
        final_action = mask_sensitive_numbers(draft.requested_action)
        ai_used = True
        generation_mode = "gemini_grounded"
    except GeminiAnalysisError as exc:
        subject = mask_sensitive_numbers(fb_subject)
        salutation = mask_sensitive_numbers(fb_salutation)
        letter_body = mask_sensitive_numbers(fb_body)
        final_issue = mask_sensitive_numbers(issue_summary)
        final_action = mask_sensitive_numbers(requested_action)
        fallback_reason = str(exc)

    placeholders_notice = (
        "Officer names, designations, office street addresses, and phone/email contacts are intentionally left generic because verified officer contact details are not stored in HAVIHA."
        if payload.preferred_language == "English"
        else "అధికారి పేరు, హోదా, కార్యాలయ చిరునామా మరియు ఫోన్/ఇమెయిల్ వివరాలు HAVIHA డేటాబేస్‌లో లేనందున సాధారణంగా ఉంచబడ్డాయి; సమర్పించే ముందు సంబంధిత అధికారి వివరాలను జోడించండి."
    )

    return RescueLetterResponse(
        student_id=student.id,
        application_id=primary_app.id if primary_app else None,
        application_reference=primary_app.application_reference if primary_app else None,
        scholarship_name=primary_app.scholarship.name if primary_app else None,
        letter_type=payload.letter_type,
        preferred_language=payload.preferred_language,
        subject=subject,
        salutation=salutation,
        letter_body=letter_body,
        issue_summary=final_issue,
        requested_action=final_action,
        supporting_evidence=[mask_sensitive_numbers(e) for e in evidence],
        placeholders_notice=placeholders_notice,
        ai_used=ai_used,
        generation_mode=generation_mode,
        fallback_reason=fallback_reason,
    )
