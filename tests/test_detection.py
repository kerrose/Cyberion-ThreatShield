
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_suspicious_powershell_detection():
    payload = {
        "event_type": "process_creation",
        "source": "windows",
        "hostname": "WORKSTATION-02",
        "username": "analyst",
        "source_ip": "192.168.1.70",
        "severity": "medium",
        "raw_log": "powershell.exe -enc SQBFAFgA"
    }

    event_response = client.post(
        "/api/v1/events/",
        json=payload,
    )

    assert event_response.status_code == 201

    detection_response = client.post(
        "/api/v1/detections/run"
    )

    assert detection_response.status_code == 200

    alerts_response = client.get("/api/v1/alerts/")

    assert alerts_response.status_code == 200

    assert any(
        alert["rule_id"] == "DET-WIN-001"
        for alert in alerts_response.json()
    )


def test_brute_force_detection():
    username = "cyberion_test_user"
    source_ip = "192.0.2.55"

    for _ in range(5):
        response = client.post(
            "/api/v1/events/",
            json={
                "event_type": "failed_login",
                "source": "windows",
                "hostname": "AUTH-SERVER-01",
                "username": username,
                "source_ip": source_ip,
                "severity": "medium",
                "raw_log": "Authentication failed"
            },
        )

        assert response.status_code == 201

    detection_response = client.post(
        "/api/v1/detections/run"
    )

    assert detection_response.status_code == 200

    alerts = client.get("/api/v1/alerts/").json()

    assert any(
        alert["rule_id"] == "DET-AUTH-001"
        and alert["username"] == username
        and alert["source_ip"] == source_ip
        for alert in alerts
    )


def test_detection_is_idempotent():
    first = client.post("/api/v1/detections/run")
    second = client.post("/api/v1/detections/run")

    assert first.status_code == 200
    assert second.status_code == 200

    assert second.json()["alerts_created"] == 0
