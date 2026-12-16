
from datetime import datetime, timezone

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class ThreatHunt(Base):
    __tablename__ = "threat_hunts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)

    hypothesis_type: Mapped[str] = mapped_column(String(50), index=True)
    hypothesis: Mapped[str] = mapped_column(String(500))
    description: Mapped[str] = mapped_column(Text)

    status: Mapped[str] = mapped_column(
        String(30),
        default="planned",
        index=True,
    )

    threshold: Mapped[int] = mapped_column(Integer, default=5)
    time_window_hours: Mapped[int] = mapped_column(Integer, default=24)

    created_by: Mapped[str] = mapped_column(
        String(255),
        default="security_analyst",
    )

    conclusion: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )


class HuntEvidence(Base):
    __tablename__ = "hunt_evidence"

    __table_args__ = (
        CheckConstraint(
            "(event_id IS NOT NULL AND alert_id IS NULL) OR "
            "(event_id IS NULL AND alert_id IS NOT NULL)",
            name="ck_hunt_evidence_exactly_one_source",
        ),
        UniqueConstraint(
            "hunt_id",
            "event_id",
            name="uq_hunt_event_evidence",
        ),
        UniqueConstraint(
            "hunt_id",
            "alert_id",
            name="uq_hunt_alert_evidence",
        ),
        Index("ix_hunt_evidence_hunt_id", "hunt_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)

    hunt_id: Mapped[int] = mapped_column(
        ForeignKey("threat_hunts.id", ondelete="CASCADE"),
        nullable=False,
    )

    event_id: Mapped[int | None] = mapped_column(
        ForeignKey("security_events.id"),
        nullable=True,
    )

    alert_id: Mapped[int | None] = mapped_column(
        ForeignKey("security_alerts.id"),
        nullable=True,
    )

    evidence_type: Mapped[str] = mapped_column(String(50))
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    added_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )
