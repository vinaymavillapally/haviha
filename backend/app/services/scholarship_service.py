"""Database operations for scholarship catalog queries."""

from fastapi import HTTPException, status
from sqlalchemy import exists, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models.scholarship import Scholarship, ScholarshipEligibilityCriterion


def list_scholarships(
    db: Session,
    *,
    state: str | None = None,
    category: str | None = None,
    course: str | None = None,
    education_level: str | None = None,
    scholarship_type: str | None = None,
    academic_year: str | None = None,
    application_status: str | None = None,
    is_active: bool | None = None,
    search: str | None = None,
    limit: int = 20,
    offset: int = 0,
) -> tuple[list[Scholarship], int]:
    """Return a paginated, filtered list of scholarships with eligibility criteria."""
    filters = []

    if state and state.strip():
        filters.append(func.lower(Scholarship.state) == state.strip().lower())

    if category and category.strip():
        normalized_category = category.strip().lower()
        filters.append(
            or_(
                func.lower(Scholarship.category) == normalized_category,
                exists().where(
                    ScholarshipEligibilityCriterion.scholarship_id == Scholarship.id,
                    func.lower(ScholarshipEligibilityCriterion.category)
                    == normalized_category,
                ),
            )
        )

    if course and course.strip():
        course_term = f"%{course.strip()}%"
        filters.append(
            or_(
                Scholarship.course.ilike(course_term),
                exists().where(
                    ScholarshipEligibilityCriterion.scholarship_id == Scholarship.id,
                    ScholarshipEligibilityCriterion.course_scope.ilike(course_term),
                ),
            )
        )

    if education_level and education_level.strip():
        lvl_term = f"%{education_level.strip()}%"
        filters.append(
            exists().where(
                ScholarshipEligibilityCriterion.scholarship_id == Scholarship.id,
                ScholarshipEligibilityCriterion.education_level.ilike(lvl_term),
            )
        )

    if scholarship_type and scholarship_type.strip():
        type_norm = scholarship_type.strip().lower()
        type_term = f"%{type_norm}%"
        filters.append(
            or_(
                Scholarship.name.ilike(type_term),
                Scholarship.course.ilike(type_term),
                exists().where(
                    ScholarshipEligibilityCriterion.scholarship_id == Scholarship.id,
                    ScholarshipEligibilityCriterion.education_level.ilike(type_term),
                ),
            )
        )

    if academic_year and academic_year.strip():
        filters.append(
            func.lower(Scholarship.academic_year) == academic_year.strip().lower()
        )

    if application_status and application_status.strip():
        filters.append(
            func.lower(Scholarship.application_status)
            == application_status.strip().lower()
        )

    if is_active is not None:
        filters.append(Scholarship.is_active == is_active)

    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                Scholarship.name.ilike(term),
                Scholarship.provider.ilike(term),
                Scholarship.description.ilike(term),
                Scholarship.eligibility_notes.ilike(term),
                Scholarship.source_title.ilike(term),
            )
        )

    total_stmt = select(func.count(Scholarship.id)).where(*filters)
    total = int(db.scalar(total_stmt) or 0)

    items_stmt = (
        select(Scholarship)
        .options(selectinload(Scholarship.criteria))
        .where(*filters)
        .order_by(
            Scholarship.is_active.desc(),
            Scholarship.application_deadline.asc().nullslast(),
            Scholarship.id.asc(),
        )
        .offset(offset)
        .limit(limit)
    )
    items = list(db.scalars(items_stmt).all())
    return items, total


def get_scholarship(db: Session, scholarship_id: int) -> Scholarship:
    """Fetch a scholarship with its criteria and provenance or raise 404."""
    stmt = (
        select(Scholarship)
        .options(selectinload(Scholarship.criteria))
        .where(Scholarship.id == scholarship_id)
    )
    scholarship = db.scalar(stmt)
    if scholarship is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Scholarship {scholarship_id} not found.",
        )
    return scholarship
