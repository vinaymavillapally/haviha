"""Application settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import Annotated

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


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
    gemini_model: str = "gemini-2.5-flash"
    gemini_timeout_seconds: float = 30.0
    upload_storage_dir: str = "storage/documents"
    max_upload_size_bytes: int = 5 * 1024 * 1024

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        """Parse comma-separated or list CORS origin values."""
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        return value

    @field_validator("gemini_api_key", mode="before")
    @classmethod
    def normalize_empty_api_key(cls, value: str | None) -> str | None:
        """Normalize empty whitespace-only API keys to None."""
        if isinstance(value, str) and not value.strip():
            return None
        return value.strip() if isinstance(value, str) else value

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
