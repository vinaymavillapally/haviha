"""API routes for managing student profiles."""

from fastapi import APIRouter, Depends, Path, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.student import (
    StudentProfileCreate,
    StudentProfileRead,
    StudentProfileUpdate,
)
from app.services.student_service import (
    create_student_profile,
    get_student_profile,
    update_student_profile,
)

router = APIRouter(prefix="/students", tags=["students"])


@router.post(
    "",
    response_model=StudentProfileRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a student profile",
)
def create_student_endpoint(
    payload: StudentProfileCreate,
    db: Session = Depends(get_db),
) -> StudentProfileRead:
    """Create and return a new student profile."""
    student = create_student_profile(db, payload)
    return StudentProfileRead.model_validate(student)


@router.get(
    "/{student_id}",
    response_model=StudentProfileRead,
    summary="Get a student profile by ID",
)
def get_student_endpoint(
    student_id: int = Path(gt=0),
    db: Session = Depends(get_db),
) -> StudentProfileRead:
    """Retrieve a student profile by ID."""
    student = get_student_profile(db, student_id)
    return StudentProfileRead.model_validate(student)


@router.patch(
    "/{student_id}",
    response_model=StudentProfileRead,
    summary="Update a student profile",
)
def update_student_endpoint(
    payload: StudentProfileUpdate,
    student_id: int = Path(gt=0),
    db: Session = Depends(get_db),
) -> StudentProfileRead:
    """Partially update an existing student profile."""
    student = update_student_profile(db, student_id, payload)
    return StudentProfileRead.model_validate(student)
