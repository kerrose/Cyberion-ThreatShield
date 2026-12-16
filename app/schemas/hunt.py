
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


HuntType = Literal[
    "brute_force",
    "suspicious_powershell",
]


class ThreatHuntCreate(BaseModel):
    hypothesis_type: HuntType
    hypothesis: str = Field(min_length=5, max_length=500)
    description: str = Field(min_length=5)
    threshold: int = Field(default=5, ge=2, le=1000)
    time_window_hours: int = Field(default=24, ge=1, le=720)
    created_by: str = Field(default="security_analyst", max_length=255)


class ThreatHuntComplete(BaseModel):
    conclusion: str = Field(min_length=5)


class ThreatHuntResponse(BaseModel):
    id: int
    hypothesis_type: str
    hypothesis: str
    description: str
    status: str
    threshold: int
    time_window_hours: int
    created_by: str
    conclusion: str | None
    created_at: datetime
    updated_at: datetime
    completed_at: datetime | None

    model_config = ConfigDict(from_attributes=True)


class HuntEvidenceCreate(BaseModel):
    event_id: int | None = None
    alert_id: int | None = None
    notes: str | None = None


class HuntEvidenceResponse(BaseModel):
    id: int
    hunt_id: int
    event_id: int | None
    alert_id: int | None
    evidence_type: str
    notes: str | None
    added_at: datetime

    model_config = ConfigDict(from_attributes=True)
