"""Pytest configuration and fixtures using an isolated temporary SQLite database."""

from collections.abc import Generator
import os
from pathlib import Path
import shutil
import tempfile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete
from sqlalchemy.orm import Session

# Point DATABASE_URL and UPLOAD_STORAGE_DIR to isolated temp storage before app imports.
_TEMP_DIR = tempfile.TemporaryDirectory(prefix="haviha_pytest_")
_TEST_DB_PATH = Path(_TEMP_DIR.name) / "test_haviha.db"
_TEST_UPLOAD_DIR = Path(_TEMP_DIR.name) / "uploads"
os.environ["DATABASE_URL"] = f"sqlite:///{_TEST_DB_PATH.as_posix()}"
os.environ["UPLOAD_STORAGE_DIR"] = str(_TEST_UPLOAD_DIR)
os.environ["GEMINI_API_KEY"] = ""

from app.core.config import get_settings  # noqa: E402
from app.core.security import (  # noqa: E402
    auth_rate_limiter,
    document_rate_limiter,
    rescue_rate_limiter,
)

get_settings.cache_clear()

from app.core.database import SessionLocal, engine, init_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import (  # noqa: E402
    Application,
    ApplicationEvent,
    Document,
    RefreshSession,
    Scholarship,
    ScholarshipEligibilityCriterion,
    StudentProfile,
    User,
)


def _clear_all_tables() -> None:
    with SessionLocal() as session:
        session.execute(delete(RefreshSession))
        session.execute(delete(ApplicationEvent))
        session.execute(delete(Application))
        session.execute(delete(Document))
        session.execute(delete(ScholarshipEligibilityCriterion))
        session.execute(delete(Scholarship))
        session.execute(delete(StudentProfile))
        session.execute(delete(User))
        session.commit()
    if _TEST_UPLOAD_DIR.exists():
        shutil.rmtree(_TEST_UPLOAD_DIR, ignore_errors=True)
    os.environ["GEMINI_API_KEY"] = ""
    auth_rate_limiter.reset()
    document_rate_limiter.reset()
    rescue_rate_limiter.reset()
    get_settings.cache_clear()


@pytest.fixture(scope="session", autouse=True)
def isolated_test_database() -> Generator[Path, None, None]:
    """Initialize the isolated temporary SQLite schema and verify prod DB isolation."""
    resolved_engine_db = Path(str(engine.url.database)).resolve()
    assert resolved_engine_db == _TEST_DB_PATH.resolve()

    init_db()
    yield _TEST_DB_PATH

    engine.dispose()
    _TEMP_DIR.cleanup()


@pytest.fixture(autouse=True)
def clean_database() -> Generator[None, None, None]:
    """Reset table rows before each test so cases remain independent."""
    _clear_all_tables()
    yield
    _clear_all_tables()


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    """Provide a SQLAlchemy session bound to the temporary test database."""
    with SessionLocal() as session:
        yield session


@pytest.fixture()
def client() -> Generator[TestClient, None, None]:
    """Provide a FastAPI TestClient (httpx-backed) with app lifespan enabled."""
    with TestClient(app) as test_client:
        yield test_client
