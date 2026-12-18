"""SQLAlchemy 2.0 models for scholarship applications and status history events."""

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import ApplicationStatus

if TYPE_CHECKING:
    from app.models.scholarship import Scholarship
    from app.models.student import StudentProfile


def _status_enum_column_type() -> SAEnum:
    return SAEnum(
        ApplicationStatus,
        values_callable=lambda enum_cls: [item.value for item in enum_cls],
        native_enum=False,
        length=40,
    )


class Application(Base):
    """Tracked scholarship application connecting a student profile and scholarship."""

    __tablename__ = "applications"
    __table_args__ = (
        UniqueConstraint(
            "student_id",
            "scholarship_id",
            name="uq_applications_student_scholarship",
        ),
        Index("ix_applications_student_status", "student_id", "status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("student_profiles.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    scholarship_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("scholarships.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    application_reference: Mapped[str] = mapped_column(
        String(80),
        nullable=False,
        unique=True,
        index=True,
    )
    status: Mapped[ApplicationStatus] = mapped_column(
        _status_enum_column_type(),
        nullable=False,
        default=ApplicationStatus.SUBMITTED,
        index=True,
    )
    submitted_at: Mapped[datetime] = mapped_column(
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

    student: Mapped["StudentProfile"] = relationship(back_populates="applications")
    scholarship: Mapped["Scholarship"] = relationship(back_populates="applications")
    events: Mapped[list["ApplicationEvent"]] = relationship(
        back_populates="application",
        order_by="ApplicationEvent.created_at.asc(), ApplicationEvent.id.asc()",
        passive_deletes=True,
    )


class ApplicationEvent(Base):
    """Immutable audit timeline event recorded when an application's status changes."""

    __tablename__ = "application_events"
    __table_args__ = (
        Index(
            "ix_application_events_app_created",
            "application_id",
            "created_at",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    application_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("applications.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    previous_status: Mapped[ApplicationStatus | None] = mapped_column(
        _status_enum_column_type(),
        nullable=True,
    )
    new_status: Mapped[ApplicationStatus] = mapped_column(
        _status_enum_column_type(),
        nullable=False,
    )
    description: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    application: Mapped["Application"] = relationship(back_populates="events")
