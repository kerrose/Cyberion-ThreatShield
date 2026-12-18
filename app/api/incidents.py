from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.alert import SecurityAlert
from app.models.incident import (
    Incident,
    IncidentActivity,
    IncidentAlert,
)
from app.schemas.incident import (
    IncidentActivityResponse,
    IncidentAlertResponse,
    IncidentAssign,
    IncidentCreate,
    IncidentNoteCreate,
    IncidentResponse,
    IncidentStatusUpdate,
)


router = APIRouter(
    prefix="/api/v1/incidents",
    tags=["Incident Management"],
)


VALID_TRANSITIONS = {
    "open": {"investigating"},
    "investigating": {"contained", "resolved"},
    "contained": {"investigating", "resolved"},
    "resolved": {"closed", "investigating"},
    "closed": set(),
}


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


def get_incident_or_404(
    db: Session,
    incident_id: int,
) -> Incident:
    incident = (
        db.query(Incident)
        .filter(Incident.id == incident_id)
        .first()
    )

    if incident is None:
        raise HTTPException(
            status_code=404,
            detail="Incident not found",
        )

    return incident


@router.post(
    "/",
    response_model=IncidentResponse,
    status_code=201,
)
def create_incident(
    payload: IncidentCreate,
    db: Session = Depends(get_db),
):
    incident = Incident(
        **payload.model_dump(),
        status="open",
    )

    db.add(incident)
    db.flush()

    record_activity(
        db,
        incident.id,
        "incident_created",
        f"Incident created: {incident.title}",
        incident.created_by,
    )

    db.commit()
    db.refresh(incident)

    return incident


@router.post(
    "/from-alert/{alert_id}",
    response_model=IncidentResponse,
    status_code=201,
)
def create_incident_from_alert(
    alert_id: int,
    db: Session = Depends(get_db),
):
    alert = (
        db.query(SecurityAlert)
        .filter(SecurityAlert.id == alert_id)
        .first()
    )

    if alert is None:
        raise HTTPException(
            status_code=404,
            detail="Alert not found",
        )

    existing_link = (
        db.query(IncidentAlert)
        .filter(IncidentAlert.alert_id == alert_id)
        .first()
    )

    if existing_link is not None:
        raise HTTPException(
            status_code=409,
            detail="This alert is already linked to an incident",
        )

    severity = (
        alert.severity
        if alert.severity in {"low", "medium", "high", "critical"}
        else "medium"
    )

    incident = Incident(
        title=f"Incident: {alert.title}",
        description=alert.description,
        severity=severity,
        priority=severity,
        status="open",
        created_by="detection_engine",
    )

    db.add(incident)
    db.flush()

    db.add(
        IncidentAlert(
            incident_id=incident.id,
            alert_id=alert.id,
        )
    )

    record_activity(
        db,
        incident.id,
        "incident_created_from_alert",
        f"Incident created from security alert {alert.id}.",
        "detection_engine",
    )

    db.commit()
    db.refresh(incident)

    return incident


@router.get(
    "/",
    response_model=list[IncidentResponse],
)
def list_incidents(
    status: str | None = Query(default=None),
    severity: str | None = Query(default=None),
    assigned_to: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Incident)

    if status:
        query = query.filter(Incident.status == status)

    if severity:
        query = query.filter(Incident.severity == severity)

    if assigned_to:
        query = query.filter(Incident.assigned_to == assigned_to)

    return query.order_by(Incident.id.desc()).all()


@router.get(
    "/{incident_id}",
    response_model=IncidentResponse,
)
def get_incident(
    incident_id: int,
    db: Session = Depends(get_db),
):
    return get_incident_or_404(db, incident_id)


@router.patch(
    "/{incident_id}/assign",
    response_model=IncidentResponse,
)
def assign_incident(
    incident_id: int,
    payload: IncidentAssign,
    db: Session = Depends(get_db),
):
    incident = get_incident_or_404(db, incident_id)

    if incident.status == "closed":
        raise HTTPException(
            status_code=400,
            detail="Cannot assign a closed incident",
        )

    previous_assignee = incident.assigned_to
    incident.assigned_to = payload.assigned_to
    incident.updated_at = datetime.now(timezone.utc)

    record_activity(
        db,
        incident.id,
        "incident_assigned",
        (
            f"Assignment changed from "
            f"{previous_assignee or 'unassigned'} "
            f"to {payload.assigned_to}."
        ),
        payload.performed_by,
    )

    db.commit()
    db.refresh(incident)

    return incident


@router.patch(
    "/{incident_id}/status",
    response_model=IncidentResponse,
)
def update_incident_status(
    incident_id: int,
    payload: IncidentStatusUpdate,
    db: Session = Depends(get_db),
):
    incident = get_incident_or_404(db, incident_id)

    allowed = VALID_TRANSITIONS.get(incident.status, set())

    if payload.status not in allowed:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Invalid status transition: "
                f"{incident.status} -> {payload.status}"
            ),
        )

    if payload.status == "resolved" and not payload.resolution:
        raise HTTPException(
            status_code=422,
            detail="A resolution summary is required",
        )

    previous_status = incident.status
    incident.status = payload.status
    incident.updated_at = datetime.now(timezone.utc)

    if payload.status == "resolved":
        incident.resolution = payload.resolution
        incident.resolved_at = datetime.now(timezone.utc)

    if payload.status == "closed":
        incident.closed_at = datetime.now(timezone.utc)

    if payload.status == "investigating":
        incident.resolved_at = None
        incident.closed_at = None
        incident.resolution = None

    record_activity(
        db,
        incident.id,
        "status_changed",
        f"Status changed from {previous_status} to {payload.status}.",
        payload.performed_by,
    )

    db.commit()
    db.refresh(incident)

    return incident


@router.post(
    "/{incident_id}/notes",
    response_model=IncidentActivityResponse,
    status_code=201,
)
def add_incident_note(
    incident_id: int,
    payload: IncidentNoteCreate,
    db: Session = Depends(get_db),
):
    incident = get_incident_or_404(db, incident_id)

    if incident.status == "closed":
        raise HTTPException(
            status_code=400,
            detail="Cannot add notes to a closed incident",
        )

    activity = IncidentActivity(
        incident_id=incident.id,
        action="investigation_note",
        details=payload.note,
        performed_by=payload.performed_by,
    )

    incident.updated_at = datetime.now(timezone.utc)

    db.add(activity)
    db.commit()
    db.refresh(activity)

    return activity


@router.get(
    "/{incident_id}/activities",
    response_model=list[IncidentActivityResponse],
)
def list_incident_activities(
    incident_id: int,
    db: Session = Depends(get_db),
):
    get_incident_or_404(db, incident_id)

    return (
        db.query(IncidentActivity)
        .filter(IncidentActivity.incident_id == incident_id)
        .order_by(IncidentActivity.id.asc())
        .all()
    )


@router.post(
    "/{incident_id}/alerts/{alert_id}",
    response_model=IncidentAlertResponse,
    status_code=201,
)
def link_alert_to_incident(
    incident_id: int,
    alert_id: int,
    db: Session = Depends(get_db),
):
    incident = get_incident_or_404(db, incident_id)

    if incident.status == "closed":
        raise HTTPException(
            status_code=400,
            detail="Cannot link alerts to a closed incident",
        )

    alert = (
        db.query(SecurityAlert)
        .filter(SecurityAlert.id == alert_id)
        .first()
    )

    if alert is None:
        raise HTTPException(
            status_code=404,
            detail="Alert not found",
        )

    existing = (
        db.query(IncidentAlert)
        .filter(IncidentAlert.alert_id == alert_id)
        .first()
    )

    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="Alert is already linked to an incident",
        )

    link = IncidentAlert(
        incident_id=incident_id,
        alert_id=alert_id,
    )

    db.add(link)

    record_activity(
        db,
        incident_id,
        "alert_linked",
        f"Security alert {alert_id} linked to incident.",
        "security_analyst",
    )

    db.commit()
    db.refresh(link)

    return link


@router.get(
    "/{incident_id}/alerts",
    response_model=list[IncidentAlertResponse],
)
def list_incident_alerts(
    incident_id: int,
    db: Session = Depends(get_db),
):
    get_incident_or_404(db, incident_id)

    return (
        db.query(IncidentAlert)
        .filter(IncidentAlert.incident_id == incident_id)
        .order_by(IncidentAlert.id.asc())
        .all()
    )