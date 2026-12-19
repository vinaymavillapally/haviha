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


_USER_PHASE12_COLUMNS: tuple[tuple[str, str], ...] = (
    ("is_active", "BOOLEAN NOT NULL DEFAULT 1"),
    ("is_demo", "BOOLEAN NOT NULL DEFAULT 0"),
)

_USER_PHASE12_INDEXES: tuple[str, ...] = (
    "CREATE UNIQUE INDEX IF NOT EXISTS ix_users_email ON users (email)",
)


def _migrate_student_profiles_for_auth(engine: Engine) -> None:
    """Safely add user_id and nullable optional fields to existing student_profiles tables."""
    inspector = inspect(engine)
    if "student_profiles" not in inspector.get_table_names():
        return

    cols = {col["name"]: col for col in inspector.get_columns("student_profiles")}
    needs_rebuild = "user_id" not in cols or any(
        not bool(cols[name]["nullable"])
        for name in (
            "state",
            "district",
            "category",
            "annual_family_income",
            "course",
            "current_year",
            "institution_name",
        )
        if name in cols
    )
    if not needs_rebuild:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS uq_student_profiles_user_id "
                    "ON student_profiles (user_id) WHERE user_id IS NOT NULL"
                )
            )
        return

    has_user_id = "user_id" in cols
    user_id_select = "user_id" if has_user_id else "NULL"

    with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as connection:
        is_sqlite = connection.dialect.name == "sqlite"
        if is_sqlite:
            connection.execute(text("PRAGMA foreign_keys=OFF"))
        try:
            connection.execute(text("BEGIN"))
            try:
                connection.execute(text("DROP TABLE IF EXISTS student_profiles_v12"))
                connection.execute(
                    text(
                        """
                        CREATE TABLE student_profiles_v12 (
                            id INTEGER PRIMARY KEY AUTOINCREMENT,
                            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                            full_name VARCHAR(160) NOT NULL,
                            state VARCHAR(80),
                            district VARCHAR(80),
                            category VARCHAR(64),
                            annual_family_income INTEGER,
                            course VARCHAR(120),
                            current_year INTEGER,
                            institution_name VARCHAR(200),
                            created_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
                            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
                            CONSTRAINT ck_student_profiles_income_non_negative
                                CHECK (annual_family_income IS NULL OR annual_family_income >= 0),
                            CONSTRAINT ck_student_profiles_year_range
                                CHECK (current_year IS NULL OR (current_year >= 1 AND current_year <= 10))
                        )
                        """
                    )
                )
                connection.execute(
                    text(
                        f"""
                        INSERT INTO student_profiles_v12 (
                            id, user_id, full_name, state, district, category,
                            annual_family_income, course, current_year, institution_name,
                            created_at, updated_at
                        )
                        SELECT
                            id, {user_id_select}, full_name, state, district, category,
                            annual_family_income, course, current_year, institution_name,
                            created_at, updated_at
                        FROM student_profiles
                        """
                    )
                )
                connection.execute(text("DROP TABLE student_profiles"))
                connection.execute(
                    text("ALTER TABLE student_profiles_v12 RENAME TO student_profiles")
                )
                connection.execute(
                    text(
                        "CREATE UNIQUE INDEX IF NOT EXISTS uq_student_profiles_user_id "
                        "ON student_profiles (user_id) WHERE user_id IS NOT NULL"
                    )
                )
                connection.execute(
                    text("CREATE INDEX IF NOT EXISTS ix_student_profiles_state ON student_profiles (state)")
                )
                connection.execute(
                    text("CREATE INDEX IF NOT EXISTS ix_student_profiles_district ON student_profiles (district)")
                )
                connection.execute(
                    text("CREATE INDEX IF NOT EXISTS ix_student_profiles_category ON student_profiles (category)")
                )
                connection.execute(
                    text("CREATE INDEX IF NOT EXISTS ix_student_profiles_course ON student_profiles (course)")
                )
                connection.execute(text("COMMIT"))
            except Exception:
                connection.execute(text("ROLLBACK"))
                raise
        finally:
            if is_sqlite:
                connection.execute(text("PRAGMA foreign_keys=ON"))
                fk_violations = connection.execute(text("PRAGMA foreign_key_check")).fetchall()
                if fk_violations:
                    raise RuntimeError(
                        f"Foreign key check failed after migrating student_profiles: {fk_violations}"
                    )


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
    _migrate_table(
        engine,
        "users",
        _USER_PHASE12_COLUMNS,
        _USER_PHASE12_INDEXES,
    )
    _migrate_student_profiles_for_auth(engine)
