
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.detection.engine import run_detection_engine
from app.models.alert import SecurityAlert
from app.schemas.alert import SecurityAlertResponse

router = APIRouter(tags=["Detection Engineering"])


@router.post("/api/v1/detections/run")
def execute_detections(
    db: Session = Depends(get_db),
):
    """Run all configured detection rules."""

    return run_detection_engine(db)


@router.get(
    "/api/v1/alerts/",
    response_model=list[SecurityAlertResponse],
)
def list_alerts(
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """Retrieve generated security alerts."""

    return (
        db.query(SecurityAlert)
        .order_by(SecurityAlert.id.desc())
        .limit(limit)
        .all()
    )


@router.get(
    "/api/v1/alerts/{alert_id}",
    response_model=SecurityAlertResponse,
)
def get_alert(
    alert_id: int,
    db: Session = Depends(get_db),
):
    """Retrieve an individual security alert."""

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

    return alert
