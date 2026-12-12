
from datetime import datetime, timezone

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class SecurityAlert(Base):
    __tablename__ = "security_alerts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)

    rule_id: Mapped[str] = mapped_column(String(100), index=True)
    rule_name: Mapped[str] = mapped_column(String(255))
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text)

    severity: Mapped[str] = mapped_column(String(20), index=True)

    mitre_tactic: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )
    mitre_technique: Mapped[str | None] = mapped_column(
        String(50), nullable=True
    )

    event_id: Mapped[int | None] = mapped_column(
        ForeignKey("security_events.id"), nullable=True
    )

    username: Mapped[str | None] = mapped_column(
        String(255), nullable=True
    )
    source_ip: Mapped[str | None] = mapped_column(
        String(45), nullable=True
    )

    status: Mapped[str] = mapped_column(
        String(30), default="open", index=True
    )

    fingerprint: Mapped[str] = mapped_column(
        String(255), unique=True, index=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )
