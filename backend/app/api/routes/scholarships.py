"""API routes for querying scholarship catalog records, discovery filtering, and detail assessment."""

from datetime import date

from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_student
from app.core.database import get_db
from app.models.student import StudentProfile
from app.schemas.eligibility import LocationType
from app.schemas.scholarship import (
    ScholarshipDetailAssessmentResponse,
    ScholarshipDiscoveryResponse,
    ScholarshipListResponse,
    ScholarshipRead,
    ScholarshipSortBy,
)
from app.services.scholarship_discovery_service import (
    discover_scholarships_for_student,
    get_scholarship_detail_assessment,
)
from app.services.scholarship_service import get_scholarship, list_scholarships

router = APIRouter(prefix="/scholarships", tags=["scholarships"])


@router.get(
    "/discover",
    response_model=ScholarshipDiscoveryResponse,
    summary="Discover, filter, sort, and assess scholarships for the authenticated student",
)
def discover_scholarships_endpoint(
    search: str | None = Query(default=None, min_length=1, max_length=120),
    education_level: str | None = Query(default=None, min_length=1, max_length=80),
    category: str | None = Query(default=None, min_length=1, max_length=64),
    state: str | None = Query(default=None, min_length=1, max_length=80),
    scholarship_type: str | None = Query(default=None, min_length=1, max_length=64),
    application_status: str | None = Query(default=None, min_length=1, max_length=32),
    sort_by: ScholarshipSortBy = Query(default="relevance"),
    location_type: LocationType | None = Query(default=None),
    evaluation_date: date | None = Query(default=None),
    current_student: StudentProfile = Depends(get_current_student),
    db: Session = Depends(get_db),
) -> ScholarshipDiscoveryResponse:
    """Evaluate and filter scholarships deterministically for the authenticated student."""
    return discover_scholarships_for_student(
        db,
        student=current_student,
        search=search,
        education_level=education_level,
        category=category,
        state=state,
        scholarship_type=scholarship_type,
        application_status=application_status,
        sort_by=sort_by,
        location_type=location_type,
        evaluation_date=evaluation_date,
    )


@router.get(
    "/{scholarship_id}/detail",
    response_model=ScholarshipDetailAssessmentResponse,
    summary="Get complete scholarship details with deterministic eligibility breakdown for the student",
)
def get_scholarship_detail_assessment_endpoint(
    scholarship_id: int = Path(gt=0),
    location_type: LocationType | None = Query(default=None),
    evaluation_date: date | None = Query(default=None),
    current_student: StudentProfile = Depends(get_current_student),
    db: Session = Depends(get_db),
) -> ScholarshipDetailAssessmentResponse:
    """Retrieve verified details and profile eligibility breakdown for one scholarship."""
    return get_scholarship_detail_assessment(
        db,
        scholarship_id=scholarship_id,
        student=current_student,
        location_type=location_type,
        evaluation_date=evaluation_date,
    )


@router.get(
    "",
    response_model=ScholarshipListResponse,
    summary="List scholarships with pagination and filtering",
)
def list_scholarships_endpoint(
    state: str | None = Query(default=None, min_length=1, max_length=80),
    category: str | None = Query(default=None, min_length=1, max_length=64),
    course: str | None = Query(default=None, min_length=1, max_length=160),
    education_level: str | None = Query(default=None, min_length=1, max_length=80),
    scholarship_type: str | None = Query(default=None, min_length=1, max_length=64),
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
        education_level=education_level,
        scholarship_type=scholarship_type,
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
