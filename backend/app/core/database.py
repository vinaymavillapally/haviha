"""SQLAlchemy 2.0 database engine, session, and initialization helpers."""

from collections.abc import Generator
from pathlib import Path
from typing import Any

from sqlalchemy import create_engine, event, text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    """Base declarative class for all SQLAlchemy 2.0 ORM models."""


settings = get_settings()
database_url = settings.resolved_database_url
is_sqlite = database_url.startswith("sqlite")

connect_args: dict[str, Any] = {"check_same_thread": False} if is_sqlite else {}
engine = create_engine(
    database_url,
    connect_args=connect_args,
    pool_pre_ping=True,
)


@event.listens_for(Engine, "connect")
def _set_sqlite_pragma(dbapi_connection: Any, _connection_record: Any) -> None:
    """Enable SQLite foreign key enforcement per connection."""
    if not is_sqlite:
        return
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
    expire_on_commit=False,
)


def init_db() -> None:
    """Ensure SQLite storage path exists, create registered tables, and verify connectivity."""
    if is_sqlite and not database_url.endswith(":memory:"):
        db_file = Path(database_url.removeprefix("sqlite:///"))
        db_file.parent.mkdir(parents=True, exist_ok=True)

    # Import ORM models package so Base.metadata knows about registered tables.
    import app.models  # noqa: F401
    from app.core.migrations import apply_migrations

    Base.metadata.create_all(bind=engine)
    apply_migrations(engine)
    check_database_connection()


def check_database_connection() -> bool:
    """Run a lightweight connectivity check against the configured database."""
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return True
    except SQLAlchemyError:
        return False


def get_db() -> Generator[Session, None, None]:
    """Yield a scoped SQLAlchemy session for FastAPI route dependencies."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
