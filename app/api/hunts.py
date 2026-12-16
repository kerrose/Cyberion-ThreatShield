
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.hunting.engine import execute_hunt
from app.models.alert import SecurityAlert
from app.models.event import SecurityEvent
from app.models.hunt import HuntEvidence, ThreatHunt
from app.schemas.hunt import (
    HuntEvidenceCreate,
    HuntEvidenceResponse,
    ThreatHuntComplete,
    ThreatHuntCreate,
    ThreatHuntResponse,
)

router = APIRouter(prefix="/api/v1/hunts", tags=["Threat Hunting"])


@router.post("/", response_model=ThreatHuntResponse, status_code=201)
def create_hunt(
    payload: ThreatHuntCreate,
    db: Session = Depends(get_db),
):
    hunt = ThreatHunt(**payload.model_dump())
    db.add(hunt)
    db.commit()
    db.refresh(hunt)
    return hunt


@router.get("/", response_model=list[ThreatHuntResponse])
def list_hunts(
    db: Session = Depends(get_db),
):
    return (
        db.query(ThreatHunt)
        .order_by(ThreatHunt.id.desc())
        .all()
    )


@router.get("/{hunt_id}", response_model=ThreatHuntResponse)
def get_hunt(
    hunt_id: int,
    db: Session = Depends(get_db),
):
    hunt = db.query(ThreatHunt).filter(
        ThreatHunt.id == hunt_id
    ).first()

    if hunt is None:
        raise HTTPException(status_code=404, detail="Hunt not found")

    return hunt


@router.post("/{hunt_id}/execute")
def run_hunt(
    hunt_id: int,
    db: Session = Depends(get_db),
):
    hunt = db.query(ThreatHunt).filter(
        ThreatHunt.id == hunt_id
    ).first()

    if hunt is None:
        raise HTTPException(status_code=404, detail="Hunt not found")

    try:
        return execute_hunt(db, hunt)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post(
    "/{hunt_id}/evidence",
    response_model=HuntEvidenceResponse,
    status_code=201,
)
def add_evidence(
    hunt_id: int,
    payload: HuntEvidenceCreate,
    db: Session = Depends(get_db),
):
    hunt = db.query(ThreatHunt).filter(
        ThreatHunt.id == hunt_id
    ).first()

    if hunt is None:
        raise HTTPException(status_code=404, detail="Hunt not found")

    if hunt.status == "completed":
        raise HTTPException(
            status_code=400,
            detail="Cannot add evidence to a completed hunt",
        )

    if (payload.event_id is None) == (payload.alert_id is None):
        raise HTTPException(
            status_code=422,
            detail="Provide exactly one of event_id or alert_id",
        )

    if payload.event_id is not None:
        source = db.query(SecurityEvent).filter(
            SecurityEvent.id == payload.event_id
        ).first()
        evidence_type = "security_event"
        filter_column = HuntEvidence.event_id

    else:
        source = db.query(SecurityAlert).filter(
            SecurityAlert.id == payload.alert_id
        ).first()
        evidence_type = "security_alert"
        filter_column = HuntEvidence.alert_id

    if source is None:
        raise HTTPException(
            status_code=404,
            detail="Referenced event or alert not found",
        )

    existing = (
        db.query(HuntEvidence)
        .filter(
            HuntEvidence.hunt_id == hunt_id,
            filter_column == (
                payload.event_id
                if payload.event_id is not None
                else payload.alert_id
            ),
        )
        .first()
    )

    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="Evidence is already linked to this hunt",
        )

    evidence = HuntEvidence(
        hunt_id=hunt_id,
        event_id=payload.event_id,
        alert_id=payload.alert_id,
        evidence_type=evidence_type,
        notes=payload.notes,
    )

    db.add(evidence)
    db.commit()
    db.refresh(evidence)

    return evidence


@router.get(
    "/{hunt_id}/evidence",
    response_model=list[HuntEvidenceResponse],
)
def list_hunt_evidence(
    hunt_id: int,
    db: Session = Depends(get_db),
):
    hunt = db.query(ThreatHunt).filter(
        ThreatHunt.id == hunt_id
    ).first()

    if hunt is None:
        raise HTTPException(status_code=404, detail="Hunt not found")

    return (
        db.query(HuntEvidence)
        .filter(HuntEvidence.hunt_id == hunt_id)
        .order_by(HuntEvidence.id.desc())
        .all()
    )


@router.post("/{hunt_id}/complete", response_model=ThreatHuntResponse)
def complete_hunt(
    hunt_id: int,
    payload: ThreatHuntComplete,
    db: Session = Depends(get_db),
):
    hunt = db.query(ThreatHunt).filter(
        ThreatHunt.id == hunt_id
    ).first()

    if hunt is None:
        raise HTTPException(status_code=404, detail="Hunt not found")

    if hunt.status == "completed":
        raise HTTPException(
            status_code=400,
            detail="Hunt is already completed",
        )

    hunt.conclusion = payload.conclusion
    hunt.status = "completed"
    hunt.completed_at = datetime.now(timezone.utc)
    hunt.updated_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(hunt)

    return hunt
