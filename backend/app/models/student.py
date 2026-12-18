"""SQLAlchemy 2.0 model for student academic and socioeconomic profiles."""

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, DateTime, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.application import Application
    from app.models.document import Document


class StudentProfile(Base):
    """Student demographic, academic, and household context."""

    __tablename__ = "student_profiles"
    __table_args__ = (
        CheckConstraint(
            "annual_family_income >= 0",
            name="ck_student_profiles_income_non_negative",
        ),
        CheckConstraint(
            "current_year >= 1 AND current_year <= 10",
            name="ck_student_profiles_year_range",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    state: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    district: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    annual_family_income: Mapped[int] = mapped_column(Integer, nullable=False)
    course: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    current_year: Mapped[int] = mapped_column(Integer, nullable=False)
    institution_name: Mapped[str] = mapped_column(String(200), nullable=False)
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

    documents: Mapped[list["Document"]] = relationship(
        back_populates="student",
        passive_deletes=True,
    )
    applications: Mapped[list["Application"]] = relationship(
        back_populates="student",
        passive_deletes=True,
    )
