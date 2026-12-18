"""SQLAlchemy 2.0 model for scholarship schemes."""

from datetime import date, datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Index,
    Integer,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.application import Application


class Scholarship(Base):
    """Scholarship scheme metadata catalog (schema foundation only)."""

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
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    provider: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    state: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    course: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    income_limit: Mapped[int | None] = mapped_column(Integer, nullable=True)
    application_deadline: Mapped[date | None] = mapped_column(
        Date, nullable=True, index=True
    )
    official_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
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
