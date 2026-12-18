"""Idempotent seed script for verified Telangana scholarship catalog data."""

from __future__ import annotations

import argparse
from dataclasses import dataclass
from datetime import date
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import SessionLocal, init_db
from app.models.scholarship import Scholarship, ScholarshipEligibilityCriterion

VERIFIED_ON = date(2026, 12, 19)
POST_MATRIC_DEADLINE_2026_27 = date(2027, 3, 31)
POST_MATRIC_OFFICIAL_URL = "https://telanganaepass.cgg.gov.in/epassonlinelinks.do"
POST_MATRIC_SOURCE_URL = "https://telanganaepass.cgg.gov.in/WhoareEligible.do"
POST_MATRIC_SOURCE_TITLE = (
    "Telangana ePASS Official Portal — Post-Matric Registration Links (2026-27), "
    "WhoareEligible.do & CoursesOffered.do"
)
POST_MATRIC_COURSES_LABEL = (
    "Post-Matric Group-I (B.Tech / B.E., Engineering, Technology, Medicine, MBA, MCA), "
    "Group-II (M.Tech / PG, M.Phil, Ph.D., Graduate/PG Diplomas), "
    "Group-III (Degree courses), Group-IV (Intermediate, ITI/ITCs, Vocational)"
)
POST_MATRIC_REGISTRATION_DISCLAIMER = (
    "Registration window is open on ePASS for academic year 2026-27 through 31-03-2027 "
    "(Fresh & Renewal); open registration indicates portal intake availability only and "
    "does not guarantee eligibility or scholarship approval."
)
POST_MATRIC_COMMON_EXCLUSIONS = (
    "Excluded per WhoareEligible.do & CoursesOffered.do: part-time, online, and "
    "correspondence/distance courses; management quota, sponsored seats, and spot "
    "admissions; open university / Category-B MBBS/BDS seats (BC/EBC/DW); pursuing a "
    "same-level course twice; Aircraft Maintenance Engineer's, Private Pilot License, "
    "pre-examination training center, and one-year certificate courses; students receiving "
    "another stipend/scholarship. Minimum 75% quarterly attendance required for renewal."
)


@dataclass(frozen=True)
class CriterionSeed:
    category: str
    region_type: str
    education_level: str
    course_scope: str
    income_limit: int | None
    income_limit_operator: str = "<="
    is_verified: bool = True
    notes: str | None = None


@dataclass(frozen=True)
class ScholarshipSeed:
    name: str
    provider: str
    description: str
    state: str
    category: str
    course: str
    income_limit: int | None
    academic_year: str | None
    application_open_date: date | None
    application_deadline: date | None
    application_status: str
    official_url: str
    source_url: str
    source_title: str
    verified_at: date
    verification_status: str
    eligibility_notes: str
    exclusion_notes: str
    eligible_regions: str
    is_active: bool
    criteria: tuple[CriterionSeed, ...]


VERIFIED_TELANGANA_SCHOLARSHIPS: tuple[ScholarshipSeed, ...] = (
    ScholarshipSeed(
        name="Telangana ePASS Post-Matric Scholarship (SC)",
        provider="Scheduled Castes Development Department, Government of Telangana",
        description=(
            "State-administered Post-Matric Scholarship (Reimbursement of Tuition Fee "
            "and Maintenance Charges) for Scheduled Caste students domiciled in Telangana "
            "pursuing recognized post-matric courses including Group-I B.Tech / Engineering."
        ),
        state="Telangana",
        category="SC",
        course=POST_MATRIC_COURSES_LABEL,
        income_limit=250000,
        academic_year="2026-27",
        application_open_date=None,
        application_deadline=POST_MATRIC_DEADLINE_2026_27,
        application_status="open",
        official_url=POST_MATRIC_OFFICIAL_URL,
        source_url=POST_MATRIC_SOURCE_URL,
        source_title=POST_MATRIC_SOURCE_TITLE,
        verified_at=VERIFIED_ON,
        verification_status="verified",
        eligibility_notes=(
            "Verified on WhoareEligible.do, CoursesOffered.do, and epassonlinelinks.do: "
            "SC Welfare students domiciled in Telangana with annual family income of "
            "Rs. 2,50,000 or below; regular admission into recognized Group I-IV post-matric "
            "courses (1 year and above, including B.Tech / Engineering under Group-I). "
            "SC fresh registration requires Aadhaar-SSC name match and MeeSeva biometric "
            "authentication. " + POST_MATRIC_REGISTRATION_DISCLAIMER
        ),
        exclusion_notes=(
            POST_MATRIC_COMMON_EXCLUSIONS
            + " SC annual family income above Rs. 2,50,000 is ineligible. Opening date "
            "is not published on epassonlinelinks.do (kept null)."
        ),
        eligible_regions="Telangana (State-wide: Rural & Urban)",
        is_active=True,
        criteria=(
            CriterionSeed(
                category="SC",
                region_type="All",
                education_level="Post-Matric",
                course_scope=POST_MATRIC_COURSES_LABEL,
                income_limit=250000,
                income_limit_operator="<=",
                is_verified=True,
                notes=(
                    "Verified on WhoareEligible.do: SC Welfare annual family income "
                    "Rs. 2,50,000 or below across Telangana; deadline 31-03-2027 (2026-27)."
                ),
            ),
        ),
    ),
    ScholarshipSeed(
        name="Telangana ePASS Post-Matric Scholarship (ST)",
        provider="Tribal Welfare Department, Government of Telangana",
        description=(
            "State-administered Post-Matric Scholarship (Reimbursement of Tuition Fee "
            "and Maintenance Charges) for Scheduled Tribe students domiciled in Telangana "
            "pursuing recognized post-matric courses including Group-I B.Tech / Engineering."
        ),
        state="Telangana",
        category="ST",
        course=POST_MATRIC_COURSES_LABEL,
        income_limit=200000,
        academic_year="2026-27",
        application_open_date=None,
        application_deadline=POST_MATRIC_DEADLINE_2026_27,
        application_status="open",
        official_url=POST_MATRIC_OFFICIAL_URL,
        source_url=POST_MATRIC_SOURCE_URL,
        source_title=POST_MATRIC_SOURCE_TITLE,
        verified_at=VERIFIED_ON,
        verification_status="verified",
        eligibility_notes=(
            "Verified on WhoareEligible.do, CoursesOffered.do, and epassonlinelinks.do: "
            "ST Welfare students domiciled in Telangana with annual family income of "
            "Rs. 2,00,000 or below; regular admission into recognized Group I-IV post-matric "
            "courses (including B.Tech / Engineering under Group-I); ST OTR registration "
            "supported for 2026-27. " + POST_MATRIC_REGISTRATION_DISCLAIMER
        ),
        exclusion_notes=(
            POST_MATRIC_COMMON_EXCLUSIONS
            + " ST annual family income above Rs. 2,00,000 is ineligible per WhoareEligible.do. "
            "Opening date is not published on epassonlinelinks.do (kept null)."
        ),
        eligible_regions="Telangana (State-wide: Rural & Urban)",
        is_active=True,
        criteria=(
            CriterionSeed(
                category="ST",
                region_type="All",
                education_level="Post-Matric",
                course_scope=POST_MATRIC_COURSES_LABEL,
                income_limit=200000,
                income_limit_operator="<=",
                is_verified=True,
                notes=(
                    "Verified on WhoareEligible.do: ST Welfare annual family income "
                    "Rs. 2,00,000 or below across Telangana; deadline 31-03-2027 (2026-27)."
                ),
            ),
        ),
    ),
    ScholarshipSeed(
        name="Telangana ePASS Post-Matric Scholarship (BC)",
        provider="Backward Classes Welfare Department, Government of Telangana",
        description=(
            "Post-Matric Scholarship (Reimbursement of Tuition Fee and Maintenance Charges) "
            "for Backward Classes (BC-A, BC-B, BC-C, BC-D, BC-E) students domiciled in Telangana "
            "pursuing recognized post-matric courses including Group-I B.Tech / Engineering."
        ),
        state="Telangana",
        category="BC",
        course=POST_MATRIC_COURSES_LABEL,
        income_limit=None,
        academic_year="2026-27",
        application_open_date=None,
        application_deadline=POST_MATRIC_DEADLINE_2026_27,
        application_status="open",
        official_url=POST_MATRIC_OFFICIAL_URL,
        source_url=POST_MATRIC_SOURCE_URL,
        source_title=POST_MATRIC_SOURCE_TITLE,
        verified_at=VERIFIED_ON,
        verification_status="verified",
        eligibility_notes=(
            "Verified on WhoareEligible.do, CoursesOffered.do, and epassonlinelinks.do: "
            "BC Welfare students domiciled in Telangana pursuing recognized Group I-IV "
            "post-matric courses (including B.Tech / Engineering under Group-I). "
            "Area-specific annual family income ceiling: Rs. 1,50,000 (Rural) and "
            "Rs. 2,00,000 (Urban). " + POST_MATRIC_REGISTRATION_DISCLAIMER
        ),
        exclusion_notes=(
            POST_MATRIC_COMMON_EXCLUSIONS
            + " Parent income_limit is null because Rural (1,50,000) and Urban (2,00,000) "
            "thresholds differ; see criteria rows. Opening date is null."
        ),
        eligible_regions="Telangana (Rural <= 1,50,000; Urban <= 2,00,000)",
        is_active=True,
        criteria=(
            CriterionSeed(
                category="BC",
                region_type="Rural",
                education_level="Post-Matric",
                course_scope=POST_MATRIC_COURSES_LABEL,
                income_limit=150000,
                income_limit_operator="<=",
                is_verified=True,
                notes="Verified on WhoareEligible.do: Rural BC family income Rs. 1,50,000 or below.",
            ),
            CriterionSeed(
                category="BC",
                region_type="Urban",
                education_level="Post-Matric",
                course_scope=POST_MATRIC_COURSES_LABEL,
                income_limit=200000,
                income_limit_operator="<=",
                is_verified=True,
                notes="Verified on WhoareEligible.do: Urban BC family income Rs. 2,00,000 or below.",
            ),
        ),
    ),
    ScholarshipSeed(
        name="Telangana ePASS Post-Matric Scholarship (EBC)",
        provider="Backward Classes Welfare Department (EBC Welfare), Government of Telangana",
        description=(
            "Post-Matric Scholarship (Tuition Fee Reimbursement and Maintenance Support) "
            "for Economically Backward Classes (EBC) students domiciled in Telangana pursuing "
            "recognized post-matric degree/professional courses including B.Tech / Engineering."
        ),
        state="Telangana",
        category="EBC",
        course=(
            "Post-Matric Group-I (B.Tech / B.E., Engineering, Technology, Medicine, MBA, MCA), "
            "Group-II (PG, M.Phil, Ph.D., Graduate/PG Diplomas), Group-III (Degree courses); "
            "Intermediate only under Corporate College Admissions Scheme"
        ),
        income_limit=None,
        academic_year="2026-27",
        application_open_date=None,
        application_deadline=POST_MATRIC_DEADLINE_2026_27,
        application_status="open",
        official_url=POST_MATRIC_OFFICIAL_URL,
        source_url=POST_MATRIC_SOURCE_URL,
        source_title=POST_MATRIC_SOURCE_TITLE,
        verified_at=VERIFIED_ON,
        verification_status="verified",
        eligibility_notes=(
            "Verified on WhoareEligible.do, CoursesOffered.do, and epassonlinelinks.do: "
            "EBC students domiciled in Telangana pursuing recognized Group I-III post-matric "
            "courses (including B.Tech / Engineering under Group-I); Intermediate courses are "
            "eligible only if selected under Corporate College Admissions Scheme. Rural limit "
            "Rs. 1,50,000; Urban limit Rs. 2,00,000. " + POST_MATRIC_REGISTRATION_DISCLAIMER
        ),
        exclusion_notes=(
            POST_MATRIC_COMMON_EXCLUSIONS
            + " General Intermediate courses outside the Corporate College Admissions Scheme are "
            "excluded for EBC per WhoareEligible.do. Parent income_limit is null due to Rural/Urban split."
        ),
        eligible_regions="Telangana (Rural <= 1,50,000; Urban <= 2,00,000)",
        is_active=True,
        criteria=(
            CriterionSeed(
                category="EBC",
                region_type="Rural",
                education_level="Post-Matric",
                course_scope=(
                    "Post-Matric Group-I (B.Tech / Engineering, Medicine, MBA, MCA), Group-II "
                    "(PG/Ph.D./Diplomas), Group-III (Degree); Corporate Scheme Intermediate"
                ),
                income_limit=150000,
                income_limit_operator="<=",
                is_verified=True,
                notes="Verified on WhoareEligible.do: Rural EBC family income Rs. 1,50,000 or below.",
            ),
            CriterionSeed(
                category="EBC",
                region_type="Urban",
                education_level="Post-Matric",
                course_scope=(
                    "Post-Matric Group-I (B.Tech / Engineering, Medicine, MBA, MCA), Group-II "
                    "(PG/Ph.D./Diplomas), Group-III (Degree); Corporate Scheme Intermediate"
                ),
                income_limit=200000,
                income_limit_operator="<=",
                is_verified=True,
                notes="Verified on WhoareEligible.do: Urban EBC family income Rs. 2,00,000 or below.",
            ),
        ),
    ),
    ScholarshipSeed(
        name="Telangana ePASS Post-Matric Scholarship (Minority)",
        provider="Minorities Welfare Department, Government of Telangana",
        description=(
            "Post-Matric Scholarship (RTF and MTF) for students from notified minority "
            "communities domiciled in Telangana pursuing recognized post-matric courses "
            "including Group-I B.Tech / Engineering."
        ),
        state="Telangana",
        category="Minority",
        course=POST_MATRIC_COURSES_LABEL,
        income_limit=None,
        academic_year="2026-27",
        application_open_date=None,
        application_deadline=POST_MATRIC_DEADLINE_2026_27,
        application_status="open",
        official_url=POST_MATRIC_OFFICIAL_URL,
        source_url=POST_MATRIC_SOURCE_URL,
        source_title=POST_MATRIC_SOURCE_TITLE,
        verified_at=VERIFIED_ON,
        verification_status="verified",
        eligibility_notes=(
            "Verified on WhoareEligible.do, CoursesOffered.do, and epassonlinelinks.do: "
            "Minority Welfare students domiciled in Telangana pursuing recognized Group I-IV "
            "post-matric courses (including B.Tech / Engineering under Group-I). Rural limit "
            "Rs. 1,50,000; Urban limit Rs. 2,00,000. " + POST_MATRIC_REGISTRATION_DISCLAIMER
        ),
        exclusion_notes=(
            POST_MATRIC_COMMON_EXCLUSIONS
            + " Parent income_limit is null because Rural (1,50,000) and Urban (2,00,000) "
            "thresholds differ; see criteria rows. Opening date is null."
        ),
        eligible_regions="Telangana (Rural <= 1,50,000; Urban <= 2,00,000)",
        is_active=True,
        criteria=(
            CriterionSeed(
                category="Minority",
                region_type="Rural",
                education_level="Post-Matric",
                course_scope=POST_MATRIC_COURSES_LABEL,
                income_limit=150000,
                income_limit_operator="<=",
                is_verified=True,
                notes="Verified on WhoareEligible.do: Rural Minority family income Rs. 1,50,000 or below.",
            ),
            CriterionSeed(
                category="Minority",
                region_type="Urban",
                education_level="Post-Matric",
                course_scope=POST_MATRIC_COURSES_LABEL,
                income_limit=200000,
                income_limit_operator="<=",
                is_verified=True,
                notes="Verified on WhoareEligible.do: Urban Minority family income Rs. 2,00,000 or below.",
            ),
        ),
    ),
    ScholarshipSeed(
        name="Telangana ePASS Post-Matric Scholarship (Disabled Welfare)",
        provider=(
            "Department for Empowerment of Persons with Disabilities, Senior Citizens & "
            "Transgender Persons, Government of Telangana"
        ),
        description=(
            "Post-Matric Scholarship supporting students with disabilities (DW) domiciled in "
            "Telangana pursuing recognized post-matric courses including Group-I B.Tech / Engineering."
        ),
        state="Telangana",
        category="Disabled Welfare",
        course=POST_MATRIC_COURSES_LABEL,
        income_limit=100000,
        academic_year="2026-27",
        application_open_date=None,
        application_deadline=POST_MATRIC_DEADLINE_2026_27,
        application_status="open",
        official_url=POST_MATRIC_OFFICIAL_URL,
        source_url=POST_MATRIC_SOURCE_URL,
        source_title=POST_MATRIC_SOURCE_TITLE,
        verified_at=VERIFIED_ON,
        verification_status="partially_verified",
        eligibility_notes=(
            "Verified on WhoareEligible.do, CoursesOffered.do, and epassonlinelinks.do: "
            "Disabled Welfare students domiciled in Telangana with parental income of "
            "Rs. 1,00,000 or below pursuing recognized Group I-IV post-matric courses "
            "(including B.Tech / Engineering under Group-I). Note: specific medical disability "
            "percentage certificate thresholds are not listed on WhoareEligible.do and require "
            "departmental confirmation. " + POST_MATRIC_REGISTRATION_DISCLAIMER
        ),
        exclusion_notes=(
            POST_MATRIC_COMMON_EXCLUSIONS
            + " Parental income above Rs. 1,00,000 is ineligible. Opening date and disability "
            "percentage threshold require confirmation from Disabled Welfare norms."
        ),
        eligible_regions="Telangana (State-wide: Rural & Urban)",
        is_active=True,
        criteria=(
            CriterionSeed(
                category="Disabled Welfare",
                region_type="All",
                education_level="Post-Matric",
                course_scope=POST_MATRIC_COURSES_LABEL,
                income_limit=100000,
                income_limit_operator="<=",
                is_verified=True,
                notes=(
                    "Income limit Rs. 1,00,000 or below verified on WhoareEligible.do; disability "
                    "percentage threshold requires separate departmental G.O. confirmation."
                ),
            ),
        ),
    ),
    ScholarshipSeed(
        name="Telangana ePASS Pre-Matric Scholarship",
        provider=(
            "SC Development, Tribal Welfare, BC Welfare & Disabled Welfare Departments, "
            "Government of Telangana"
        ),
        description=(
            "Pre-Matric school scholarship scheme administered via Telangana ePASS for eligible "
            "school students (Classes 5–10; Classes 1–10 for Disabled Welfare) to support school retention."
        ),
        state="Telangana",
        category="SC / ST / BC / Disabled Welfare",
        course="Pre-Matric School Education (Classes 1 to 10 only)",
        income_limit=None,
        academic_year="2026-27",
        application_open_date=None,
        application_deadline=None,
        application_status="requires_confirmation",
        official_url="https://telanganaepass.cgg.gov.in/PrematricLinks.do",
        source_url="https://telanganaepass.cgg.gov.in/PrematricLinks.do",
        source_title=(
            "Telangana ePASS Pre-Matric Services (2026-27 Fresh SC/ST/PWD & Renewal SC/ST/BC) "
            "& WhoareEligible.do"
        ),
        verified_at=VERIFIED_ON,
        verification_status="partially_verified",
        eligibility_notes=(
            "PrematricLinks.do displays 2026-27 registration links for SC/ST/PWD Fresh and "
            "SC/ST/BC Renewal (referencing G.O.Ms.No. 57, 47, 15 SCW; G.O.Ms.No. 36, 18 TW; "
            "G.O.Ms.No. 298 BCW), without publishing a closing deadline on that page."
        ),
        exclusion_notes=(
            "Strictly for school students (Classes 1–10). College, Intermediate, Diploma, B.Tech, "
            "and Degree students are NOT eligible. Post-Matric 31-03-2027 deadline does not "
            "apply; Pre-Matric closing date kept null pending explicit circular."
        ),
        eligible_regions="Telangana (Rural/Urban distinction applies to BC)",
        is_active=True,
        criteria=(
            CriterionSeed(
                category="SC",
                region_type="All",
                education_level="Pre-Matric (Classes 5-10)",
                course_scope="School Education (Classes 5 to 10)",
                income_limit=200000,
                income_limit_operator="<=",
                is_verified=False,
                notes="Pre-Matric SC baseline Rs. 2,00,000; confirm exact ceiling in G.O.Ms.No. 57/47.",
            ),
            CriterionSeed(
                category="ST",
                region_type="All",
                education_level="Pre-Matric (Classes 5-10)",
                course_scope="School Education (Classes 5 to 10)",
                income_limit=200000,
                income_limit_operator="<=",
                is_verified=False,
                notes="Pre-Matric ST baseline Rs. 2,00,000; confirm exact ceiling in G.O.Ms.No. 36/18.",
            ),
            CriterionSeed(
                category="BC",
                region_type="Rural",
                education_level="Pre-Matric (Classes 5-10)",
                course_scope="School Education (Classes 5 to 10)",
                income_limit=150000,
                income_limit_operator="<=",
                is_verified=False,
                notes="Pre-Matric BC Rural Rs. 1,50,000; confirm exact ceiling in G.O.Ms.No. 298.",
            ),
            CriterionSeed(
                category="BC",
                region_type="Urban",
                education_level="Pre-Matric (Classes 5-10)",
                course_scope="School Education (Classes 5 to 10)",
                income_limit=200000,
                income_limit_operator="<=",
                is_verified=False,
                notes="Pre-Matric BC Urban Rs. 2,00,000; confirm exact ceiling in G.O.Ms.No. 298.",
            ),
            CriterionSeed(
                category="Disabled Welfare",
                region_type="All",
                education_level="Pre-Matric (Classes 1-10)",
                course_scope="School Education (Classes 1 to 10)",
                income_limit=100000,
                income_limit_operator="<=",
                is_verified=False,
                notes="Pre-Matric Disabled Welfare Rs. 1,00,000; confirm against department circular.",
            ),
        ),
    ),
    ScholarshipSeed(
        name="Dr. B.R. Ambedkar Overseas Vidya Nidhi (SC/ST)",
        provider=(
            "Scheduled Castes Development Department & Tribal Welfare Department, "
            "Government of Telangana"
        ),
        description=(
            "Overseas scholarship grant up to Rs. 20 lakhs (or actual fee per admission letter, "
            "whichever is less), plus one-way economy ticket and visa charges, for SC and ST students "
            "pursuing Postgraduate or Doctoral studies in 10 approved foreign countries."
        ),
        state="Telangana",
        category="SC / ST",
        course="Overseas Postgraduate (Master's) and Ph.D. Abroad",
        income_limit=500000,
        academic_year=None,
        application_open_date=None,
        application_deadline=None,
        application_status="requires_confirmation",
        official_url="https://telanganaepass.cgg.gov.in/OverseasLinks.do",
        source_url="https://telanganaepass.cgg.gov.in/OverseasLinks.do",
        source_title=(
            "Telangana ePASS Overseas Scholarship Services — Ambedkar Overseas Vidya Nidhi "
            "(SC: G.O.Ms.No. 54, G.O.Ms.No. 2 Dt. 05.02.2021; ST: G.O.Ms.No. 36)"
        ),
        verified_at=VERIFIED_ON,
        verification_status="partially_verified",
        eligibility_notes=(
            "Verified on OverseasLinks.do: family (student + parent) annual income must be less than "
            "Rs. 5,00,000 from all sources; minimum 60% in Graduation; eligible GRE/GMAT and English "
            "proficiency score (ST specifies GRE 260 / GMAT 500 / TOEFL 60 / IELTS 6.0 / PTE 50); "
            "eligible countries: USA, UK, Australia, Canada, Singapore, Germany, New Zealand, Japan, "
            "France, South Korea."
        ),
        exclusion_notes=(
            "Only 1 child from a family is eligible. Undergraduate students are not eligible. "
            "ST section on OverseasLinks.do displays a closed 13-10-2024 notice and SC section shows "
            "SLSC selection results without a current open registration deadline—Post-Matric dates "
            "do not apply."
        ),
        eligible_regions="Telangana (Overseas study in 10 eligible countries)",
        is_active=True,
        criteria=(
            CriterionSeed(
                category="SC",
                region_type="All",
                education_level="Overseas PG / Ph.D.",
                course_scope="Postgraduate / Ph.D. abroad (10 approved countries)",
                income_limit=500000,
                income_limit_operator="<",
                is_verified=True,
                notes=(
                    "G.O.Ms.No. 54 / G.O.Ms.No. 2 (Dt. 05.02.2021): income < Rs. 5,00,000; "
                    "60% graduation; GRE/GMAT & English score per GO. Active intake dates unconfirmed."
                ),
            ),
            CriterionSeed(
                category="ST",
                region_type="All",
                education_level="Overseas PG / Ph.D.",
                course_scope="Postgraduate / Ph.D. abroad (10 approved countries)",
                income_limit=500000,
                income_limit_operator="<",
                is_verified=True,
                notes=(
                    "G.O.Ms.No. 36: income < Rs. 5,00,000; 60% graduation; GRE 260 / GMAT 500 / "
                    "TOEFL 60 / IELTS 6.0 / PTE 50. Portal shows closed 2024 notice; next cycle unconfirmed."
                ),
            ),
        ),
    ),
    ScholarshipSeed(
        name="Chief Minister's Overseas Scholarship Scheme for Minorities",
        provider="Minorities Welfare Department, Government of Telangana",
        description=(
            "Overseas scholarship grant up to Rs. 20 lakhs (or actual fee per admission letter, "
            "whichever is less) plus one-way economy ticket for Minority students pursuing Postgraduate "
            "or Doctoral studies in 10 approved foreign countries."
        ),
        state="Telangana",
        category="Minority",
        course="Overseas Postgraduate (Master's) and Ph.D. Abroad",
        income_limit=500000,
        academic_year="2026",
        application_open_date=None,
        application_deadline=date(2026, 12, 31),
        application_status="open",
        official_url="https://telanganaepass.cgg.gov.in/OverseasLinks.do",
        source_url="https://telanganaepass.cgg.gov.in/OverseasLinks.do",
        source_title=(
            "Telangana ePASS Overseas Scholarship Services — Chief Minister's Overseas "
            "Scholarship Scheme for Minorities (G.O.Ms.No. 24 & G.O.Ms.No. 23)"
        ),
        verified_at=VERIFIED_ON,
        verification_status="partially_verified",
        eligibility_notes=(
            "Verified on OverseasLinks.do: family income < Rs. 5,00,000 per annum from all sources; "
            "60% in Graduation and eligible GRE/GMAT & English proficiency score per G.O.; "
            "eligible countries: USA, UK, Australia, Canada, Singapore, Germany, New Zealand, Japan, "
            "France, South Korea. Portal shows registration open until 31-12-2026 at 5.00 PM "
            "(registration availability does not guarantee eligibility or award)."
        ),
        exclusion_notes=(
            "Only 1 child from a family is eligible. Opening date and exact numeric GRE/GMAT cutoffs "
            "in G.O.Ms.No. 24/23 are not printed inline on OverseasLinks.do. Undergraduate students "
            "are not eligible."
        ),
        eligible_regions="Telangana (Overseas study in 10 eligible countries)",
        is_active=True,
        criteria=(
            CriterionSeed(
                category="Minority",
                region_type="All",
                education_level="Overseas PG / Ph.D.",
                course_scope="Postgraduate / Ph.D. abroad (10 approved countries)",
                income_limit=500000,
                income_limit_operator="<",
                is_verified=True,
                notes=(
                    "G.O.Ms.No. 24 & G.O.Ms.No. 23: income < Rs. 5,00,000; 60% graduation; "
                    "registration deadline 31-12-2026 verified on OverseasLinks.do."
                ),
            ),
        ),
    ),
    ScholarshipSeed(
        name="Mahatma Jyothiba Phule Overseas Vidya Nidhi (BC/EBC)",
        provider="Backward Classes Welfare Department, Government of Telangana",
        description=(
            "Overseas scholarship program for meritorious BC (BC-A, BC-B, BC-D) and EBC students "
            "domiciled in Telangana pursuing Postgraduate or Doctoral education abroad."
        ),
        state="Telangana",
        category="BC / EBC",
        course="Overseas Postgraduate (Master's) and Ph.D. Abroad",
        income_limit=500000,
        academic_year="2026",
        application_open_date=None,
        application_deadline=None,
        application_status="requires_confirmation",
        official_url="https://telanganaepass.cgg.gov.in/OverseasLinks.do",
        source_url="https://telanganaepass.cgg.gov.in/OverseasLinks.do",
        source_title=(
            "Telangana ePASS Overseas Scholarship Services — Mahatma Jyothiba Phule Overseas "
            "Vidya Nidhi (2016BCW_MS23.PDF & 2017BCW_MS22.pdf)"
        ),
        verified_at=VERIFIED_ON,
        verification_status="partially_verified",
        eligibility_notes=(
            "Verified on OverseasLinks.do: covers BC (BC-A, BC-B, BC-D) and EBC students; "
            "merit list weightage is Graduation 60%, GRE/GMAT 20%, TOEFL/IELTS/PTE 20%; Fall 2026 "
            "certificate verification schedule published. Family income ceiling Rs. 5,00,000 per "
            "BC Welfare G.O. / myScheme summary (PDF rupee confirmation noted)."
        ),
        exclusion_notes=(
            "Undergraduate students are excluded. Registration opening/closing dates are not shown "
            "on OverseasLinks.do (left null; Post-Matric dates do not apply)."
        ),
        eligible_regions="Telangana (Overseas study)",
        is_active=True,
        criteria=(
            CriterionSeed(
                category="BC",
                region_type="All",
                education_level="Overseas PG / Ph.D.",
                course_scope="Postgraduate / Ph.D. abroad",
                income_limit=500000,
                income_limit_operator="<",
                is_verified=False,
                notes=(
                    "Merit weightage verified on OverseasLinks.do; Rs. 5,00,000 income cap requires "
                    "direct confirmation from 2016BCW_MS23.PDF / 2017BCW_MS22.pdf."
                ),
            ),
            CriterionSeed(
                category="EBC",
                region_type="All",
                education_level="Overseas PG / Ph.D.",
                course_scope="Postgraduate / Ph.D. abroad",
                income_limit=500000,
                income_limit_operator="<",
                is_verified=False,
                notes=(
                    "Merit weightage verified on OverseasLinks.do; Rs. 5,00,000 income cap requires "
                    "direct confirmation from 2016BCW_MS23.PDF / 2017BCW_MS22.pdf."
                ),
            ),
        ),
    ),
)


def seed_verified_scholarships(db: Session) -> dict[str, int]:
    """Idempotently insert or update verified Telangana scholarships without redundant writes."""
    created_schemes = 0
    updated_schemes = 0
    unchanged_schemes = 0
    created_criteria = 0
    updated_criteria = 0
    unchanged_criteria = 0

    for item in VERIFIED_TELANGANA_SCHOLARSHIPS:
        existing = db.scalar(
            select(Scholarship).where(
                Scholarship.name == item.name,
                Scholarship.provider == item.provider,
            )
        )
        fields: dict[str, Any] = {
            "name": item.name,
            "provider": item.provider,
            "description": item.description,
            "state": item.state,
            "category": item.category,
            "course": item.course,
            "income_limit": item.income_limit,
            "academic_year": item.academic_year,
            "application_open_date": item.application_open_date,
            "application_deadline": item.application_deadline,
            "application_status": item.application_status,
            "official_url": item.official_url,
            "source_url": item.source_url,
            "source_title": item.source_title,
            "verified_at": item.verified_at,
            "verification_status": item.verification_status,
            "eligibility_notes": item.eligibility_notes,
            "exclusion_notes": item.exclusion_notes,
            "eligible_regions": item.eligible_regions,
            "is_active": item.is_active,
        }

        if existing is None:
            scholarship = Scholarship(**fields)
            db.add(scholarship)
            db.flush()
            created_schemes += 1
        else:
            scholarship = existing
            scheme_changed = False
            for attr, val in fields.items():
                if getattr(scholarship, attr) != val:
                    setattr(scholarship, attr, val)
                    scheme_changed = True
            if scheme_changed:
                updated_schemes += 1
            else:
                unchanged_schemes += 1

        for crit in item.criteria:
            existing_crit = db.scalar(
                select(ScholarshipEligibilityCriterion).where(
                    ScholarshipEligibilityCriterion.scholarship_id == scholarship.id,
                    ScholarshipEligibilityCriterion.category == crit.category,
                    ScholarshipEligibilityCriterion.region_type == crit.region_type,
                    ScholarshipEligibilityCriterion.education_level
                    == crit.education_level,
                )
            )
            crit_fields = {
                "category": crit.category,
                "region_type": crit.region_type,
                "education_level": crit.education_level,
                "course_scope": crit.course_scope,
                "income_limit": crit.income_limit,
                "income_limit_operator": crit.income_limit_operator,
                "is_verified": crit.is_verified,
                "notes": crit.notes,
            }
            if existing_crit is None:
                db.add(
                    ScholarshipEligibilityCriterion(
                        scholarship_id=scholarship.id,
                        **crit_fields,
                    )
                )
                created_criteria += 1
            else:
                crit_changed = False
                for attr, val in crit_fields.items():
                    if getattr(existing_crit, attr) != val:
                        setattr(existing_crit, attr, val)
                        crit_changed = True
                if crit_changed:
                    updated_criteria += 1
                else:
                    unchanged_criteria += 1

    if created_schemes or updated_schemes or created_criteria or updated_criteria:
        db.commit()

    return {
        "created_schemes": created_schemes,
        "updated_schemes": updated_schemes,
        "unchanged_schemes": unchanged_schemes,
        "created_criteria": created_criteria,
        "updated_criteria": updated_criteria,
        "unchanged_criteria": unchanged_criteria,
    }


def main() -> None:
    """CLI entry point to initialize schema and run idempotent seeding."""
    parser = argparse.ArgumentParser(
        description="Seed verified Telangana scholarship records into the HAVIHA database."
    )
    parser.parse_args()
    init_db()
    with SessionLocal() as db:
        summary = seed_verified_scholarships(db)
    print(f"Seed complete: {summary}")


if __name__ == "__main__":
    main()
