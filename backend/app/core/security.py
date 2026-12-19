"""Cryptographic helpers for Argon2id password hashing, JWT cookies, CSRF, and rate limiting."""

from __future__ import annotations

from collections import deque
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import ipaddress
import re
import secrets
from threading import Lock
import time
import uuid

from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import HTTPException, Request, Response, status
import jwt

from app.core.config import Settings, get_settings

ACCESS_COOKIE_NAME = "haviha_access_token"
REFRESH_COOKIE_NAME = "haviha_refresh_token"
CSRF_COOKIE_NAME = "haviha_csrf_token"
CSRF_HEADER_NAME = "X-CSRF-Token"

_PASSWORD_HASHER = PasswordHasher(type=Type.ID)
_DUMMY_ARGON2_HASH = _PASSWORD_HASHER.hash("HAVIHA_dummy_constant_time_secret_!9")

_EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


def normalize_email(raw_email: str) -> str:
    """Normalize email addresses consistently for uniqueness and lookups."""
    return raw_email.strip().lower()


def validate_email_format(email: str) -> str:
    """Validate and return normalized email address."""
    normalized = normalize_email(email)
    if not normalized or len(normalized) > 320 or not _EMAIL_REGEX.fullmatch(normalized):
        raise ValueError("Enter a valid email address.")
    return normalized


def validate_password_strength(password: str) -> str:
    """Enforce baseline password strength requirements."""
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    if len(password) > 128:
        raise ValueError("Password must not exceed 128 characters.")
    if not re.search(r"[A-Z]", password):
        raise ValueError("Password must include at least one uppercase letter.")
    if not re.search(r"[a-z]", password):
        raise ValueError("Password must include at least one lowercase letter.")
    if not re.search(r"\d", password):
        raise ValueError("Password must include at least one digit.")
    if not re.search(r"[^A-Za-z0-9\s]", password):
        raise ValueError("Password must include at least one special character.")
    return password


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _PASSWORD_HASHER.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    """Verify a password against an Argon2id hash with constant-time fallback."""
    if not password_hash:
        try:
            _PASSWORD_HASHER.verify(_DUMMY_ARGON2_HASH, password)
        except Exception:
            pass
        return False
    try:
        return bool(_PASSWORD_HASHER.verify(password_hash, password))
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def hash_token(raw_token: str) -> str:
    """Return a hex SHA-256 digest of a refresh token for database storage."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def generate_csrf_token() -> str:
    """Generate a high-entropy random anti-CSRF token."""
    return secrets.token_urlsafe(32)


def create_access_token(
    *,
    user_id: int,
    student_id: int,
    settings: Settings | None = None,
) -> tuple[str, datetime]:
    """Mint a short-lived signed JWT access token."""
    cfg = settings or get_settings()
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=cfg.access_token_expire_minutes)
    payload = {
        "sub": str(user_id),
        "sid": student_id,
        "type": "access",
        "jti": uuid.uuid4().hex,
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
    }
    encoded = jwt.encode(
        payload,
        cfg.resolved_jwt_secret,
        algorithm=cfg.jwt_algorithm,
    )
    return encoded, expires_at


def create_refresh_token(
    *,
    user_id: int,
    family_id: str,
    settings: Settings | None = None,
) -> tuple[str, str, datetime]:
    """Mint a signed JWT refresh token plus its JTI and expiration timestamp."""
    cfg = settings or get_settings()
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(days=cfg.refresh_token_expire_days)
    jti = uuid.uuid4().hex
    payload = {
        "sub": str(user_id),
        "type": "refresh",
        "jti": jti,
        "fam": family_id,
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
    }
    encoded = jwt.encode(
        payload,
        cfg.resolved_jwt_secret,
        algorithm=cfg.jwt_algorithm,
    )
    return encoded, jti, expires_at


def decode_jwt_token(
    token: str,
    *,
    expected_type: str,
    settings: Settings | None = None,
) -> dict[str, object]:
    """Decode and validate a JWT access or refresh token."""
    cfg = settings or get_settings()
    try:
        payload = jwt.decode(
            token,
            cfg.resolved_jwt_secret,
            algorithms=[cfg.jwt_algorithm],
            options={"require": ["sub", "exp", "iat", "jti", "type"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please sign in or refresh your session.",
        ) from exc
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials.",
        ) from exc

    if payload.get("type") != expected_type:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token type.",
        )
    return payload


def set_auth_cookies(
    response: Response,
    *,
    access_token: str,
    refresh_token: str,
    csrf_token: str,
    settings: Settings | None = None,
) -> None:
    """Attach HttpOnly access/refresh cookies and readable double-submit CSRF cookie."""
    cfg = settings or get_settings()
    secure_flag = cfg.resolved_cookie_secure
    samesite = cfg.cookie_samesite

    response.set_cookie(
        key=ACCESS_COOKIE_NAME,
        value=access_token,
        httponly=True,
        secure=secure_flag,
        samesite=samesite,
        max_age=cfg.access_token_expire_minutes * 60,
        path="/api",
    )
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=secure_flag,
        samesite=samesite,
        max_age=cfg.refresh_token_expire_days * 86400,
        path="/api/auth",
    )
    response.set_cookie(
        key=CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        secure=secure_flag,
        samesite=samesite,
        max_age=cfg.refresh_token_expire_days * 86400,
        path="/",
    )


def clear_auth_cookies(
    response: Response,
    *,
    settings: Settings | None = None,
) -> None:
    """Clear all authentication and CSRF cookies."""
    cfg = settings or get_settings()
    secure_flag = cfg.resolved_cookie_secure
    samesite = cfg.cookie_samesite

    response.delete_cookie(
        key=ACCESS_COOKIE_NAME,
        path="/api",
        secure=secure_flag,
        samesite=samesite,
    )
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path="/api/auth",
        secure=secure_flag,
        samesite=samesite,
    )
    response.delete_cookie(
        key=CSRF_COOKIE_NAME,
        path="/",
        secure=secure_flag,
        samesite=samesite,
    )


def verify_csrf_double_submit(request: Request) -> None:
    """Verify matching CSRF cookie and header on cookie-authenticated mutations."""
    cookie_token = request.cookies.get(CSRF_COOKIE_NAME)
    header_token = request.headers.get(CSRF_HEADER_NAME)
    if (
        not cookie_token
        or not header_token
        or not hmac.compare_digest(cookie_token, header_token)
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF verification failed. Refresh the page and retry.",
        )


def _is_trusted_proxy_peer(peer_host: str, trusted_entries: list[str]) -> bool:
    """Return True when peer_host matches any configured proxy IP or CIDR."""
    if not trusted_entries:
        return True
    try:
        peer_ip = ipaddress.ip_address(peer_host)
    except ValueError:
        return False
    for entry in trusted_entries:
        try:
            if "/" in entry:
                if peer_ip in ipaddress.ip_network(entry, strict=False):
                    return True
            elif peer_ip == ipaddress.ip_address(entry):
                return True
        except ValueError:
            continue
    return False


def resolve_client_ip(request: Request, *, settings: Settings | None = None) -> str:
    """Resolve client IP safely without trusting spoofable X-Forwarded-For values."""
    cfg = settings or get_settings()
    peer_host = request.client.host if request.client and request.client.host else "unknown"
    if not cfg.trust_proxy_headers:
        return peer_host
    if not _is_trusted_proxy_peer(peer_host, cfg.trusted_proxy_ips):
        return peer_host

    raw_values = request.headers.getlist("X-Forwarded-For")
    if not raw_values:
        return peer_host

    hops: list[str] = []
    for header_val in raw_values:
        for segment in header_val.split(","):
            candidate = segment.strip()
            if candidate:
                hops.append(candidate)

    if not hops:
        return peer_host

    # Walk from the right (proxy-appended entries) so client-supplied leftmost IPs
    # cannot spoof the rate-limit key.
    target_index = len(hops) - cfg.trusted_proxy_hops
    if target_index < 0:
        return peer_host
    selected = hops[target_index]
    try:
        return str(ipaddress.ip_address(selected))
    except ValueError:
        return peer_host


class SlidingWindowRateLimiter:
    """Thread-safe sliding-window rate limiter with automatic expired-entry cleanup."""

    def __init__(self) -> None:
        self._lock = Lock()
        self._events: dict[str, tuple[deque[float], int]] = {}
        self._last_cleanup = time.monotonic()

    def _prune_expired_locked(
        self,
        now: float,
        *,
        max_keys: int,
    ) -> int:
        expired_keys = [
            key
            for key, (bucket, window) in self._events.items()
            if not bucket or bucket[-1] < (now - window)
        ]
        for key in expired_keys:
            del self._events[key]
        removed = len(expired_keys)

        if max_keys > 0 and len(self._events) > max_keys:
            # Evict least-recently-active keys first as a hard memory bound.
            overflow = len(self._events) - max_keys
            oldest = sorted(
                self._events.items(),
                key=lambda item: item[1][0][-1] if item[1][0] else 0.0,
            )[:overflow]
            for key, _ in oldest:
                del self._events[key]
                removed += 1

        self._last_cleanup = now
        return removed

    def cleanup_expired(
        self,
        *,
        now: float | None = None,
        max_keys: int = 10_000,
    ) -> int:
        """Manually prune expired rate limiter keys and return removed count."""
        current = time.monotonic() if now is None else now
        with self._lock:
            return self._prune_expired_locked(current, max_keys=max_keys)

    def check(
        self,
        key: str,
        *,
        max_attempts: int,
        window_seconds: int,
        detail: str = "Too many authentication attempts. Please wait a minute and retry.",
        max_keys: int | None = None,
        cleanup_interval_seconds: int | None = None,
    ) -> None:
        if max_attempts <= 0 or window_seconds <= 0:
            return
        cfg = get_settings()
        resolved_max_keys = (
            cfg.rate_limit_max_keys if max_keys is None else max_keys
        )
        resolved_interval = (
            cfg.rate_limit_cleanup_interval_seconds
            if cleanup_interval_seconds is None
            else cleanup_interval_seconds
        )
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            if (
                (now - self._last_cleanup) >= resolved_interval
                or (resolved_max_keys > 0 and len(self._events) >= resolved_max_keys)
            ):
                self._prune_expired_locked(now, max_keys=max(0, resolved_max_keys - 1))

            entry = self._events.get(key)
            if entry is None:
                bucket: deque[float] = deque()
                self._events[key] = (bucket, window_seconds)
            else:
                bucket, _existing_window = entry
                if _existing_window != window_seconds:
                    self._events[key] = (bucket, window_seconds)
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= max_attempts:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=detail,
                    headers={"Retry-After": str(window_seconds)},
                )
            bucket.append(now)

    def reset(self) -> None:
        with self._lock:
            self._events.clear()
            self._last_cleanup = time.monotonic()

    @property
    def tracked_key_count(self) -> int:
        with self._lock:
            return len(self._events)


auth_rate_limiter = SlidingWindowRateLimiter()
document_rate_limiter = SlidingWindowRateLimiter()
rescue_rate_limiter = SlidingWindowRateLimiter()
