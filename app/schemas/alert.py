
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class SecurityAlertResponse(BaseModel):
    id: int
    rule_id: str
    rule_name: str
    title: str
    description: str
    severity: str
    mitre_tactic: str | None
    mitre_technique: str | None
    event_id: int | None
    username: str | None
    source_ip: str | None
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
