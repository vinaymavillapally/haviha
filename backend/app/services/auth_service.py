"""Authentication, session management, refresh rotation, and demo isolation service."""

from __future__ import annotations

from datetime import datetime, timezone
import logging
import secrets
import uuid

from fastapi import HTTPException, Response, status
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    clear_auth_cookies,
    create_access_token,
    create_refresh_token,
    decode_jwt_token,
    generate_csrf_token,
    hash_password,
    hash_token,
    normalize_email,
    set_auth_cookies,
    verify_password,
)
from app.models.application import Application
from app.models.auth import RefreshSession, User
from app.models.document import Document
from app.models.student import StudentProfile

logger = logging.getLogger(__name__)

DEMO_USER_EMAIL = "ananya.demo@haviha.local"
DEMO_STUDENT_FULL_NAME = "Ananya Kotha"


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _issue_session_tokens(
    db: Session,
    *,
    response: Response,
    user: User,
    student: StudentProfile,
    family_id: str | None = None,
) -> tuple[str, RefreshSession]:
    """Create access/refresh JWTs, persist hashed refresh session, and attach cookies."""
    settings = get_settings()
    resolved_family = family_id or uuid.uuid4().hex
    access_token, _ = create_access_token(
        user_id=user.id,
        student_id=student.id,
        settings=settings,
    )
    refresh_token, refresh_jti, refresh_exp = create_refresh_token(
        user_id=user.id,
        family_id=resolved_family,
        settings=settings,
    )
    csrf_token = generate_csrf_token()

    session_row = RefreshSession(
        user_id=user.id,
        token_jti=refresh_jti,
        token_hash=hash_token(refresh_token),
        family_id=resolved_family,
        expires_at=refresh_exp,
    )
    db.add(session_row)
    db.commit()
    db.refresh(session_row)

    set_auth_cookies(
        response,
        access_token=access_token,
        refresh_token=refresh_token,
        csrf_token=csrf_token,
        settings=settings,
    )
    return csrf_token, session_row


def ensure_user_student_profile(db: Session, user: User) -> StudentProfile:
    """Return the user's linked StudentProfile or initialize an empty linked one."""
    existing = db.scalars(
        select(StudentProfile).where(StudentProfile.user_id == user.id)
    ).first()
    if existing is not None:
        return existing

    profile = StudentProfile(
        user_id=user.id,
        full_name=user.full_name,
        state=None,
        district=None,
        category=None,
        annual_family_income=None,
        course=None,
        current_year=None,
        institution_name=None,
    )
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile


def register_user(
    db: Session,
    *,
    full_name: str,
    email: str,
    password: str,
    response: Response,
) -> tuple[User, StudentProfile, str]:
    """Create a user with Argon2id hash, empty linked StudentProfile, and auth cookies."""
    clean_email = normalize_email(email)
    existing_user = db.scalars(
        select(User).where(User.email == clean_email)
    ).first()
    if existing_user is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    user = User(
        full_name=full_name.strip(),
        email=clean_email,
        password_hash=hash_password(password),
        is_active=True,
        is_demo=False,
    )
    student = StudentProfile(
        user=user,
        full_name=full_name.strip(),
        state=None,
        district=None,
        category=None,
        annual_family_income=None,
        course=None,
        current_year=None,
        institution_name=None,
    )
    try:
        db.add(user)
        db.add(student)
        db.flush()
        csrf_token, _ = _issue_session_tokens(
            db, response=response, user=user, student=student
        )
        db.refresh(user)
        db.refresh(student)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        ) from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to register user account.",
        ) from exc

    logger.info("Registered new student user_id=%s", user.id)
    return user, student, csrf_token


def authenticate_user(
    db: Session,
    *,
    email: str,
    password: str,
    response: Response,
) -> tuple[User, StudentProfile, str]:
    """Verify credentials with Argon2id and establish a new rotated refresh session."""
    clean_email = normalize_email(email)
    user = db.scalars(select(User).where(User.email == clean_email)).first()

    password_valid = verify_password(password, user.password_hash if user else None)
    if user is None or not password_valid or user.is_demo:
        # Demo account uses explicit demo entry rather than password guessing
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This user account is inactive.",
        )

    student = ensure_user_student_profile(db, user)
    csrf_token, _ = _issue_session_tokens(
        db, response=response, user=user, student=student
    )
    logger.info("Authenticated student user_id=%s", user.id)
    return user, student, csrf_token


def _find_or_create_demo_profile(db: Session, demo_user: User) -> StudentProfile:
    """Associate separated demo user with existing Ananya Kotha demo data cleanly."""
    linked = db.scalars(
        select(StudentProfile).where(StudentProfile.user_id == demo_user.id)
    ).first()
    if linked is not None:
        return linked

    # Preserve pre-Phase-12 unowned Ananya Kotha student profile (prefer the one with docs/apps)
    candidates = list(
        db.scalars(
            select(StudentProfile)
            .where(
                StudentProfile.user_id.is_(None),
                func.lower(StudentProfile.full_name) == DEMO_STUDENT_FULL_NAME.lower(),
            )
            .order_by(StudentProfile.id.asc())
        ).all()
    )
    chosen: StudentProfile | None = None
    best_score = -1
    for candidate in candidates:
        doc_count = (
            db.scalar(
                select(func.count(Document.id)).where(
                    Document.student_id == candidate.id
                )
            )
            or 0
        )
        app_count = (
            db.scalar(
                select(func.count(Application.id)).where(
                    Application.student_id == candidate.id
                )
            )
            or 0
        )
        score = int(doc_count) + int(app_count) * 2
        if score > best_score:
            best_score = score
            chosen = candidate

    if chosen is not None:
        chosen.user_id = demo_user.id
        db.commit()
        db.refresh(chosen)
        return chosen

    demo_profile = StudentProfile(
        user_id=demo_user.id,
        full_name=DEMO_STUDENT_FULL_NAME,
        state="Telangana",
        district="Hyderabad",
        category="BC-B",
        annual_family_income=120000,
        course="B.Tech / Engineering",
        current_year=2,
        institution_name="JNTU Hyderabad (Synthetic Demo)",
    )
    db.add(demo_profile)
    db.commit()
    db.refresh(demo_profile)
    return demo_profile


def ensure_demo_account_seeded(db: Session) -> tuple[User, StudentProfile]:
    """Ensure the isolated synthetic demo user exists and owns the demo profile."""
    demo_user = db.scalars(
        select(User).where(
            (User.is_demo.is_(True)) | (User.email == DEMO_USER_EMAIL)
        )
    ).first()
    if demo_user is None:
        demo_user = User(
            full_name=DEMO_STUDENT_FULL_NAME,
            email=DEMO_USER_EMAIL,
            password_hash=hash_password(secrets.token_urlsafe(32)),
            is_active=True,
            is_demo=True,
        )
        db.add(demo_user)
        db.commit()
        db.refresh(demo_user)
    elif not demo_user.is_demo:
        demo_user.is_demo = True
        db.commit()
        db.refresh(demo_user)

    demo_student = _find_or_create_demo_profile(db, demo_user)
    return demo_user, demo_student


def login_demo_account(
    db: Session,
    *,
    response: Response,
) -> tuple[User, StudentProfile, str]:
    """Authenticate cleanly into the explicitly separated synthetic demo account."""
    settings = get_settings()
    if not settings.resolved_enable_demo_account:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo account access is disabled in this environment.",
        )

    demo_user, demo_student = ensure_demo_account_seeded(db)
    csrf_token, _ = _issue_session_tokens(
        db, response=response, user=demo_user, student=demo_student
    )
    logger.info("Started isolated demo session user_id=%s", demo_user.id)
    return demo_user, demo_student, csrf_token


def rotate_refresh_session(
    db: Session,
    *,
    raw_refresh_token: str | None,
    response: Response,
) -> tuple[User, StudentProfile, str]:
    """Validate and rotate an active refresh token; revoke family on replay."""
    settings = get_settings()
    if not raw_refresh_token:
        clear_auth_cookies(response, settings=settings)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token missing. Please sign in again.",
        )

    try:
        payload = decode_jwt_token(
            raw_refresh_token,
            expected_type="refresh",
            settings=settings,
        )
    except HTTPException:
        clear_auth_cookies(response, settings=settings)
        raise

    token_jti = str(payload.get("jti") or "")
    user_id = int(str(payload["sub"]))
    family_id = str(payload.get("fam") or "")
    provided_hash = hash_token(raw_refresh_token)

    session_row = db.scalars(
        select(RefreshSession).where(RefreshSession.token_jti == token_jti)
    ).first()
    if session_row is None or session_row.token_hash != provided_hash:
        clear_auth_cookies(response, settings=settings)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or unrecognized refresh session.",
        )

    now = datetime.now(timezone.utc)
    if session_row.revoked_at is not None:
        # Refresh token replay detected -> revoke entire token family
        db.execute(
            update(RefreshSession)
            .where(
                RefreshSession.family_id == session_row.family_id,
                RefreshSession.revoked_at.is_(None),
            )
            .values(revoked_at=now)
        )
        db.commit()
        clear_auth_cookies(response, settings=settings)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh session was already rotated or revoked. Please sign in again.",
        )

    if _ensure_utc(session_row.expires_at) <= now:
        session_row.revoked_at = now
        db.commit()
        clear_auth_cookies(response, settings=settings)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh session expired. Please sign in again.",
        )

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        clear_auth_cookies(response, settings=settings)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account is unavailable or inactive.",
        )

    student = ensure_user_student_profile(db, user)
    new_refresh_token, new_jti, new_exp = create_refresh_token(
        user_id=user.id,
        family_id=family_id or session_row.family_id,
        settings=settings,
    )
    new_access_token, _ = create_access_token(
        user_id=user.id,
        student_id=student.id,
        settings=settings,
    )
    new_csrf_token = generate_csrf_token()

    try:
        session_row.revoked_at = now
        session_row.replaced_by_jti = new_jti
        new_row = RefreshSession(
            user_id=user.id,
            token_jti=new_jti,
            token_hash=hash_token(new_refresh_token),
            family_id=family_id or session_row.family_id,
            expires_at=new_exp,
        )
        db.add(new_row)
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        clear_auth_cookies(response, settings=settings)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to rotate session.",
        ) from exc

    set_auth_cookies(
        response,
        access_token=new_access_token,
        refresh_token=new_refresh_token,
        csrf_token=new_csrf_token,
        settings=settings,
    )
    return user, student, new_csrf_token


def logout_session(
    db: Session,
    *,
    raw_refresh_token: str | None,
    response: Response,
) -> None:
    """Revoke active refresh session family if present and clear auth cookies."""
    settings = get_settings()
    if raw_refresh_token:
        token_hash = hash_token(raw_refresh_token)
        session_row = db.scalars(
            select(RefreshSession).where(RefreshSession.token_hash == token_hash)
        ).first()
        if session_row is not None and session_row.revoked_at is None:
            now = datetime.now(timezone.utc)
            db.execute(
                update(RefreshSession)
                .where(
                    RefreshSession.family_id == session_row.family_id,
                    RefreshSession.revoked_at.is_(None),
                )
                .values(revoked_at=now)
            )
            db.commit()
    clear_auth_cookies(response, settings=settings)
