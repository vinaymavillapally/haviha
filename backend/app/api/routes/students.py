"""Authenticated API routes for managing the current user's student profile."""

from fastapi import APIRouter, Depends, HTTPException, Path, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import (
    assert_student_ownership,
    get_current_student,
    get_current_user,
    require_csrf_for_cookie_mutation,
)
from app.core.database import get_db
from app.models.auth import User
from app.models.student import StudentProfile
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


@router.get(
    "/me",
    response_model=StudentProfileRead,
    summary="Get the authenticated user's student profile",
)
def get_my_student_endpoint(
    current_student: StudentProfile = Depends(get_current_student),
) -> StudentProfileRead:
    """Return the single student profile linked to the authenticated user."""
    return StudentProfileRead.model_validate(current_student)


@router.patch(
    "/me",
    response_model=StudentProfileRead,
    summary="Update the authenticated user's student profile",
)
def update_my_student_endpoint(
    payload: StudentProfileUpdate,
    current_student: StudentProfile = Depends(get_current_student),
    _: None = Depends(require_csrf_for_cookie_mutation),
    db: Session = Depends(get_db),
) -> StudentProfileRead:
    """Partially update the authenticated user's linked student profile."""
    student = update_student_profile(db, current_student.id, payload)
    return StudentProfileRead.model_validate(student)


@router.post(
    "",
    response_model=StudentProfileRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a student profile if none is linked to the authenticated user",
)
def create_student_endpoint(
    payload: StudentProfileCreate,
    current_user: User = Depends(get_current_user),
    _: None = Depends(require_csrf_for_cookie_mutation),
    db: Session = Depends(get_db),
) -> StudentProfileRead:
    """Create a linked student profile only when the authenticated user has none."""
    existing = db.scalars(
        select(StudentProfile).where(StudentProfile.user_id == current_user.id)
    ).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A student profile is already linked to your account. Update your existing profile instead.",
        )
    student = create_student_profile(db, payload)
    student.user_id = current_user.id
    db.commit()
    db.refresh(student)
    return StudentProfileRead.model_validate(student)


@router.get(
    "/{student_id}",
    response_model=StudentProfileRead,
    summary="Get the authenticated user's student profile by ID",
)
def get_student_endpoint(
    student_id: int = Path(gt=0),
    current_student: StudentProfile = Depends(get_current_student),
    db: Session = Depends(get_db),
) -> StudentProfileRead:
    """Retrieve the owned student profile (returns 403 if targeting another student)."""
    assert_student_ownership(student_id, current_student)
    student = get_student_profile(db, current_student.id)
    return StudentProfileRead.model_validate(student)


@router.patch(
    "/{student_id}",
    response_model=StudentProfileRead,
    summary="Update the authenticated user's student profile by ID",
)
def update_student_endpoint(
    payload: StudentProfileUpdate,
    student_id: int = Path(gt=0),
    current_student: StudentProfile = Depends(get_current_student),
    _: None = Depends(require_csrf_for_cookie_mutation),
    db: Session = Depends(get_db),
) -> StudentProfileRead:
    """Partially update the owned student profile (returns 403 if targeting another student)."""
    assert_student_ownership(student_id, current_student)
    student = update_student_profile(db, current_student.id, payload)
    return StudentProfileRead.model_validate(student)
