"""SQLAlchemy 2.0 model for student academic and socioeconomic profiles."""

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.application import Application
    from app.models.auth import User
    from app.models.document import Document


class StudentProfile(Base):
    """Student demographic, academic, and household context."""

    __tablename__ = "student_profiles"
    __table_args__ = (
        CheckConstraint(
            "annual_family_income IS NULL OR annual_family_income >= 0",
            name="ck_student_profiles_income_non_negative",
        ),
        CheckConstraint(
            "current_year IS NULL OR (current_year >= 1 AND current_year <= 10)",
            name="ck_student_profiles_year_range",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        unique=True,
        index=True,
    )
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    state: Mapped[str | None] = mapped_column(String(80), nullable=True, index=True)
    district: Mapped[str | None] = mapped_column(String(80), nullable=True, index=True)
    category: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    annual_family_income: Mapped[int | None] = mapped_column(Integer, nullable=True)
    course: Mapped[str | None] = mapped_column(String(120), nullable=True, index=True)
    current_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    institution_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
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

    user: Mapped["User | None"] = relationship(back_populates="student_profile")
    documents: Mapped[list["Document"]] = relationship(
        back_populates="student",
        passive_deletes=True,
    )
    applications: Mapped[list["Application"]] = relationship(
        back_populates="student",
        passive_deletes=True,
    )

    @property
    def profile_completed(self) -> bool:
        """Return True when all core profile fields have been provided by the student."""
        return all(
            [
                bool(self.full_name and self.full_name.strip()),
                bool(self.state and self.state.strip()),
                bool(self.district and self.district.strip()),
                bool(self.category and self.category.strip()),
                self.annual_family_income is not None,
                bool(self.course and self.course.strip()),
                self.current_year is not None,
                bool(self.institution_name and self.institution_name.strip()),
            ]
        )
