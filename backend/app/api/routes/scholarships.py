"""API routes for querying scholarship catalog records and verified criteria."""

from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.scholarship import ScholarshipListResponse, ScholarshipRead
from app.services.scholarship_service import get_scholarship, list_scholarships

router = APIRouter(prefix="/scholarships", tags=["scholarships"])


@router.get(
    "",
    response_model=ScholarshipListResponse,
    summary="List scholarships with pagination and filtering",
)
def list_scholarships_endpoint(
    state: str | None = Query(default=None, min_length=1, max_length=80),
    category: str | None = Query(default=None, min_length=1, max_length=64),
    course: str | None = Query(default=None, min_length=1, max_length=160),
    academic_year: str | None = Query(default=None, min_length=1, max_length=32),
    application_status: str | None = Query(default=None, min_length=1, max_length=32),
    is_active: bool | None = Query(default=None),
    search: str | None = Query(default=None, min_length=1, max_length=120),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> ScholarshipListResponse:
    """Return paginated scholarship schemes matching optional filter criteria."""
    items, total = list_scholarships(
        db,
        state=state,
        category=category,
        course=course,
        academic_year=academic_year,
        application_status=application_status,
        is_active=is_active,
        search=search,
        limit=limit,
        offset=offset,
    )
    return ScholarshipListResponse(
        items=[ScholarshipRead.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/{scholarship_id}",
    response_model=ScholarshipRead,
    summary="Get a scholarship with eligibility criteria and source provenance",
)
def get_scholarship_endpoint(
    scholarship_id: int = Path(gt=0),
    db: Session = Depends(get_db),
) -> ScholarshipRead:
    """Retrieve a single scholarship scheme by ID."""
    scholarship = get_scholarship(db, scholarship_id)
    return ScholarshipRead.model_validate(scholarship)
