
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


StepStatus = Literal[
    "pending",
    "in_progress",
    "completed",
    "skipped",
]

ExecutionStatus = Literal[
    "in_progress",
    "completed",
]


class PlaybookExecute(BaseModel):
    performed_by: str = Field(
        default="security_analyst",
        min_length=1,
        max_length=255,
    )


class PlaybookStepUpdate(BaseModel):
    status: StepStatus
    notes: str | None = None
    performed_by: str = Field(
        default="security_analyst",
        min_length=1,
        max_length=255,
    )


class PlaybookStepResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    execution_id: int
    step_number: int
    title: str
    description: str
    status: StepStatus
    notes: str | None
    performed_by: str | None
    started_at: datetime | None
    completed_at: datetime | None


class PlaybookExecutionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    incident_id: int
    playbook_id: str
    playbook_name: str
    status: ExecutionStatus
    started_by: str
    started_at: datetime
    completed_at: datetime | None
    steps: list[PlaybookStepResponse]


class PlaybookCatalogueStep(BaseModel):
    step_number: int
    title: str
    description: str


class PlaybookCatalogueResponse(BaseModel):
    id: str
    name: str
    description: str
    trigger: str
    steps: list[PlaybookCatalogueStep]
