
from fastapi.testclient import TestClient

from app.main import app


def test_create_hunt():
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/hunts/",
            json={
                "hypothesis_type": "brute_force",
                "hypothesis": "Repeated failed logins against a privileged account",
                "description": "Investigate repeated authentication failures.",
                "threshold": 5,
                "time_window_hours": 24,
                "created_by": "test_analyst",
            },
        )

        assert response.status_code == 201

        data = response.json()
        assert data["hypothesis_type"] == "brute_force"
        assert data["status"] == "planned"
        assert data["created_by"] == "test_analyst"


def test_brute_force_hunt_workflow():
    with TestClient(app) as client:
        username = "hunt_test_account_2026"
        source_ip = "198.51.100.77"

        # Insert five actual security events through the API.
        for _ in range(5):
            event_response = client.post(
                "/api/v1/events/",
                json={
                    "event_type": "failed_login",
                    "source": "windows",
                    "hostname": "HUNT-TEST-01",
                    "username": username,
                    "source_ip": source_ip,
                    "severity": "medium",
                    "raw_log": "Authentication failed",
                },
            )
            assert event_response.status_code == 201

        # Create the investigation.
        hunt_response = client.post(
            "/api/v1/hunts/",
            json={
                "hypothesis_type": "brute_force",
                "hypothesis": "Repeated failed logins against test account",
                "description": "Investigate repeated failed logins from a test source.",
                "threshold": 5,
                "time_window_hours": 24,
                "created_by": "test_analyst",
            },
        )

        assert hunt_response.status_code == 201
        hunt_id = hunt_response.json()["id"]

        # Execute the hunt against stored events.
        execute_response = client.post(
            f"/api/v1/hunts/{hunt_id}/execute"
        )

        assert execute_response.status_code == 200

        result = execute_response.json()
        assert result["events_matched"] >= 5
        assert result["total_evidence"] >= 5
        assert result["status"] == "running"

        # Verify evidence retrieval.
        evidence_response = client.get(
            f"/api/v1/hunts/{hunt_id}/evidence"
        )

        assert evidence_response.status_code == 200

        evidence = evidence_response.json()
        event_evidence = [
            item for item in evidence
            if item["evidence_type"] == "security_event"
        ]

        assert len(event_evidence) >= 5

        # Complete the investigation.
        complete_response = client.post(
            f"/api/v1/hunts/{hunt_id}/complete",
            json={
                "conclusion": "Confirmed repeated failed login activity in test telemetry."
            },
        )

        assert complete_response.status_code == 200
        assert complete_response.json()["status"] == "completed"


def test_hunt_not_found():
    with TestClient(app) as client:
        response = client.get("/api/v1/hunts/999999")

        assert response.status_code == 404


def test_suspicious_powershell_hunt():
    with TestClient(app) as client:
        event_response = client.post(
            "/api/v1/events/",
            json={
                "event_type": "process_creation",
                "source": "windows",
                "hostname": "HUNT-PS-01",
                "username": "hunt_analyst",
                "source_ip": "198.51.100.88",
                "severity": "high",
                "raw_log": "powershell.exe -EncodedCommand SQBFAFgA",
            },
        )

        assert event_response.status_code == 201

        hunt_response = client.post(
            "/api/v1/hunts/",
            json={
                "hypothesis_type": "suspicious_powershell",
                "hypothesis": "Investigate encoded PowerShell execution",
                "description": "Search for suspicious encoded PowerShell commands.",
                "time_window_hours": 24,
                "created_by": "test_analyst",
            },
        )

        assert hunt_response.status_code == 201

        hunt_id = hunt_response.json()["id"]

        execute_response = client.post(
            f"/api/v1/hunts/{hunt_id}/execute"
        )

        assert execute_response.status_code == 200
        assert execute_response.json()["events_matched"] >= 1
