"""Safe, repeatable SQLite schema migrations preserving existing records."""

from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine

# Columns added to the scholarships table in Phase 4.
_SCHOLARSHIP_PHASE4_COLUMNS: tuple[tuple[str, str], ...] = (
    ("academic_year", "VARCHAR(32)"),
    ("application_open_date", "DATE"),
    (
        "application_status",
        "VARCHAR(32) NOT NULL DEFAULT 'requires_confirmation'",
    ),
    ("source_url", "VARCHAR(500)"),
    ("source_title", "VARCHAR(255)"),
    ("verified_at", "DATE"),
    (
        "verification_status",
        "VARCHAR(32) NOT NULL DEFAULT 'unverified'",
    ),
    ("eligibility_notes", "TEXT"),
    ("exclusion_notes", "TEXT"),
    ("eligible_regions", "VARCHAR(160)"),
)

_SCHOLARSHIP_PHASE4_INDEXES: tuple[str, ...] = (
    "CREATE INDEX IF NOT EXISTS ix_scholarships_academic_year ON scholarships (academic_year)",
    "CREATE INDEX IF NOT EXISTS ix_scholarships_application_status ON scholarships (application_status)",
    "CREATE INDEX IF NOT EXISTS ix_scholarships_verification_status ON scholarships (verification_status)",
    "CREATE INDEX IF NOT EXISTS ix_scholarships_year_status ON scholarships (academic_year, application_status)",
)


def apply_migrations(engine: Engine) -> None:
    """Safely add missing columns and indexes without dropping existing data."""
    inspector = inspect(engine)
    if "scholarships" not in inspector.get_table_names():
        return

    existing_columns = {col["name"] for col in inspector.get_columns("scholarships")}

    with engine.begin() as connection:
        for column_name, column_ddl in _SCHOLARSHIP_PHASE4_COLUMNS:
            if column_name not in existing_columns:
                connection.execute(
                    text(
                        f"ALTER TABLE scholarships ADD COLUMN {column_name} {column_ddl}"
                    )
                )

        for index_sql in _SCHOLARSHIP_PHASE4_INDEXES:
            connection.execute(text(index_sql))
