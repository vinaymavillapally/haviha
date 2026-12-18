"""Database operations for student profiles."""

from fastapi import HTTPException, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.student import StudentProfile
from app.schemas.student import StudentProfileCreate, StudentProfileUpdate


def create_student_profile(
    db: Session, payload: StudentProfileCreate
) -> StudentProfile:
    """Persist a new student profile record."""
    student = StudentProfile(**payload.model_dump())
    try:
        db.add(student)
        db.commit()
        db.refresh(student)
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create student profile.",
        ) from exc
    return student


def get_student_profile(db: Session, student_id: int) -> StudentProfile:
    """Fetch a student profile by primary key or raise 404."""
    student = db.get(StudentProfile, student_id)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student profile {student_id} not found.",
        )
    return student


def update_student_profile(
    db: Session, student_id: int, payload: StudentProfileUpdate
) -> StudentProfile:
    """Apply partial updates to an existing student profile."""
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one field must be provided for update.",
        )

    student = get_student_profile(db, student_id)
    for field_name, value in updates.items():
        setattr(student, field_name, value)

    try:
        db.commit()
        db.refresh(student)
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update student profile.",
        ) from exc
    return student
