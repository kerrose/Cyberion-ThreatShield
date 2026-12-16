
from collections import defaultdict
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.models.alert import SecurityAlert
from app.models.event import SecurityEvent
from app.models.hunt import HuntEvidence, ThreatHunt


def execute_hunt(db: Session, hunt: ThreatHunt) -> dict:
    """Execute a hunt hypothesis against stored security telemetry."""

    if hunt.status == "completed":
        raise ValueError("Completed hunts cannot be executed again.")

    cutoff = datetime.now(timezone.utc) - timedelta(
        hours=hunt.time_window_hours
    )

    # SQLite commonly returns naive datetime objects.
    cutoff = cutoff.replace(tzinfo=None)

    if hunt.hypothesis_type == "brute_force":
        matches = find_brute_force_activity(db, hunt, cutoff)

    elif hunt.hypothesis_type == "suspicious_powershell":
        matches = find_suspicious_powershell(db, cutoff)

    else:
        raise ValueError("Unsupported hunt hypothesis type.")

    new_evidence = 0

    for event in matches:
        existing = (
            db.query(HuntEvidence)
            .filter(
                HuntEvidence.hunt_id == hunt.id,
                HuntEvidence.event_id == event.id,
            )
            .first()
        )

        if existing is None:
            evidence = HuntEvidence(
                hunt_id=hunt.id,
                event_id=event.id,
                evidence_type="security_event",
                notes=f"Matched hunt hypothesis: {hunt.hypothesis}",
            )
            db.add(evidence)
            new_evidence += 1

        # Link existing alerts associated with the matching event.
        alerts = (
            db.query(SecurityAlert)
            .filter(SecurityAlert.event_id == event.id)
            .all()
        )

        for alert in alerts:
            existing_alert = (
                db.query(HuntEvidence)
                .filter(
                    HuntEvidence.hunt_id == hunt.id,
                    HuntEvidence.alert_id == alert.id,
                )
                .first()
            )

            if existing_alert is None:
                db.add(
                    HuntEvidence(
                        hunt_id=hunt.id,
                        alert_id=alert.id,
                        evidence_type="security_alert",
                        notes=f"Alert linked to event {event.id}",
                    )
                )
                new_evidence += 1

    hunt.status = "running"
    hunt.updated_at = datetime.now(timezone.utc)

    db.commit()

    evidence_count = (
        db.query(HuntEvidence)
        .filter(HuntEvidence.hunt_id == hunt.id)
        .count()
    )

    return {
        "hunt_id": hunt.id,
        "hypothesis_type": hunt.hypothesis_type,
        "status": hunt.status,
        "events_matched": len(matches),
        "new_evidence_added": new_evidence,
        "total_evidence": evidence_count,
        "message": (
            "Matching telemetry found."
            if matches
            else "No matching telemetry found in the selected time window."
        ),
    }


def find_brute_force_activity(
    db: Session,
    hunt: ThreatHunt,
    cutoff: datetime,
) -> list[SecurityEvent]:
    """Find accounts with repeated failed logins from the same source IP."""

    events = (
        db.query(SecurityEvent)
        .filter(
            SecurityEvent.event_type == "failed_login",
            SecurityEvent.event_time >= cutoff,
        )
        .order_by(SecurityEvent.event_time.desc())
        .all()
    )

    groups = defaultdict(list)

    for event in events:
        if event.username and event.source_ip:
            groups[(event.username, event.source_ip)].append(event)

    matching_events = []

    for group_events in groups.values():
        if len(group_events) >= hunt.threshold:
            matching_events.extend(group_events)

    return matching_events


def find_suspicious_powershell(
    db: Session,
    cutoff: datetime,
) -> list[SecurityEvent]:
    """Find process creation events containing encoded PowerShell indicators."""

    events = (
        db.query(SecurityEvent)
        .filter(
            SecurityEvent.event_type == "process_creation",
            SecurityEvent.event_time >= cutoff,
        )
        .all()
    )

    matches = []

    for event in events:
        raw_log = (event.raw_log or "").lower()

        has_powershell = "powershell" in raw_log
        has_encoded_indicator = (
            "-enc" in raw_log
            or "-encodedcommand" in raw_log
        )

        if has_powershell and has_encoded_indicator:
            matches.append(event)

    return matches
