
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.incident import Incident, IncidentActivity
from app.models.playbook import (
    PlaybookExecution,
    PlaybookStepExecution,
)
from app.playbooks.catalogue import get_playbook, list_playbooks
from app.schemas.playbook import (
    PlaybookCatalogueResponse,
    PlaybookExecute,
    PlaybookExecutionResponse,
    PlaybookStepUpdate,
)

router = APIRouter(tags=["Incident Response Playbooks"])


VALID_STEP_TRANSITIONS = {
    "pending": {"in_progress", "completed", "skipped"},
    "in_progress": {"completed", "skipped"},
    "completed": set(),
    "skipped": set(),
}


def utc_now():
    return datetime.now(timezone.utc)


def record_activity(
    db: Session,
    incident_id: int,
    action: str,
    details: str,
    performed_by: str,
):
    activity = IncidentActivity(
        incident_id=incident_id,
        action=action,
        details=details,
        performed_by=performed_by,
    )
    db.add(activity)


def get_execution_or_404(
    db: Session,
    execution_id: int,
):
    execution = (
        db.query(PlaybookExecution)
        .filter(PlaybookExecution.id == execution_id)
        .first()
    )

    if execution is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Playbook execution not found",
        )

    return execution


def build_execution_response(
    db: Session,
    execution: PlaybookExecution,
):
    steps = (
        db.query(PlaybookStepExecution)
        .filter(
            PlaybookStepExecution.execution_id == execution.id
        )
        .order_by(PlaybookStepExecution.step_number)
        .all()
    )

    return PlaybookExecutionResponse(
        id=execution.id,
        incident_id=execution.incident_id,
        playbook_id=execution.playbook_id,
        playbook_name=execution.playbook_name,
        status=execution.status,
        started_by=execution.started_by,
        started_at=execution.started_at,
        completed_at=execution.completed_at,
        steps=steps,
    )


@router.get(
    "/api/v1/playbooks/",
    response_model=list[PlaybookCatalogueResponse],
)
def get_playbooks():
    results = []

    for playbook in list_playbooks():
        results.append(
            PlaybookCatalogueResponse(
                id=playbook["id"],
                name=playbook["name"],
                description=playbook["description"],
                trigger=playbook["trigger"],
                steps=[
                    {
                        "step_number": index,
                        "title": step["title"],
                        "description": step["description"],
                    }
                    for index, step in enumerate(
                        playbook["steps"],
                        start=1,
                    )
                ],
            )
        )

    return results


@router.get(
    "/api/v1/playbooks/{playbook_id}",
    response_model=PlaybookCatalogueResponse,
)
def get_playbook_details(playbook_id: str):
    playbook = get_playbook(playbook_id)

    if playbook is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Playbook not found",
        )

    return PlaybookCatalogueResponse(
        id=playbook["id"],
        name=playbook["name"],
        description=playbook["description"],
        trigger=playbook["trigger"],
        steps=[
            {
                "step_number": index,
                "title": step["title"],
                "description": step["description"],
            }
            for index, step in enumerate(
                playbook["steps"],
                start=1,
            )
        ],
    )


@router.post(
    "/api/v1/incidents/{incident_id}/playbooks/{playbook_id}/execute",
    response_model=PlaybookExecutionResponse,
    status_code=status.HTTP_201_CREATED,
)
def execute_playbook(
    incident_id: int,
    playbook_id: str,
    payload: PlaybookExecute,
    db: Session = Depends(get_db),
):
    incident = (
        db.query(Incident)
        .filter(Incident.id == incident_id)
        .first()
    )

    if incident is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Incident not found",
        )

    if incident.status == "closed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot start a playbook for a closed incident",
        )

    playbook = get_playbook(playbook_id)

    if playbook is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Playbook not found",
        )

    execution = PlaybookExecution(
        incident_id=incident_id,
        playbook_id=playbook["id"],
        playbook_name=playbook["name"],
        status="in_progress",
        started_by=payload.performed_by,
    )

    db.add(execution)
    db.flush()

    for index, step in enumerate(playbook["steps"], start=1):
        step_execution = PlaybookStepExecution(
            execution_id=execution.id,
            step_number=index,
            title=step["title"],
            description=step["description"],
            status="pending",
        )
        db.add(step_execution)

    record_activity(
        db=db,
        incident_id=incident_id,
        action="playbook_started",
        details=(
            f"Started playbook '{playbook['name']}' "
            f"(ID: {playbook_id}). Execution ID: {execution.id}."
        ),
        performed_by=payload.performed_by,
    )

    db.commit()
    db.refresh(execution)

    return build_execution_response(db, execution)


@router.get(
    "/api/v1/incidents/{incident_id}/playbooks",
    response_model=list[PlaybookExecutionResponse],
)
def get_incident_playbooks(
    incident_id: int,
    db: Session = Depends(get_db),
):
    incident = (
        db.query(Incident)
        .filter(Incident.id == incident_id)
        .first()
    )

    if incident is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Incident not found",
        )

    executions = (
        db.query(PlaybookExecution)
        .filter(PlaybookExecution.incident_id == incident_id)
        .order_by(PlaybookExecution.started_at.desc())
        .all()
    )

    return [
        build_execution_response(db, execution)
        for execution in executions
    ]


@router.get(
    "/api/v1/playbook-executions/{execution_id}",
    response_model=PlaybookExecutionResponse,
)
def get_playbook_execution(
    execution_id: int,
    db: Session = Depends(get_db),
):
    execution = get_execution_or_404(db, execution_id)

    return build_execution_response(db, execution)


@router.patch(
    "/api/v1/playbook-executions/{execution_id}/steps/{step_id}",
    response_model=PlaybookExecutionResponse,
)
def update_playbook_step(
    execution_id: int,
    step_id: int,
    payload: PlaybookStepUpdate,
    db: Session = Depends(get_db),
):
    execution = get_execution_or_404(db, execution_id)

    incident = (
        db.query(Incident)
        .filter(Incident.id == execution.incident_id)
        .first()
    )

    if incident is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Associated incident not found",
        )

    if incident.status == "closed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot update playbook steps for a closed incident",
        )

    if execution.status == "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Playbook execution is already completed",
        )

    step = (
        db.query(PlaybookStepExecution)
        .filter(
            PlaybookStepExecution.id == step_id,
            PlaybookStepExecution.execution_id == execution_id,
        )
        .first()
    )

    if step is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Playbook step not found",
        )

    allowed_transitions = VALID_STEP_TRANSITIONS.get(
        step.status,
        set(),
    )

    if payload.status not in allowed_transitions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Invalid step transition: "
                f"{step.status} -> {payload.status}"
            ),
        )

    now = utc_now()

    step.status = payload.status
    step.notes = payload.notes
    step.performed_by = payload.performed_by

    if payload.status == "in_progress":
        if step.started_at is None:
            step.started_at = now

    if payload.status in {"completed", "skipped"}:
        if step.started_at is None:
            step.started_at = now
        step.completed_at = now

    record_activity(
        db=db,
        incident_id=execution.incident_id,
        action="playbook_step_updated",
        details=(
            f"Playbook '{execution.playbook_name}', "
            f"step {step.step_number} '{step.title}' "
            f"changed to '{payload.status}'. "
            f"Notes: {payload.notes or 'None'}"
        ),
        performed_by=payload.performed_by,
    )

    db.flush()

    all_steps = (
        db.query(PlaybookStepExecution)
        .filter(
            PlaybookStepExecution.execution_id == execution_id
        )
        .all()
    )

    if all(
        item.status in {"completed", "skipped"}
        for item in all_steps
    ):
        execution.status = "completed"
        execution.completed_at = now

        record_activity(
            db=db,
            incident_id=execution.incident_id,
            action="playbook_completed",
            details=(
                f"Playbook '{execution.playbook_name}' "
                f"execution {execution.id} completed."
            ),
            performed_by=payload.performed_by,
        )

    db.commit()
    db.refresh(execution)

    return build_execution_response(db, execution)
