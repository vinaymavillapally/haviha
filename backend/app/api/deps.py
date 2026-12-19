"""FastAPI authentication, ownership verification, and CSRF dependencies."""

from __future__ import annotations

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import (
    ACCESS_COOKIE_NAME,
    decode_jwt_token,
    verify_csrf_double_submit,
)
from app.models.auth import User
from app.models.student import StudentProfile
from app.services.auth_service import ensure_user_student_profile


def require_csrf_for_cookie_mutation(request: Request) -> None:
    """Enforce CSRF double-submit verification on cookie-authenticated mutations."""
    if request.method.upper() in {"GET", "HEAD", "OPTIONS"}:
        return
    if ACCESS_COOKIE_NAME in request.cookies or "haviha_refresh_token" in request.cookies:
        verify_csrf_double_submit(request)


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:
    """Resolve the active authenticated User from the HttpOnly access cookie."""
    token = request.cookies.get(ACCESS_COOKIE_NAME)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in.",
        )

    payload = decode_jwt_token(
        token,
        expected_type="access",
        settings=get_settings(),
    )
    try:
        user_id = int(str(payload["sub"]))
    except (KeyError, ValueError, TypeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication subject.",
        ) from exc

    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user account not found.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is disabled.",
        )
    return user


def get_current_student(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudentProfile:
    """Return the authenticated user's single linked StudentProfile."""
    student = db.scalars(
        select(StudentProfile).where(StudentProfile.user_id == current_user.id)
    ).first()
    if student is None:
        student = ensure_user_student_profile(db, current_user)
    return student


def assert_student_ownership(
    requested_student_id: int | None,
    current_student: StudentProfile,
) -> int:
    """Verify optional client student_id matches current_student.id or raise 403."""
    if requested_student_id is not None and requested_student_id != current_student.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access another student's records.",
        )
    return current_student.id
