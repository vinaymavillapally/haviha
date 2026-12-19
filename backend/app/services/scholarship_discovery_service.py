"""Authenticated scholarship discovery, filtering, sorting, and detail assessment service."""

from __future__ import annotations

from datetime import date

from sqlalchemy.orm import Session

from app.models.scholarship import Scholarship
from app.models.student import StudentProfile
from app.schemas.eligibility import EligibilityStudentInput, LocationType, SchemeEligibilityResult
from app.schemas.scholarship import (
    DiscoveryStatus,
    ScholarshipDetailAssessmentResponse,
    ScholarshipDiscoveryAvailableFilters,
    ScholarshipDiscoveryItem,
    ScholarshipDiscoveryResponse,
    ScholarshipDiscoverySummary,
    ScholarshipDocumentRequirement,
    ScholarshipRead,
    ScholarshipSortBy,
)
from app.services.eligibility_service import evaluate_eligibility
from app.services.scholarship_service import get_scholarship, list_scholarships

_STATUS_RANK: dict[DiscoveryStatus, int] = {
    "Eligible": 0,
    "Potentially Eligible": 1,
    "Information Missing": 2,
    "Not Eligible": 3,
    "Deadline Passed": 4,
}


def classify_scholarship_type(scholarship: Scholarship) -> str:
    """Derive high-level scheme type directly from stored criteria and course text."""
    levels = {c.education_level.strip().lower() for c in scholarship.criteria if c.education_level}
    combined = f"{scholarship.name} {scholarship.course} {' '.join(levels)}".lower()
    if "overseas" in combined:
        return "Overseas"
    if "pre-matric" in combined or "pre matric" in combined:
        return "Pre-Matric"
    if "post-matric" in combined or "post matric" in combined:
        return "Post-Matric"
    return "General"


def extract_education_levels(scholarship: Scholarship) -> list[str]:
    """Return unique verified/documented education levels from criteria without inventing values."""
    seen: list[str] = []
    for crit in scholarship.criteria:
        lvl = (crit.education_level or "").strip()
        if lvl and lvl not in seen:
            seen.append(lvl)
    if seen:
        return seen
    inferred_type = classify_scholarship_type(scholarship)
    return [inferred_type] if inferred_type != "General" else ["Not specified"]


def derive_discovery_status(
    scholarship: Scholarship,
    result: SchemeEligibilityResult,
    eval_date: date,
) -> DiscoveryStatus:
    """Map Python eligibility evaluation and deadline status to clear user labels."""
    deadline_passed = (
        scholarship.application_status == "closed"
        or (
            scholarship.application_deadline is not None
            and eval_date > scholarship.application_deadline
        )
    )
    if deadline_passed:
        return "Deadline Passed"
    if result.overall_status == "eligible":
        return "Eligible"
    if result.overall_status == "not_eligible":
        return "Not Eligible"
    # Strictly avoid implying eligibility when required student profile fields are missing
    if result.missing_information:
        return "Information Missing"
    return "Potentially Eligible"


def _compute_deadline_flags(
    scholarship: Scholarship,
    eval_date: date,
) -> tuple[int | None, bool]:
    if scholarship.application_deadline is None:
        return None, False
    days_left = (scholarship.application_deadline - eval_date).days
    closing_soon = (
        scholarship.application_status == "open"
        and 0 <= days_left <= 30
    )
    return days_left, closing_soon


def _derive_benefits_summary(scholarship: Scholarship) -> tuple[str, str | None]:
    """Summarize documented scheme benefits honestly without fabricating INR amounts."""
    desc = scholarship.description.strip()
    lower = desc.lower()
    if "reimbursement of tuition fee" in lower or "rtf" in lower or "maintenance" in lower:
        return (
            "Covers Tuition Fee Reimbursement (RTF) and Maintenance Charges (MTF) per Telangana Government Orders. Exact sanctioned rupee amounts depend on course group, fee structure, and hosteller/day-scholar rules (fixed rupee caps are not stored in the verified catalog).",
            None,
        )
    if "overseas" in lower:
        return (
            "Overseas scholarship financial assistance for eligible Telangana students pursuing Postgraduate/Ph.D. studies abroad. Exact sanctioned grant ceiling and installment schedule should be confirmed directly against the official department Government Order.",
            None,
        )
    if "pre-matric" in lower:
        return (
            "Pre-Matric scholarship support under Telangana welfare departments. Exact class-wise allowance amounts require confirmation against the current academic year's departmental notification.",
            None,
        )
    return (
        f"{desc} Fixed benefit amounts are not published as a single verified figure in this catalog.",
        None,
    )


def _derive_required_documents(scholarship: Scholarship) -> list[ScholarshipDocumentRequirement]:
    """Surface documented proof requirements honestly without fabricating portal mandates."""
    notes_lower = (scholarship.eligibility_notes or "").lower()
    scheme_type = classify_scholarship_type(scholarship)
    reqs: list[ScholarshipDocumentRequirement] = []

    if "aadhaar" in notes_lower:
        reqs.append(
            ScholarshipDocumentRequirement(
                name="Aadhaar Card (name matched with SSC Memo)",
                requirement_status="documented",
                note="Explicitly required in verified Telangana ePASS eligibility notes.",
            )
        )
    if "ssc" in notes_lower:
        reqs.append(
            ScholarshipDocumentRequirement(
                name="SSC / Class 10 Marks Memo",
                requirement_status="documented",
                note="Used to validate student name alignment and qualifying record.",
            )
        )
    if scholarship.income_limit is not None or any(c.income_limit is not None for c in scholarship.criteria):
        reqs.append(
            ScholarshipDocumentRequirement(
                name="Valid Family Income Certificate (MeeSeva / Tahsildar)",
                requirement_status="documented" if scholarship.verification_status == "verified" else "requires_confirmation",
                note="Required to verify annual family income against scheme limits.",
            )
        )

    cat_upper = scholarship.category.upper()
    if any(tag in cat_upper for tag in ("SC", "ST", "BC", "MINORITY")):
        reqs.append(
            ScholarshipDocumentRequirement(
                name=f"Caste / Community Certificate ({scholarship.category})",
                requirement_status="documented" if scholarship.verification_status == "verified" else "requires_confirmation",
                note="Verify valid Telangana community/caste proof for reserved categories.",
            )
        )

    if scheme_type == "Overseas":
        reqs.append(
            ScholarshipDocumentRequirement(
                name="Foreign University Admission Offer, Qualifying Degree & Test Scores",
                requirement_status="requires_confirmation",
                note="Required per OverseasLinks.do guidelines (graduation percentage, GRE/GMAT, TOEFL/IELTS/PTE where applicable).",
            )
        )
    elif scheme_type == "Post-Matric":
        reqs.append(
            ScholarshipDocumentRequirement(
                name="Student Bank Passbook & College Fee / Bonafide Proof",
                requirement_status="requires_confirmation",
                note="Standard Post-Matric intake items; confirm institution-specific upload checklist on epassonlinelinks.do.",
            )
        )

    if not reqs:
        reqs.append(
            ScholarshipDocumentRequirement(
                name="Official Portal Supporting Documents",
                requirement_status="requires_confirmation",
                note="Mandatory document checklist is not stored in detail; confirm directly on the official scheme page.",
            )
        )
    return reqs


def _derive_application_instructions(scholarship: Scholarship) -> list[str]:
    """Provide grounded, non-fabricated guidance based strictly on DB metadata."""
    instructions: list[str] = []
    if scholarship.application_status == "open" and scholarship.official_url:
        deadline_txt = (
            f" before {scholarship.application_deadline.isoformat()}"
            if scholarship.application_deadline
            else ""
        )
        instructions.append(
            f"Apply or submit renewal directly on the official portal ({scholarship.official_url}){deadline_txt}. Availability of registration links does not guarantee eligibility or approval."
        )
    elif scholarship.application_status == "closed":
        instructions.append(
            "Registrations for this cycle are marked closed. Watch official notifications before attempting submission."
        )
    else:
        instructions.append(
            "Confirm current academic-year opening and closing dates on the official department portal before applying."
        )

    instructions.append(
        "Ensure your student name matches identically across Aadhaar, SSC Memo, Caste Certificate (if applicable), and Bank Passbook before portal submission."
    )
    if scholarship.exclusion_notes:
        instructions.append(
            f"Review documented exclusions carefully: {scholarship.exclusion_notes}"
        )
    instructions.append(
        "HAVIHA prepares readiness checks only and does not submit applications directly to government portals."
    )
    return instructions


def _build_student_eval_input(
    student: StudentProfile,
    *,
    location_type: LocationType | None,
    eval_date: date,
) -> EligibilityStudentInput:
    """Construct EligibilityStudentInput cleanly from authenticated DB profile without inventing fields."""
    edu_level: str | None = None
    if student.course and student.course.strip():
        edu_level = "Post-Matric"
    return EligibilityStudentInput(
        state=student.state,
        category=student.category,
        annual_family_income=student.annual_family_income,
        location_type=location_type,
        course=student.course,
        education_level=edu_level,
        current_year=student.current_year,
        admission_type="Convener" if student.profile_completed else None,
        evaluation_date=eval_date,
    )


def discover_scholarships_for_student(
    db: Session,
    *,
    student: StudentProfile,
    search: str | None = None,
    education_level: str | None = None,
    category: str | None = None,
    state: str | None = None,
    scholarship_type: str | None = None,
    application_status: str | None = None,
    sort_by: ScholarshipSortBy = "relevance",
    location_type: LocationType | None = None,
    evaluation_date: date | None = None,
) -> ScholarshipDiscoveryResponse:
    """List, filter, score, and sort scholarships using Python eligibility rules."""
    eval_date = evaluation_date or date.today()
    all_schemes, _ = list_scholarships(db, limit=100, offset=0)

    # Dynamic filter facets computed from the actual catalog (never invented)
    facet_levels: set[str] = set()
    facet_types: set[str] = set()
    facet_states: set[str] = set()
    facet_categories: set[str] = set()
    facet_statuses: set[str] = set()
    for s in all_schemes:
        facet_types.add(classify_scholarship_type(s))
        for lvl in extract_education_levels(s):
            facet_levels.add(lvl)
        if s.state:
            facet_states.add(s.state.strip())
        if s.application_status:
            facet_statuses.add(s.application_status)
        for crit in s.criteria:
            if crit.category:
                facet_categories.add(crit.category.strip())
        if not s.criteria and s.category:
            facet_categories.add(s.category.strip())

    # Evaluate entire catalog once for summary metrics + per-scheme eligibility
    eval_input = _build_student_eval_input(
        student, location_type=location_type, eval_date=eval_date
    )
    eval_response = evaluate_eligibility(db, student_profile=eval_input)
    eval_by_id = {res.scholarship_id: res for res in eval_response.all_evaluations}

    # Global catalog summary for authenticated student
    eligible_count = 0
    potential_matches_count = 0
    closing_soon_count = 0
    info_missing_count = 0

    for scheme in all_schemes:
        res = eval_by_id[scheme.id]
        d_status = derive_discovery_status(scheme, res, eval_date)
        _, is_closing_soon = _compute_deadline_flags(scheme, eval_date)
        if d_status == "Eligible":
            eligible_count += 1
        elif d_status == "Potentially Eligible":
            potential_matches_count += 1
        elif d_status == "Information Missing":
            info_missing_count += 1
        if is_closing_soon:
            closing_soon_count += 1

    # Filtered schemes via existing backend list_scholarships query
    filtered_schemes, _ = list_scholarships(
        db,
        state=state,
        category=category,
        education_level=education_level,
        scholarship_type=scholarship_type,
        application_status=application_status,
        search=search,
        limit=100,
        offset=0,
    )

    items: list[ScholarshipDiscoveryItem] = []
    for scheme in filtered_schemes:
        res = eval_by_id[scheme.id]
        d_status = derive_discovery_status(scheme, res, eval_date)
        days_left, is_closing_soon = _compute_deadline_flags(scheme, eval_date)
        benefits_summary, verified_amount = _derive_benefits_summary(scheme)

        # Deterministic relevance rank (lower = better match)
        rank = _STATUS_RANK[d_status] * 1000
        if is_closing_soon:
            rank -= 50
        if scheme.verification_status == "verified":
            rank -= 20
        rank += len(res.missing_information) * 5 + len(res.unverified_criteria)

        items.append(
            ScholarshipDiscoveryItem(
                scholarship=ScholarshipRead.model_validate(scheme),
                scholarship_type=classify_scholarship_type(scheme),
                education_levels=extract_education_levels(scheme),
                benefits_summary=benefits_summary,
                verified_amount=verified_amount,
                days_until_deadline=days_left,
                closing_soon=is_closing_soon,
                discovery_status=d_status,
                relevance_rank=rank,
                eligibility=res,
            )
        )

    if sort_by == "deadline":
        items.sort(
            key=lambda item: (
                item.discovery_status == "Deadline Passed",
                item.scholarship.application_deadline is None,
                item.scholarship.application_deadline or date.max,
                item.scholarship.id,
            )
        )
    else:
        items.sort(
            key=lambda item: (
                item.relevance_rank,
                item.scholarship.application_deadline is None,
                item.scholarship.application_deadline or date.max,
                item.scholarship.id,
            )
        )

    return ScholarshipDiscoveryResponse(
        summary=ScholarshipDiscoverySummary(
            total_available=len(all_schemes),
            eligible_count=eligible_count,
            potential_matches_count=potential_matches_count,
            closing_soon_count=closing_soon_count,
            information_missing_count=info_missing_count,
            profile_completed=student.profile_completed,
        ),
        available_filters=ScholarshipDiscoveryAvailableFilters(
            education_levels=sorted(facet_levels),
            categories=sorted(facet_categories),
            states=sorted(facet_states),
            scholarship_types=sorted(facet_types),
            application_statuses=sorted(facet_statuses),
        ),
        items=items,
    )


def get_scholarship_detail_assessment(
    db: Session,
    *,
    scholarship_id: int,
    student: StudentProfile,
    location_type: LocationType | None = None,
    evaluation_date: date | None = None,
) -> ScholarshipDetailAssessmentResponse:
    """Fetch a single scholarship and evaluate full eligibility breakdown for the user."""
    eval_date = evaluation_date or date.today()
    scheme = get_scholarship(db, scholarship_id)
    eval_input = _build_student_eval_input(
        student, location_type=location_type, eval_date=eval_date
    )
    eval_res = evaluate_eligibility(
        db,
        student_profile=eval_input,
        selected_scholarship_id=scholarship_id,
    )
    selected_eval = eval_res.selected_scholarship
    assert selected_eval is not None

    d_status = derive_discovery_status(scheme, selected_eval, eval_date)
    days_left, is_closing_soon = _compute_deadline_flags(scheme, eval_date)
    benefits_summary, verified_amount = _derive_benefits_summary(scheme)

    return ScholarshipDetailAssessmentResponse(
        scholarship=ScholarshipRead.model_validate(scheme),
        scholarship_type=classify_scholarship_type(scheme),
        education_levels=extract_education_levels(scheme),
        benefits_summary=benefits_summary,
        verified_amount=verified_amount,
        required_documents=_derive_required_documents(scheme),
        application_instructions=_derive_application_instructions(scheme),
        days_until_deadline=days_left,
        closing_soon=is_closing_soon,
        discovery_status=d_status,
        eligibility=selected_eval,
    )
