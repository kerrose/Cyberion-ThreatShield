
from datetime import datetime, timedelta, timezone
from pathlib import Path

import yaml
from sqlalchemy.orm import Session

from app.models.event import SecurityEvent
from app.models.alert import SecurityAlert


RULES_DIR = Path(__file__).resolve().parents[2] / "rules"


def load_rules():
    """Load all YAML detection rules."""

    rules = []

    for rule_file in RULES_DIR.glob("*.yml"):
        with rule_file.open("r", encoding="utf-8") as file:
            rule = yaml.safe_load(file)

        if isinstance(rule, dict) and rule.get("id"):
            rules.append(rule)

    return rules


def normalize_datetime(value: datetime) -> datetime:
    """Normalize database timestamps to UTC-aware datetimes."""

    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)

    return value.astimezone(timezone.utc)


def matches_selection(event: SecurityEvent, selection: dict) -> bool:
    """Evaluate supported field conditions against an event."""

    for condition, expected in selection.items():
        if "|" in condition:
            field, operator = condition.split("|", 1)
        else:
            field, operator = condition, "equals"

        actual = getattr(event, field, None)

        if actual is None:
            return False

        actual_text = str(actual).lower()
        expected_text = str(expected).lower()

        if operator == "equals":
            matched = actual_text == expected_text
        elif operator == "contains":
            matched = expected_text in actual_text
        elif operator == "startswith":
            matched = actual_text.startswith(expected_text)
        elif operator == "endswith":
            matched = actual_text.endswith(expected_text)
        else:
            raise ValueError(
                f"Unsupported detection operator: {operator}"
            )

        if not matched:
            return False

    return True


def create_alert(
    db: Session,
    rule: dict,
    event: SecurityEvent | None,
    fingerprint: str,
    description: str | None = None,
    username: str | None = None,
    source_ip: str | None = None,
):
    """Create an alert only if its fingerprint does not exist."""

    existing = db.query(SecurityAlert).filter(
        SecurityAlert.fingerprint == fingerprint
    ).first()

    if existing:
        return False

    mitre = rule.get("mitre", {})

    alert = SecurityAlert(
        rule_id=rule["id"],
        rule_name=rule["name"],
        title=rule["name"],
        description=description or rule.get("description", ""),
        severity=rule.get("severity", "medium"),
        mitre_tactic=mitre.get("tactic"),
        mitre_technique=mitre.get("technique"),
        event_id=event.id if event else None,
        username=username or (event.username if event else None),
        source_ip=source_ip or (event.source_ip if event else None),
        fingerprint=fingerprint,
    )

    db.add(alert)
    return True


def evaluate_threshold_rule(
    db: Session,
    rule: dict,
    events: list[SecurityEvent],
) -> int:
    """Evaluate grouped event counts within a time window."""

    config = rule["threshold"]
    event_type = config["event_type"]
    required_count = config["count"]
    window = timedelta(minutes=config["window_minutes"])
    group_fields = config["group_by"]

    candidates = [
        event for event in events
        if event.event_type == event_type
    ]

    groups = {}

    for event in candidates:
        key = tuple(
            getattr(event, field, None)
            for field in group_fields
        )

        groups.setdefault(key, []).append(event)

    created = 0

    for key, group in groups.items():
        group.sort(
            key=lambda item: normalize_datetime(item.event_time)
        )

        latest_time = normalize_datetime(group[-1].event_time)

        recent_events = [
            event for event in group
            if latest_time - normalize_datetime(event.event_time) <= window
        ]

        if len(recent_events) < required_count:
            continue

        latest_event = recent_events[-1]

        fingerprint = (
            f"{rule['id']}:{latest_event.id}"
        )

        identity = dict(zip(group_fields, key))

        if create_alert(
            db=db,
            rule=rule,
            event=latest_event,
            fingerprint=fingerprint,
            description=(
                f"Detected {len(recent_events)} failed login events "
                f"within {config['window_minutes']} minutes."
            ),
            username=identity.get("username"),
            source_ip=identity.get("source_ip"),
        ):
            created += 1

    return created


def run_detection_engine(db: Session) -> dict:
    """Execute all enabled YAML rules against stored events."""

    events = db.query(SecurityEvent).all()
    rules = load_rules()

    alerts_created = 0
    rules_executed = 0

    for rule in rules:
        rules_executed += 1

        if rule.get("type") == "rule":
            selection = rule.get("detection", {}).get(
                "selection", {}
            )

            for event in events:
                if matches_selection(event, selection):
                    fingerprint = (
                        f"{rule['id']}:{event.id}"
                    )

                    if create_alert(
                        db=db,
                        rule=rule,
                        event=event,
                        fingerprint=fingerprint,
                    ):
                        alerts_created += 1

        elif rule.get("type") == "threshold":
            alerts_created += evaluate_threshold_rule(
                db, rule, events
            )

    db.commit()

    return {
        "rules_executed": rules_executed,
        "events_analyzed": len(events),
        "alerts_created": alerts_created,
    }
