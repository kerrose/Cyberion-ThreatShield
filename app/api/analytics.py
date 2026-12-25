
from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.event import SecurityEvent
from app.models.alert import SecurityAlert
from app.models.hunt import ThreatHunt
from app.models.incident import Incident, IncidentActivity
from app.models.playbook import PlaybookExecution


router = APIRouter(
    prefix="/api/v1/analytics",
    tags=["SOC Analytics"],
)


def count_records(db: Session, model) -> int:
    return db.query(func.count(model.id)).scalar() or 0


def grouped_counts(db: Session, model, column) -> dict:
    results = (
        db.query(column, func.count(model.id))
        .group_by(column)
        .all()
    )

    return {
        str(key) if key is not None else "unknown": count
        for key, count in results
    }


def serialize_datetime(value):
    if value is None:
        return None

    return value.isoformat()


def get_recent_activity(db: Session, limit: int = 10) -> list:
    activities = []

    events = (
        db.query(SecurityEvent)
        .order_by(SecurityEvent.event_time.desc())
        .limit(limit)
        .all()
    )

    for event in events:
        activities.append({
            "category": "event",
            "id": event.id,
            "title": event.event_type,
            "description": (
                f"Event received from {event.hostname}"
            ),
            "severity": event.severity,
            "timestamp": serialize_datetime(event.event_time),
        })

    alerts = (
        db.query(SecurityAlert)
        .order_by(SecurityAlert.created_at.desc())
        .limit(limit)
        .all()
    )

    for alert in alerts:
        activities.append({
            "category": "alert",
            "id": alert.id,
            "title": alert.title,
            "description": alert.rule_name,
            "severity": alert.severity,
            "timestamp": serialize_datetime(alert.created_at),
        })

    incidents = (
        db.query(Incident)
        .order_by(Incident.created_at.desc())
        .limit(limit)
        .all()
    )

    for incident in incidents:
        activities.append({
            "category": "incident",
            "id": incident.id,
            "title": incident.title,
            "description": (
                f"Incident status: {incident.status}"
            ),
            "severity": incident.severity,
            "timestamp": serialize_datetime(incident.created_at),
        })

    incident_activities = (
        db.query(IncidentActivity)
        .order_by(IncidentActivity.created_at.desc())
        .limit(limit)
        .all()
    )

    for activity in incident_activities:
        activities.append({
            "category": "incident_activity",
            "id": activity.id,
            "title": activity.action,
            "description": activity.details,
            "severity": None,
            "timestamp": serialize_datetime(activity.created_at),
        })

    playbooks = (
        db.query(PlaybookExecution)
        .order_by(PlaybookExecution.started_at.desc())
        .limit(limit)
        .all()
    )

    for playbook in playbooks:
        activities.append({
            "category": "playbook",
            "id": playbook.id,
            "title": playbook.playbook_name,
            "description": (
                f"Playbook execution {playbook.status}"
            ),
            "severity": None,
            "timestamp": serialize_datetime(playbook.started_at),
        })

    activities.sort(
        key=lambda item: item["timestamp"] or "",
        reverse=True,
    )

    return activities[:limit]


@router.get("/overview")
def get_analytics_overview(
    db: Session = Depends(get_db),
):
    return {
        "totals": {
            "events": count_records(db, SecurityEvent),
            "alerts": count_records(db, SecurityAlert),
            "incidents": count_records(db, Incident),
            "hunts": count_records(db, ThreatHunt),
            "playbook_executions": count_records(
                db,
                PlaybookExecution,
            ),
        },
        "event_severity": grouped_counts(
            db,
            SecurityEvent,
            SecurityEvent.severity,
        ),
        "alert_severity": grouped_counts(
            db,
            SecurityAlert,
            SecurityAlert.severity,
        ),
        "alert_status": grouped_counts(
            db,
            SecurityAlert,
            SecurityAlert.status,
        ),
        "incident_status": grouped_counts(
            db,
            Incident,
            Incident.status,
        ),
        "incident_severity": grouped_counts(
            db,
            Incident,
            Incident.severity,
        ),
        "hunt_status": grouped_counts(
            db,
            ThreatHunt,
            ThreatHunt.status,
        ),
        "playbook_status": grouped_counts(
            db,
            PlaybookExecution,
            PlaybookExecution.status,
        ),
        "top_detection_rules": [
            {
                "rule_id": rule_id,
                "rule_name": rule_name,
                "alert_count": alert_count,
            }
            for rule_id, rule_name, alert_count in (
                db.query(
                    SecurityAlert.rule_id,
                    SecurityAlert.rule_name,
                    func.count(SecurityAlert.id),
                )
                .group_by(
                    SecurityAlert.rule_id,
                    SecurityAlert.rule_name,
                )
                .order_by(func.count(SecurityAlert.id).desc())
                .limit(5)
                .all()
            )
        ],
        "recent_activity": get_recent_activity(db),
    }


@router.get("/trends")
def get_analytics_trends(
    days: int = Query(default=7, ge=1, le=90),
    db: Session = Depends(get_db),
):
    start_date = date.today() - timedelta(days=days - 1)
    start_date_string = start_date.isoformat()

    event_results = (
        db.query(
            func.date(SecurityEvent.event_time).label("day"),
            func.count(SecurityEvent.id).label("total"),
        )
        .filter(
            func.date(SecurityEvent.event_time) >= start_date_string
        )
        .group_by(func.date(SecurityEvent.event_time))
        .order_by(func.date(SecurityEvent.event_time))
        .all()
    )

    alert_results = (
        db.query(
            func.date(SecurityAlert.created_at).label("day"),
            func.count(SecurityAlert.id).label("total"),
        )
        .filter(
            func.date(SecurityAlert.created_at) >= start_date_string
        )
        .group_by(func.date(SecurityAlert.created_at))
        .order_by(func.date(SecurityAlert.created_at))
        .all()
    )

    event_counts = {
        str(day): total
        for day, total in event_results
    }

    alert_counts = {
        str(day): total
        for day, total in alert_results
    }

    trend_data = []

    for offset in range(days):
        current_date = start_date + timedelta(days=offset)
        date_key = current_date.isoformat()

        trend_data.append({
            "date": date_key,
            "events": event_counts.get(date_key, 0),
            "alerts": alert_counts.get(date_key, 0),
        })

    return {
        "period_days": days,
        "start_date": start_date_string,
        "end_date": date.today().isoformat(),
        "data": trend_data,
    }
