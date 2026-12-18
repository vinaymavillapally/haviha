"""Database operations for scholarship catalog queries."""

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.scholarship import Scholarship


def list_scholarships(
    db: Session,
    *,
    state: str | None = None,
    category: str | None = None,
    course: str | None = None,
    is_active: bool | None = None,
    search: str | None = None,
    limit: int = 20,
    offset: int = 0,
) -> tuple[list[Scholarship], int]:
    """Return a paginated, optionally filtered list of scholarships and total count."""
    filters = []

    if state and state.strip():
        filters.append(func.lower(Scholarship.state) == state.strip().lower())
    if category and category.strip():
        filters.append(func.lower(Scholarship.category) == category.strip().lower())
    if course and course.strip():
        filters.append(func.lower(Scholarship.course) == course.strip().lower())
    if is_active is not None:
        filters.append(Scholarship.is_active == is_active)
    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                Scholarship.name.ilike(term),
                Scholarship.provider.ilike(term),
            )
        )

    total_stmt = select(func.count(Scholarship.id)).where(*filters)
    total = int(db.scalar(total_stmt) or 0)

    items_stmt = (
        select(Scholarship)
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
    """Fetch a scholarship by primary key or raise 404."""
    scholarship = db.get(Scholarship, scholarship_id)
    if scholarship is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Scholarship {scholarship_id} not found.",
        )
    return scholarship
