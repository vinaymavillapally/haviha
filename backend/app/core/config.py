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


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
