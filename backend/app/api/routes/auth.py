"""Authentication, registration, refresh rotation, and demo-session API routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import (
    get_current_student,
    get_current_user,
    require_csrf_for_cookie_mutation,
)
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import (
    CSRF_COOKIE_NAME,
    REFRESH_COOKIE_NAME,
    auth_rate_limiter,
    generate_csrf_token,
)
from app.models.auth import User
from app.models.student import StudentProfile
from app.schemas.auth import (
    AuthLoginRequest,
    AuthRegisterRequest,
    AuthSessionResponse,
    LogoutResponse,
    UserRead,
)
from app.schemas.student import StudentProfileRead
from app.services.auth_service import (
    authenticate_user,
    login_demo_account,
    logout_session,
    register_user,
    rotate_refresh_session,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _client_key(request: Request, action: str) -> str:
    forwarded = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
    host = forwarded or (request.client.host if request.client else "unknown")
    return f"{action}:{host}"


def _build_session_response(
    *, user: User, student: StudentProfile, csrf_token: str
) -> AuthSessionResponse:
    return AuthSessionResponse(
        authenticated=True,
        user=UserRead.model_validate(user),
        student=StudentProfileRead.model_validate(student),
        csrf_token=csrf_token,
    )


@router.post(
    "/register",
    response_model=AuthSessionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new student account and initialize an empty linked student profile",
)
def register_endpoint(
    payload: AuthRegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthSessionResponse:
    """Create a user account with Argon2id hashing and establish an authenticated session."""
    settings = get_settings()
    auth_rate_limiter.check(
        _client_key(request, "register"),
        max_attempts=settings.auth_rate_limit_max_attempts,
        window_seconds=settings.auth_rate_limit_window_seconds,
    )
    user, student, csrf_token = register_user(
        db,
        full_name=payload.full_name,
        email=payload.email,
        password=payload.password,
        response=response,
    )
    return _build_session_response(user=user, student=student, csrf_token=csrf_token)


@router.post(
    "/login",
    response_model=AuthSessionResponse,
    summary="Sign in with email and password and issue HttpOnly session cookies",
)
def login_endpoint(
    payload: AuthLoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthSessionResponse:
    """Authenticate an existing student account and start a rotated refresh session."""
    settings = get_settings()
    auth_rate_limiter.check(
        _client_key(request, "login"),
        max_attempts=settings.auth_rate_limit_max_attempts,
        window_seconds=settings.auth_rate_limit_window_seconds,
    )
    user, student, csrf_token = authenticate_user(
        db,
        email=payload.email,
        password=payload.password,
        response=response,
    )
    return _build_session_response(user=user, student=student, csrf_token=csrf_token)


@router.post(
    "/demo-login",
    response_model=AuthSessionResponse,
    summary="Start an isolated session for the synthetic Ananya Kotha demonstration account",
)
def demo_login_endpoint(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthSessionResponse:
    """Sign into the explicitly separated synthetic demo account when enabled."""
    settings = get_settings()
    auth_rate_limiter.check(
        _client_key(request, "demo"),
        max_attempts=settings.auth_rate_limit_max_attempts,
        window_seconds=settings.auth_rate_limit_window_seconds,
    )
    user, student, csrf_token = login_demo_account(db, response=response)
    return _build_session_response(user=user, student=student, csrf_token=csrf_token)


@router.post(
    "/refresh",
    response_model=AuthSessionResponse,
    summary="Rotate refresh token and issue a fresh short-lived access token",
)
def refresh_endpoint(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    _: None = Depends(require_csrf_for_cookie_mutation),
) -> AuthSessionResponse:
    """Rotate the refresh token inside HttpOnly cookies and detect token reuse."""
    raw_refresh = request.cookies.get(REFRESH_COOKIE_NAME)
    user, student, csrf_token = rotate_refresh_session(
        db,
        raw_refresh_token=raw_refresh,
        response=response,
    )
    return _build_session_response(user=user, student=student, csrf_token=csrf_token)


@router.post(
    "/logout",
    response_model=LogoutResponse,
    summary="Revoke the active refresh session and clear authentication cookies",
)
def logout_endpoint(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    _: None = Depends(require_csrf_for_cookie_mutation),
) -> LogoutResponse:
    """Invalidate the current session family and remove session cookies."""
    raw_refresh = request.cookies.get(REFRESH_COOKIE_NAME)
    logout_session(db, raw_refresh_token=raw_refresh, response=response)
    return LogoutResponse(authenticated=False, message="Signed out successfully.")


@router.get(
    "/me",
    response_model=AuthSessionResponse,
    summary="Return the authenticated user and linked student profile",
)
def me_endpoint(
    request: Request,
    response: Response,
    current_user: User = Depends(get_current_user),
    current_student: StudentProfile = Depends(get_current_student),
) -> AuthSessionResponse:
    """Return active authenticated user and student identity derived from HttpOnly JWT."""
    settings = get_settings()
    csrf_token = request.cookies.get(CSRF_COOKIE_NAME) or generate_csrf_token()
    if CSRF_COOKIE_NAME not in request.cookies:
        response.set_cookie(
            key=CSRF_COOKIE_NAME,
            value=csrf_token,
            httponly=False,
            secure=settings.resolved_cookie_secure,
            samesite=settings.cookie_samesite,
            max_age=settings.refresh_token_expire_days * 86400,
            path="/",
        )
    return _build_session_response(
        user=current_user,
        student=current_student,
        csrf_token=csrf_token,
    )
