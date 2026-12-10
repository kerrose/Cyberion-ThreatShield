from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class SecurityEventCreate(BaseModel):
    event_type: str = Field(min_length=2, max_length=100)
    source: str = Field(min_length=2, max_length=100)
    hostname: str = Field(min_length=1, max_length=255)

    username: str | None = None
    source_ip: str | None = None
    destination_ip: str | None = None

    severity: Literal["low", "medium", "high", "critical"] = "low"

    event_time: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc)
    )

    raw_log: str | None = None


class SecurityEventResponse(SecurityEventCreate):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)