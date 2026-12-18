"""SQLAlchemy 2.0 models for scholarship schemes and category/region criteria."""

from datetime import date, datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.application import Application


class Scholarship(Base):
    """Scholarship scheme catalog record with provenance and verification metadata."""

    __tablename__ = "scholarships"
    __table_args__ = (
        CheckConstraint(
            "income_limit IS NULL OR income_limit >= 0",
            name="ck_scholarships_income_limit_non_negative",
        ),
        Index(
            "ix_scholarships_active_state_category",
            "is_active",
            "state",
            "category",
        ),
        Index(
            "ix_scholarships_year_status",
            "academic_year",
            "application_status",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    provider: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    state: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    course: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    income_limit: Mapped[int | None] = mapped_column(Integer, nullable=True)
    academic_year: Mapped[str | None] = mapped_column(
        String(32), nullable=True, index=True
    )
    application_open_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    application_deadline: Mapped[date | None] = mapped_column(
        Date, nullable=True, index=True
    )
    application_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="requires_confirmation",
        server_default=text("'requires_confirmation'"),
        index=True,
    )
    official_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    source_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    source_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    verified_at: Mapped[date | None] = mapped_column(Date, nullable=True)
    verification_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="unverified",
        server_default=text("'unverified'"),
        index=True,
    )
    eligibility_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    exclusion_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    eligible_regions: Mapped[str | None] = mapped_column(String(160), nullable=True)
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default=text("1"),
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    applications: Mapped[list["Application"]] = relationship(
        back_populates="scholarship",
        passive_deletes=True,
    )
    criteria: Mapped[list["ScholarshipEligibilityCriterion"]] = relationship(
        back_populates="scholarship",
        order_by="ScholarshipEligibilityCriterion.id.asc()",
        passive_deletes=True,
    )


class ScholarshipEligibilityCriterion(Base):
    """Category-specific and rural/urban eligibility variant for a scholarship."""

    __tablename__ = "scholarship_eligibility_criteria"
    __table_args__ = (
        UniqueConstraint(
            "scholarship_id",
            "category",
            "region_type",
            "education_level",
            name="uq_scholarship_criteria_variant",
        ),
        CheckConstraint(
            "income_limit IS NULL OR income_limit >= 0",
            name="ck_scholarship_criteria_income_limit_non_negative",
        ),
        Index(
            "ix_scholarship_criteria_category_region",
            "category",
            "region_type",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    scholarship_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("scholarships.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    region_type: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="All",
        server_default=text("'All'"),
    )
    education_level: Mapped[str] = mapped_column(String(80), nullable=False)
    course_scope: Mapped[str] = mapped_column(String(200), nullable=False)
    income_limit: Mapped[int | None] = mapped_column(Integer, nullable=True)
    income_limit_operator: Mapped[str] = mapped_column(
        String(8),
        nullable=False,
        default="<=",
        server_default=text("'<='"),
    )
    is_verified: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default=text("1"),
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    scholarship: Mapped["Scholarship"] = relationship(back_populates="criteria")
