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

# Columns added to the documents table in Phase 6.
_DOCUMENT_PHASE6_COLUMNS: tuple[tuple[str, str], ...] = (
    ("storage_ref", "VARCHAR(255)"),
    ("mime_type", "VARCHAR(100)"),
    ("file_size_bytes", "INTEGER"),
    ("extracted_data", "JSON"),
    ("validation_findings", "JSON"),
    ("verified_at", "DATETIME"),
    ("analysis_error", "TEXT"),
)

_DOCUMENT_PHASE6_INDEXES: tuple[str, ...] = (
    "CREATE UNIQUE INDEX IF NOT EXISTS uq_documents_storage_ref ON documents (storage_ref) WHERE storage_ref IS NOT NULL",
)


def _migrate_table(
    engine: Engine,
    table_name: str,
    columns: tuple[tuple[str, str], ...],
    indexes: tuple[str, ...],
) -> None:
    inspector = inspect(engine)
    if table_name not in inspector.get_table_names():
        return

    existing_columns = {col["name"] for col in inspector.get_columns(table_name)}
    with engine.begin() as connection:
        for column_name, column_ddl in columns:
            if column_name not in existing_columns:
                connection.execute(
                    text(f"ALTER TABLE {table_name} ADD COLUMN {column_name} {column_ddl}")
                )
        for index_sql in indexes:
            connection.execute(text(index_sql))


def apply_migrations(engine: Engine) -> None:
    """Safely add missing columns and indexes without dropping existing data."""
    _migrate_table(
        engine,
        "scholarships",
        _SCHOLARSHIP_PHASE4_COLUMNS,
        _SCHOLARSHIP_PHASE4_INDEXES,
    )
    _migrate_table(
        engine,
        "documents",
        _DOCUMENT_PHASE6_COLUMNS,
        _DOCUMENT_PHASE6_INDEXES,
    )
