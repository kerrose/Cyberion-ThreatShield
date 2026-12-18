from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


IncidentSeverity = Literal[
    "low",
    "medium",
    "high",
    "critical",
]

IncidentPriority = Literal[
    "low",
    "medium",
    "high",
    "critical",
]

IncidentStatus = Literal[
    "open",
    "investigating",
    "contained",
    "resolved",
    "closed",
]


class IncidentCreate(BaseModel):
    title: str = Field(min_length=5, max_length=255)
    description: str = Field(min_length=5)
    severity: IncidentSeverity
    priority: IncidentPriority = "medium"
    created_by: str = Field(
        default="security_analyst",
        max_length=255,
    )


class IncidentAssign(BaseModel):
    assigned_to: str = Field(min_length=2, max_length=255)
    performed_by: str = Field(
        default="security_analyst",
        max_length=255,
    )


class IncidentStatusUpdate(BaseModel):
    status: IncidentStatus
    performed_by: str = Field(
        default="security_analyst",
        max_length=255,
    )
    resolution: str | None = Field(default=None, min_length=5)


class IncidentNoteCreate(BaseModel):
    note: str = Field(min_length=3)
    performed_by: str = Field(
        default="security_analyst",
        max_length=255,
    )


class IncidentResponse(BaseModel):
    id: int
    title: str
    description: str
    severity: str
    priority: str
    status: str
    assigned_to: str | None
    created_by: str
    resolution: str | None
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None
    closed_at: datetime | None

    model_config = ConfigDict(from_attributes=True)


class IncidentAlertResponse(BaseModel):
    id: int
    incident_id: int
    alert_id: int
    linked_at: datetime

    model_config = ConfigDict(from_attributes=True)


class IncidentActivityResponse(BaseModel):
    id: int
    incident_id: int
    action: str
    details: str
    performed_by: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)