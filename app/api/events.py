from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.event import SecurityEvent
from app.schemas.event import SecurityEventCreate, SecurityEventResponse

router = APIRouter(prefix="/api/v1/events", tags=["Security Events"])


@router.post("/", response_model=SecurityEventResponse, status_code=201)
def create_event(
    event: SecurityEventCreate,
    db: Session = Depends(get_db),
):
    """Validate and store a new security event."""

    db_event = SecurityEvent(**event.model_dump())

    db.add(db_event)
    db.commit()
    db.refresh(db_event)

    return db_event


@router.get("/", response_model=list[SecurityEventResponse])
def get_events(
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """Retrieve the most recent security events."""

    return (
        db.query(SecurityEvent)
        .order_by(SecurityEvent.id.desc())
        .limit(limit)
        .all()
    )


@router.get("/{event_id}", response_model=SecurityEventResponse)
def get_event(
    event_id: int,
    db: Session = Depends(get_db),
):
    """Retrieve one security event by its ID."""

    event = db.query(SecurityEvent).filter(
        SecurityEvent.id == event_id
    ).first()

    if event is None:
        raise HTTPException(
            status_code=404,
            detail="Security event not found",
        )

    return event