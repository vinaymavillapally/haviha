"""Deterministic rule-based scholarship eligibility evaluation engine."""

from __future__ import annotations

from datetime import date
import re

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.scholarship import Scholarship, ScholarshipEligibilityCriterion
from app.schemas.eligibility import (
    EligibilityDecision,
    EligibilityEvaluateResponse,
    EligibilityStudentInput,
    SchemeEligibilityResult,
)

# Category canonical mappings aligned with Telangana ePASS categories.
_CATEGORY_ALIASES: dict[str, str] = {
    "sc": "SC",
    "scheduled caste": "SC",
    "scheduled castes": "SC",
    "st": "ST",
    "scheduled tribe": "ST",
    "scheduled tribes": "ST",
    "bc": "BC",
    "bc-a": "BC",
    "bc-b": "BC",
    "bc-c": "BC",
    "bc-d": "BC",
    "bc-e": "BC",
    "bca": "BC",
    "bcb": "BC",
    "bcc": "BC",
    "bcd": "BC",
    "bce": "BC",
    "backward class": "BC",
    "backward classes": "BC",
    "ebc": "EBC",
    "oc-ebc": "EBC",
    "economically backward": "EBC",
    "economically backward class": "EBC",
    "economically backward classes": "EBC",
    "minority": "Minority",
    "minorities": "Minority",
    "muslim": "Minority",
    "christian": "Minority",
    "sikh": "Minority",
    "buddhist": "Minority",
    "jain": "Minority",
    "parsi": "Minority",
    "dw": "Disabled Welfare",
    "pwd": "Disabled Welfare",
    "disabled": "Disabled Welfare",
    "disabled welfare": "Disabled Welfare",
    "differently abled": "Disabled Welfare",
    "general": "General",
    "oc": "General",
}

_EXCLUDED_ADMISSION_TYPES = frozenset(
    {
        "management quota",
        "management",
        "sponsored",
        "sponsored seat",
        "spot admission",
        "spot",
    }
)

_EXCLUDED_INSTITUTION_MODES = (
    "distance",
    "correspondence",
    "open university",
    "part-time",
    "part time",
    "online course",
)

_EXCLUDED_TRAINING_COURSES = (
    "aircraft maintenance",
    "private pilot",
    "ppl course",
    "pre-examination training",
    "one-year certificate",
    "one year certificate",
    "certificate course",
)

_POST_MATRIC_GROUP_I_KEYWORDS = (
    "b.tech",
    "btech",
    "b.e",
    "be ",
    "engineering",
    "technology",
    "mbbs",
    "bds",
    "medicine",
    "mba",
    "mca",
    "agriculture",
    "veterinary",
    "b.pharm",
    "m.tech",
    "mtech",
)

_POST_MATRIC_GROUP_II_KEYWORDS = (
    "m.phil",
    "mphil",
    "phd",
    "ph.d",
    "post doctoral",
    "postdoctoral",
    "post graduate",
    "postgraduate",
    "m.sc",
    "msc",
    "m.com",
    "mcom",
    "m.a",
    "pg diploma",
    "ca ",
    "icwa",
    "polytechnic",
    "diploma",
    "gnm",
)

_POST_MATRIC_GROUP_III_KEYWORDS = (
    "degree",
    "b.sc",
    "bsc",
    "b.com",
    "bcom",
    "b.a",
    "bba",
    "bca",
    "undergraduate",
    "ug",
)

_POST_MATRIC_GROUP_IV_KEYWORDS = (
    "intermediate",
    "inter ",
    "10+2",
    "iti",
    "itc",
    "vocational",
    "mphw",
)

_PRE_MATRIC_KEYWORDS = (
    "pre-matric",
    "pre matric",
    "ssc",
    "high school",
    "primary school",
    "middle school",
    "class 1",
    "class 2",
    "class 3",
    "class 4",
    "class 5",
    "class 6",
    "class 7",
    "class 8",
    "class 9",
    "class 10",
    "5th",
    "6th",
    "7th",
    "8th",
    "9th",
    "10th",
)

_OVERSEAS_KEYWORDS = ("overseas", "abroad", "foreign")


def _normalize_category(raw: str | None) -> str | None:
    if raw is None or not raw.strip():
        return None
    key = re.sub(r"\s+", " ", raw.strip().lower())
    return _CATEGORY_ALIASES.get(key, raw.strip())


def _format_inr(amount: int) -> str:
    return f"Rs. {amount:,}"


def _matches_any(text: str, keywords: tuple[str, ...]) -> bool:
    padded = f" {text.lower()} "
    return any(kw in padded for kw in keywords)


def _classify_student_course(
    course: str | None,
    education_level: str | None,
) -> tuple[str | None, bool, bool]:
    """Return (course_tier, is_intermediate, is_pg_or_phd)."""
    parts = [p.strip() for p in (course, education_level) if p and p.strip()]
    if not parts:
        return None, False, False

    combined = " ".join(parts).lower()

    if _matches_any(combined, _EXCLUDED_TRAINING_COURSES):
        return "excluded_training", False, False

    is_overseas_hint = _matches_any(combined, _OVERSEAS_KEYWORDS)
    is_inter = _matches_any(combined, ("intermediate", "10+2")) or (
        combined.strip() == "inter"
    )
    is_pg_or_phd = _matches_any(
        combined,
        (
            "m.tech",
            "mtech",
            "mba",
            "mca",
            "m.sc",
            "msc",
            "m.com",
            "mcom",
            "m.a",
            "m.phil",
            "mphil",
            "phd",
            "ph.d",
            "postgraduate",
            "post graduate",
            "master",
            "doctoral",
            "pg",
        ),
    )

    if _matches_any(combined, _PRE_MATRIC_KEYWORDS) or re.search(
        r"\bclass\s*([1-9]|10)\b", combined
    ):
        return "pre_matric", False, False
    if is_overseas_hint and is_pg_or_phd:
        return "overseas_pg_phd", False, True
    if is_overseas_hint:
        return "overseas_other", False, False
    if _matches_any(combined, _POST_MATRIC_GROUP_I_KEYWORDS):
        return "post_matric_group_1", False, is_pg_or_phd
    if _matches_any(combined, _POST_MATRIC_GROUP_II_KEYWORDS):
        return "post_matric_group_2", False, is_pg_or_phd
    if _matches_any(combined, _POST_MATRIC_GROUP_III_KEYWORDS):
        return "post_matric_group_3", False, False
    if _matches_any(combined, _POST_MATRIC_GROUP_IV_KEYWORDS) or is_inter:
        return "post_matric_group_4", is_inter, False
    if "post-matric" in combined or "post matric" in combined:
        return "post_matric_general", False, False

    return "unsupported", False, False


def _evaluate_income_against_criterion(
    *,
    income: int | None,
    income_limit: int | None,
    operator: str,
    is_verified: bool,
    label_prefix: str,
    matched: list[str],
    failed: list[str],
    missing: list[str],
    unverified: list[str],
) -> None:
    if not is_verified:
        unverified.append(
            f"{label_prefix} requires official confirmation against department orders."
        )
        return
    if income_limit is None:
        unverified.append(
            f"{label_prefix} income threshold is not published in the verified database."
        )
        return
    if income is None:
        missing.append(
            f"Annual family income is required to check the {label_prefix} "
            f"({operator} {_format_inr(income_limit)})."
        )
        return

    passed = income < income_limit if operator == "<" else income <= income_limit
    op_words = "less than" if operator == "<" else "at or below"
    if passed:
        matched.append(
            f"Annual family income ({_format_inr(income)}) is {op_words} the "
            f"{label_prefix} ({_format_inr(income_limit)})."
        )
    else:
        failed.append(
            f"Annual family income ({_format_inr(income)}) exceeds the "
            f"{label_prefix} ({operator} {_format_inr(income_limit)})."
        )


def _evaluate_scheme(
    scholarship: Scholarship,
    student: EligibilityStudentInput,
    evaluation_date: date,
) -> SchemeEligibilityResult:
    matched: list[str] = []
    failed: list[str] = []
    missing: list[str] = []
    unverified: list[str] = []

    # 1. Active catalog state
    if not scholarship.is_active:
        failed.append("This scholarship scheme is marked inactive.")

    # 2. Registration status and deadline (never proof of eligibility on its own)
    if scholarship.application_status == "closed":
        failed.append("Registrations for this scholarship scheme are currently closed.")
    elif (
        scholarship.application_deadline is not None
        and evaluation_date > scholarship.application_deadline
    ):
        failed.append(
            f"The registration deadline ({scholarship.application_deadline.isoformat()}) "
            f"passed before {evaluation_date.isoformat()}."
        )
    elif scholarship.application_status == "requires_confirmation":
        unverified.append(
            "Current registration opening/closing status requires official portal confirmation."
        )
    elif scholarship.application_status == "open":
        if scholarship.application_deadline is not None:
            matched.append(
                f"Registration window is open through {scholarship.application_deadline.isoformat()} "
                "(portal intake availability does not guarantee eligibility or approval)."
            )
        else:
            unverified.append(
                "Registration links appear active, but a closing deadline is not confirmed."
            )

    # 3. Scheme-level verification status
    if scholarship.verification_status != "verified":
        unverified.append(
            f"Scheme verification status is '{scholarship.verification_status}'; "
            "important eligibility conditions or dates remain partially unconfirmed."
        )

    # 4. State domicile check
    scheme_state = scholarship.state.strip()
    if scheme_state.lower() in {"all india", "national", "india"}:
        matched.append(f"State scope covers all India ({scheme_state}).")
    elif not student.state:
        missing.append(
            f"Student domicile state is required to verify {scheme_state} residency."
        )
    elif student.state.strip().lower() == scheme_state.lower():
        matched.append(f"Domicile state matches ({scheme_state}).")
    else:
        failed.append(
            f"Scheme is restricted to {scheme_state} domicile, whereas student state is {student.state}."
        )

    # 5. Category matching against structured criteria
    student_category = _normalize_category(student.category)
    criteria = list(scholarship.criteria)
    scheme_is_disabled_welfare = (
        scholarship.category.strip().lower() == "disabled welfare"
        or (len(criteria) == 1 and criteria[0].category.strip().lower() == "disabled welfare")
    )

    matching_criteria: list[ScholarshipEligibilityCriterion] = []
    if criteria:
        if student_category is None:
            if not (scheme_is_disabled_welfare and student.has_disability is True):
                missing.append(
                    "Student social/welfare category is required to match scheme criteria."
                )
        else:
            for crit in criteria:
                crit_cat = _normalize_category(crit.category)
                if crit_cat == student_category:
                    matching_criteria.append(crit)
                elif (
                    crit_cat == "Disabled Welfare"
                    and student.has_disability is True
                    and student_category != "Disabled Welfare"
                ):
                    matching_criteria.append(crit)

            if not matching_criteria:
                supported = ", ".join(
                    dict.fromkeys(c.category for c in criteria)
                )
                failed.append(
                    f"Category mismatch: scheme criteria cover [{supported}], not '{student.category}'."
                )
    else:
        scheme_cat = _normalize_category(scholarship.category)
        if student_category is None:
            missing.append("Student category is required.")
        elif scheme_cat and scheme_cat != student_category:
            failed.append(
                f"Category mismatch: scheme targets {scholarship.category}, not '{student.category}'."
            )
        else:
            matched.append(f"Category matches ({scholarship.category}).")

    # Disabled Welfare specific checks
    if scheme_is_disabled_welfare:
        if student.has_disability is False:
            failed.append("Disabled Welfare scheme requires confirmed disability status.")
        elif (
            student_category == "Disabled Welfare" or student.has_disability is True
        ):
            if student.disability_percentage is None:
                missing.append(
                    "Disability percentage (SADAREM certificate) is missing; departmental "
                    "minimum percentage norms are not listed inline on WhoareEligible.do."
                )
            elif student.disability_percentage < 40:
                unverified.append(
                    "Reported disability percentage is below 40%; verify current Disabled Welfare G.O. threshold."
                )
            else:
                unverified.append(
                    "Disability certificate percentage threshold requires confirmation against "
                    "Disabled Welfare department rules."
                )

    # 6. Income & Rural/Urban criteria
    if matching_criteria:
        matched_cats = ", ".join(dict.fromkeys(c.category for c in matching_criteria))
        matched.append(f"Category matches scheme eligibility ({matched_cats}).")

        region_variants = {c.region_type.strip().lower(): c for c in matching_criteria}
        has_rural_urban_split = "rural" in region_variants and "urban" in region_variants

        if has_rural_urban_split:
            if student.location_type is None:
                rural_cap = region_variants["rural"].income_limit
                urban_cap = region_variants["urban"].income_limit
                if (
                    student.annual_family_income is not None
                    and rural_cap is not None
                    and urban_cap is not None
                    and student.annual_family_income > max(rural_cap, urban_cap)
                ):
                    failed.append(
                        f"Annual family income ({_format_inr(student.annual_family_income)}) "
                        f"exceeds both Rural ({_format_inr(rural_cap)}) and Urban "
                        f"({_format_inr(urban_cap)}) ceilings."
                    )
                else:
                    missing.append(
                        "Rural/Urban location type is required because income limits differ "
                        f"(Rural <= {_format_inr(rural_cap or 0)}, Urban <= {_format_inr(urban_cap or 0)})."
                    )
            else:
                selected_crit = region_variants[student.location_type.lower()]
                _evaluate_income_against_criterion(
                    income=student.annual_family_income,
                    income_limit=selected_crit.income_limit,
                    operator=selected_crit.income_limit_operator,
                    is_verified=selected_crit.is_verified,
                    label_prefix=f"{selected_crit.category} ({selected_crit.region_type}) income ceiling",
                    matched=matched,
                    failed=failed,
                    missing=missing,
                    unverified=unverified,
                )
        else:
            primary_crit = region_variants.get("all") or matching_criteria[0]
            _evaluate_income_against_criterion(
                income=student.annual_family_income,
                income_limit=primary_crit.income_limit,
                operator=primary_crit.income_limit_operator,
                is_verified=primary_crit.is_verified,
                label_prefix=f"{primary_crit.category} income ceiling",
                matched=matched,
                failed=failed,
                missing=missing,
                unverified=unverified,
            )
    elif not criteria and scholarship.income_limit is not None:
        _evaluate_income_against_criterion(
            income=student.annual_family_income,
            income_limit=scholarship.income_limit,
            operator="<=",
            is_verified=scholarship.verification_status == "verified",
            label_prefix="scheme income ceiling",
            matched=matched,
            failed=failed,
            missing=missing,
            unverified=unverified,
        )

    # 7. Academic year compatibility
    if student.scholarship_academic_year:
        if scholarship.academic_year is None:
            unverified.append(
                f"Scheme academic year is not verified against requested cycle '{student.scholarship_academic_year}'."
            )
        elif (
            student.scholarship_academic_year.strip().lower()
            != scholarship.academic_year.strip().lower()
        ):
            failed.append(
                f"Academic year mismatch: student requested '{student.scholarship_academic_year}', "
                f"whereas scheme covers '{scholarship.academic_year}'."
            )
        else:
            matched.append(
                f"Academic year matches ({scholarship.academic_year})."
            )

    # 8. Course, education level, and documented exclusions
    course_tier, is_intermediate, is_pg_or_phd = _classify_student_course(
        student.course, student.education_level
    )
    scheme_course_lower = scholarship.course.lower()
    is_pre_matric_scheme = "pre-matric" in scheme_course_lower
    is_overseas_scheme = "overseas" in scheme_course_lower
    is_post_matric_scheme = "post-matric" in scheme_course_lower

    # Admission type and study mode exclusions on Post-Matric / Pre-Matric
    if (is_post_matric_scheme or is_pre_matric_scheme) and student.institution_type:
        inst_lower = student.institution_type.strip().lower()
        if any(mode in inst_lower for mode in _EXCLUDED_INSTITUTION_MODES):
            failed.append(
                f"Institution/study mode '{student.institution_type}' is excluded under ePASS guidelines."
            )

    if is_post_matric_scheme and student.admission_type:
        adm_lower = student.admission_type.strip().lower()
        if adm_lower in _EXCLUDED_ADMISSION_TYPES or (
            "category b" in adm_lower and student_category in {"BC", "EBC", "Disabled Welfare"}
        ):
            failed.append(
                f"Admission type '{student.admission_type}' is excluded under WhoareEligible.do."
            )

    if course_tier is None:
        missing.append(
            "Course and education level are required to verify course-group eligibility."
        )
    elif course_tier == "excluded_training":
        failed.append(
            f"Course '{student.course or student.education_level}' falls under excluded "
            "training or one-year certificate programs."
        )
    elif is_pre_matric_scheme:
        if course_tier == "pre_matric":
            matched.append("School education level matches Pre-Matric eligibility (Classes 1-10).")
        else:
            failed.append(
                "Pre-Matric Scholarship applies strictly to school students (Classes 1-10), "
                f"not '{student.course or student.education_level}'."
            )
    elif is_overseas_scheme:
        if course_tier in {"overseas_pg_phd", "post_matric_group_1", "post_matric_group_2"} and is_pg_or_phd:
            matched.append(
                "Postgraduate / Doctoral education level aligns with Overseas scholarship scope."
            )
        elif course_tier == "overseas_pg_phd":
            matched.append("Overseas PG / Ph.D. study level matches scheme scope.")
        else:
            failed.append(
                "Overseas scholarships cover Postgraduate (Master's) and Ph.D. degrees abroad, "
                f"not '{student.course or student.education_level}'."
            )

        # Overseas admission & test prerequisites
        if student.has_foreign_admission is False:
            failed.append(
                "Confirmed admission to a recognized foreign university in an eligible country is required."
            )
        elif student.has_foreign_admission is None:
            missing.append(
                "Confirmed foreign university admission (I-20 / Offer / CoE) status is required."
            )
        else:
            matched.append("Confirmed foreign university admission reported.")

        if student.qualifying_exam_percentage is not None:
            if student.qualifying_exam_percentage < 60:
                failed.append(
                    f"Qualifying degree percentage ({student.qualifying_exam_percentage:.1f}%) "
                    "is below the required 60% minimum."
                )
            else:
                matched.append(
                    f"Qualifying degree percentage ({student.qualifying_exam_percentage:.1f}%) meets the 60% threshold."
                )
        else:
            missing.append(
                "Qualifying graduation percentage (60% minimum requirement) is required."
            )

        if student.has_language_or_aptitude_score is False:
            failed.append(
                "Eligible GRE/GMAT and English proficiency (TOEFL/IELTS/PTE) scores are required."
            )
        elif student.has_language_or_aptitude_score is None:
            missing.append(
                "GRE/GMAT and English proficiency (TOEFL/IELTS/PTE) score status is required."
            )
        else:
            matched.append("Required aptitude and English proficiency test status reported.")
    elif is_post_matric_scheme:
        if course_tier == "pre_matric":
            failed.append(
                "Post-Matric Scholarship requires passing Class 10 and enrolling in a post-matric course."
            )
        elif course_tier in {"overseas_pg_phd", "overseas_other"}:
            failed.append(
                "Domestic Post-Matric schemes cover recognized Telangana/Indian post-matric institutions, not overseas degrees."
            )
        elif course_tier == "unsupported":
            failed.append(
                f"Course '{student.course or student.education_level}' does not match ePASS "
                "Post-Matric Groups I-IV (CoursesOffered.do)."
            )
        elif course_tier == "post_matric_group_4" and is_intermediate and student_category == "EBC":
            adm_lower = (student.admission_type or "").strip().lower()
            if "corporate" in adm_lower:
                matched.append(
                    "EBC Intermediate admission under Corporate College Admissions Scheme matches WhoareEligible.do."
                )
            elif not student.admission_type:
                missing.append(
                    "EBC Intermediate applicants must confirm admission under the Corporate College Admissions Scheme."
                )
            else:
                failed.append(
                    "EBC Intermediate students outside the Corporate College Admissions Scheme are excluded per WhoareEligible.do."
                )
        else:
            group_labels = {
                "post_matric_group_1": "Group-I (Professional Degree/PG including B.Tech / Engineering)",
                "post_matric_group_2": "Group-II (Technical/PG, M.Phil, Ph.D., Diplomas)",
                "post_matric_group_3": "Group-III (Degree courses)",
                "post_matric_group_4": "Group-IV (Intermediate / ITI / Vocational)",
                "post_matric_general": "Post-Matric course",
            }
            matched.append(
                f"Course matches eligible ePASS category: {group_labels.get(course_tier, 'Post-Matric')}."
            )

    # 9. Final deterministic status decision
    if failed:
        overall_status: EligibilityDecision = "not_eligible"
    elif missing or unverified:
        overall_status = "needs_review"
    else:
        overall_status = "eligible"

    # 10. Clear student-facing explanation
    if overall_status == "eligible":
        deadline_note = (
            f" Registration is open until {scholarship.application_deadline.isoformat()}."
            if scholarship.application_deadline
            else ""
        )
        explanation = (
            f"You meet all verified eligibility criteria on record for {scholarship.name}.{deadline_note} "
            "Final approval depends on portal document verification, biometric/Aadhaar checks, "
            "and 75% quarterly attendance."
        )
    elif overall_status == "not_eligible":
        explanation = (
            f"You are not eligible for {scholarship.name} because: {failed[0]}"
            + (f" ({len(failed)} total failed checks.)" if len(failed) > 1 else "")
        )
    else:
        reasons: list[str] = []
        if missing:
            reasons.append(f"Missing details: {missing[0]}")
        if unverified:
            reasons.append(f"Confirmation needed: {unverified[0]}")
        explanation = (
            f"{scholarship.name} requires manual review before eligibility can be confirmed. "
            + " ".join(reasons)
        )

    return SchemeEligibilityResult(
        scholarship_id=scholarship.id,
        scholarship_name=scholarship.name,
        provider=scholarship.provider,
        overall_status=overall_status,
        matched_criteria=matched,
        failed_criteria=failed,
        missing_information=missing,
        unverified_criteria=unverified,
        explanation=explanation,
        official_url=scholarship.official_url,
        source_url=scholarship.source_url,
        source_title=scholarship.source_title,
        verification_status=scholarship.verification_status,
        verified_at=scholarship.verified_at,
        academic_year=scholarship.academic_year,
        application_deadline=scholarship.application_deadline,
        application_status=scholarship.application_status,
    )


def evaluate_eligibility(
    db: Session,
    *,
    student_profile: EligibilityStudentInput,
    selected_scholarship_id: int | None = None,
) -> EligibilityEvaluateResponse:
    """Evaluate a student profile deterministically against all database scholarships."""
    eval_date = student_profile.evaluation_date or date.today()

    scholarships = list(
        db.scalars(
            select(Scholarship)
            .options(selectinload(Scholarship.criteria))
            .order_by(Scholarship.id.asc())
        ).all()
    )

    selected_result: SchemeEligibilityResult | None = None
    if selected_scholarship_id is not None:
        match = next(
            (s for s in scholarships if s.id == selected_scholarship_id), None
        )
        if match is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Scholarship {selected_scholarship_id} not found.",
            )

    all_results: list[SchemeEligibilityResult] = []
    eligible_alternatives: list[SchemeEligibilityResult] = []
    review_alternatives: list[SchemeEligibilityResult] = []
    not_eligible_schemes: list[SchemeEligibilityResult] = []

    for scheme in scholarships:
        result = _evaluate_scheme(scheme, student_profile, eval_date)
        all_results.append(result)

        if selected_scholarship_id is not None and scheme.id == selected_scholarship_id:
            selected_result = result
            continue

        if result.overall_status == "eligible":
            eligible_alternatives.append(result)
        elif result.overall_status == "needs_review":
            review_alternatives.append(result)
        else:
            not_eligible_schemes.append(result)

    review_alternatives.sort(
        key=lambda r: (
            len(r.missing_information) + len(r.unverified_criteria),
            r.scholarship_id,
        )
    )

    return EligibilityEvaluateResponse(
        evaluation_date=eval_date,
        selected_scholarship=selected_result,
        eligible_alternatives=eligible_alternatives,
        review_alternatives=review_alternatives,
        not_eligible_schemes=not_eligible_schemes,
        all_evaluations=all_results,
    )
