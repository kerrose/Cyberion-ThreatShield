from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app
from app.database.session import SessionLocal
from app.models.alert import SecurityAlert


def create_test_alert():
    db = SessionLocal()

    try:
        alert = SecurityAlert(
            rule_id="TEST-INC-001",
            rule_name="Incident Test Rule",
            title="Test suspicious activity",
            description="Suspicious activity generated for incident testing.",
            severity="high",
            mitre_tactic="Execution",
            mitre_technique="T1059",
            username="incident_test_user",
            source_ip="198.51.100.90",
            status="open",
            fingerprint=f"incident-test-{uuid4()}",
        )

        db.add(alert)
        db.commit()
        db.refresh(alert)

        return alert.id

    finally:
        db.close()


def test_create_incident():
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/incidents/",
            json={
                "title": "Suspicious network activity",
                "description": "Investigate suspicious outbound connections.",
                "severity": "high",
                "priority": "high",
                "created_by": "test_analyst",
            },
        )

        assert response.status_code == 201

        data = response.json()

        assert data["title"] == "Suspicious network activity"
        assert data["severity"] == "high"
        assert data["status"] == "open"
        assert data["created_by"] == "test_analyst"


def test_incident_from_alert():
    alert_id = create_test_alert()

    with TestClient(app) as client:
        response = client.post(
            f"/api/v1/incidents/from-alert/{alert_id}"
        )

        assert response.status_code == 201

        incident = response.json()

        assert incident["status"] == "open"
        assert incident["severity"] == "high"

        linked_alerts = client.get(
            f"/api/v1/incidents/{incident['id']}/alerts"
        )

        assert linked_alerts.status_code == 200
        assert len(linked_alerts.json()) == 1
        assert linked_alerts.json()[0]["alert_id"] == alert_id

        # An alert cannot create a second incident.
        duplicate = client.post(
            f"/api/v1/incidents/from-alert/{alert_id}"
        )

        assert duplicate.status_code == 409


def test_incident_investigation_workflow():
    with TestClient(app) as client:
        create_response = client.post(
            "/api/v1/incidents/",
            json={
                "title": "Brute force investigation",
                "description": "Investigate repeated authentication failures.",
                "severity": "critical",
                "priority": "critical",
                "created_by": "test_analyst",
            },
        )

        assert create_response.status_code == 201
        incident_id = create_response.json()["id"]

        # Assign the incident.
        assign_response = client.patch(
            f"/api/v1/incidents/{incident_id}/assign",
            json={
                "assigned_to": "analyst_01",
                "performed_by": "team_lead",
            },
        )

        assert assign_response.status_code == 200
        assert assign_response.json()["assigned_to"] == "analyst_01"

        # Move the incident to investigation.
        status_response = client.patch(
            f"/api/v1/incidents/{incident_id}/status",
            json={
                "status": "investigating",
                "performed_by": "analyst_01",
            },
        )

        assert status_response.status_code == 200
        assert status_response.json()["status"] == "investigating"

        # Record an investigation note.
        note_response = client.post(
            f"/api/v1/incidents/{incident_id}/notes",
            json={
                "note": "Repeated failed authentication attempts confirmed.",
                "performed_by": "analyst_01",
            },
        )

        assert note_response.status_code == 201
        assert note_response.json()["action"] == "investigation_note"

        # Contain the incident.
        contained_response = client.patch(
            f"/api/v1/incidents/{incident_id}/status",
            json={
                "status": "contained",
                "performed_by": "analyst_01",
            },
        )

        assert contained_response.status_code == 200
        assert contained_response.json()["status"] == "contained"

        # Resolve the incident.
        resolved_response = client.patch(
            f"/api/v1/incidents/{incident_id}/status",
            json={
                "status": "resolved",
                "resolution": "Source account disabled and access secured.",
                "performed_by": "analyst_01",
            },
        )

        assert resolved_response.status_code == 200
        assert resolved_response.json()["status"] == "resolved"

        # Close the incident.
        closed_response = client.patch(
            f"/api/v1/incidents/{incident_id}/status",
            json={
                "status": "closed",
                "performed_by": "team_lead",
            },
        )

        assert closed_response.status_code == 200
        assert closed_response.json()["status"] == "closed"

        # Verify the activity timeline.
        activity_response = client.get(
            f"/api/v1/incidents/{incident_id}/activities"
        )

        assert activity_response.status_code == 200

        actions = [
            item["action"]
            for item in activity_response.json()
        ]

        assert "incident_created" in actions
        assert "incident_assigned" in actions
        assert "status_changed" in actions
        assert "investigation_note" in actions


def test_invalid_incident_status_transition():
    with TestClient(app) as client:
        create_response = client.post(
            "/api/v1/incidents/",
            json={
                "title": "Invalid transition test",
                "description": "Test invalid incident lifecycle transitions.",
                "severity": "medium",
                "priority": "medium",
            },
        )

        incident_id = create_response.json()["id"]

        # An open incident cannot jump directly to resolved.
        response = client.patch(
            f"/api/v1/incidents/{incident_id}/status",
            json={
                "status": "resolved",
                "resolution": "Attempted invalid transition.",
            },
        )

        assert response.status_code == 400