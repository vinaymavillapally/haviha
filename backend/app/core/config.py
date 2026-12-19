"""Application settings loaded from environment variables."""

from functools import lru_cache
import logging
from pathlib import Path
import secrets
from typing import Annotated, Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
_config_logger = logging.getLogger(__name__)

_MIN_PRODUCTION_JWT_SECRET_LENGTH = 32
_MIN_PRODUCTION_JWT_SECRET_UNIQUE_CHARS = 10
_WEAK_JWT_SECRET_EXACT = frozenset(
    {
        "secret",
        "password",
        "changeme",
        "development",
        "testing",
        "production",
        "default",
        "haviha",
        "jwt_secret",
        "jwt-secret",
    }
)
_WEAK_JWT_SECRET_SUBSTRINGS = (
    "changeme",
    "change-me",
    "change_me",
    "your-secret",
    "your_secret",
    "default-secret",
    "default_secret",
    "dev-secret",
    "dev_secret",
    "test-secret",
    "test_secret",
    "secret-key",
    "secret_key",
    "replace-me",
    "placeholder",
)


def validate_jwt_secret_strength(secret: str) -> str:
    """Validate that production JWT signing secrets meet minimum strength rules."""
    cleaned = secret.strip()
    if len(cleaned) < _MIN_PRODUCTION_JWT_SECRET_LENGTH:
        raise RuntimeError(
            f"JWT_SECRET_KEY must be at least {_MIN_PRODUCTION_JWT_SECRET_LENGTH} characters in production."
        )
    lowered = cleaned.lower()
    if lowered in _WEAK_JWT_SECRET_EXACT or any(
        marker in lowered for marker in _WEAK_JWT_SECRET_SUBSTRINGS
    ):
        raise RuntimeError(
            "JWT_SECRET_KEY uses a weak or placeholder value and cannot be used in production."
        )
    if len(set(cleaned)) < _MIN_PRODUCTION_JWT_SECRET_UNIQUE_CHARS:
        raise RuntimeError(
            "JWT_SECRET_KEY has insufficient character diversity for production use."
        )
    return cleaned


class Settings(BaseSettings):
    """Runtime settings for the HAVIHA FastAPI service."""

    app_name: str = "HAVIHA Backend"
    service_name: str = "haviha-backend"
    environment: str = "development"
    api_prefix: str = "/api"
    database_url: str = "sqlite:///./haviha.db"
    cors_origins: Annotated[list[str], NoDecode] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_timeout_seconds: float = 30.0
    upload_storage_dir: str = "storage/documents"
    max_upload_size_bytes: int = 5 * 1024 * 1024

    # Phase 12 Authentication & Session Security Settings
    jwt_secret_key: str | None = None
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7
    cookie_secure: bool | None = None
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    enable_demo_account: bool | None = None
    auth_rate_limit_max_attempts: int = 15
    auth_rate_limit_window_seconds: int = 60
    document_rate_limit_max_attempts: int = 15
    document_rate_limit_window_seconds: int = 60
    rescue_rate_limit_max_attempts: int = 20
    rescue_rate_limit_window_seconds: int = 60
    rate_limit_max_keys: int = 10_000
    rate_limit_cleanup_interval_seconds: int = 60
    trust_proxy_headers: bool = False
    trusted_proxy_hops: int = 1
    trusted_proxy_ips: Annotated[list[str], NoDecode] = []

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @field_validator("cors_origins", "trusted_proxy_ips", mode="before")
    @classmethod
    def parse_csv_list(cls, value: str | list[str]) -> list[str]:
        """Parse comma-separated or list configuration values."""
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        return value

    @field_validator("trusted_proxy_hops")
    @classmethod
    def validate_trusted_proxy_hops(cls, value: int) -> int:
        if value < 1:
            raise ValueError("TRUSTED_PROXY_HOPS must be at least 1.")
        return value

    @field_validator("gemini_api_key", "jwt_secret_key", mode="before")
    @classmethod
    def normalize_empty_secrets(cls, value: str | None) -> str | None:
        """Normalize empty whitespace-only secrets to None."""
        if isinstance(value, str) and not value.strip():
            return None
        return value.strip() if isinstance(value, str) else value

    @property
    def is_production(self) -> bool:
        return self.environment.strip().lower() == "production"

    @property
    def resolved_cookie_secure(self) -> bool:
        if self.cookie_secure is not None:
            return self.cookie_secure
        return self.is_production

    @property
    def resolved_enable_demo_account(self) -> bool:
        """Disable demo login by default in production; keep enabled in dev/test."""
        if self.enable_demo_account is not None:
            return self.enable_demo_account
        return not self.is_production

    @property
    def resolved_jwt_secret(self) -> str:
        """Return configured JWT secret or manage a non-production ephemeral key."""
        if self.jwt_secret_key:
            if self.is_production:
                return validate_jwt_secret_strength(self.jwt_secret_key)
            return self.jwt_secret_key
        if self.is_production:
            raise RuntimeError("JWT_SECRET_KEY must be set in production environments.")

        key_path = self.resolved_upload_dir.parent / ".dev_jwt_secret"
        try:
            if key_path.is_file():
                existing = key_path.read_text(encoding="utf-8").strip()
                if len(existing) >= 32:
                    return existing
            key_path.parent.mkdir(parents=True, exist_ok=True)
            generated = secrets.token_urlsafe(48)
            key_path.write_text(generated, encoding="utf-8")
            return generated
        except OSError:
            _config_logger.warning("Falling back to in-memory development JWT signing key.")
            return secrets.token_urlsafe(48)

    @property
    def resolved_database_url(self) -> str:
        """Resolve relative SQLite paths reliably against the backend directory."""
        sqlite_prefix = "sqlite:///"
        if not self.database_url.startswith(sqlite_prefix):
            return self.database_url

        raw_path = self.database_url[len(sqlite_prefix) :]
        if raw_path in {"", ":memory:"}:
            return self.database_url

        path_obj = Path(raw_path)
        if not path_obj.is_absolute():
            path_obj = (BACKEND_DIR / path_obj).resolve()
        return f"{sqlite_prefix}{path_obj.as_posix()}"

    @property
    def resolved_upload_dir(self) -> Path:
        """Resolve the private upload directory safely against backend root."""
        path_obj = Path(self.upload_storage_dir)
        if not path_obj.is_absolute():
            path_obj = (BACKEND_DIR / path_obj).resolve()
        return path_obj


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
