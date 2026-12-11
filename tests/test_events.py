from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_root_endpoint():
    response = client.get("/")

    assert response.status_code == 200
    assert response.json()["project"] == "Cyberion ThreatShield"


def test_health_endpoint():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_create_security_event():
    payload = {
        "event_type": "failed_login",
        "source": "windows",
        "hostname": "WORKSTATION-01",
        "username": "testuser",
        "source_ip": "192.168.1.20",
        "severity": "medium",
        "raw_log": "Five failed login attempts detected"
    }

    response = client.post("/api/v1/events/", json=payload)

    assert response.status_code == 201

    result = response.json()

    assert result["event_type"] == "failed_login"
    assert result["hostname"] == "WORKSTATION-01"
    assert result["severity"] == "medium"
    assert "id" in result


def test_retrieve_security_events():
    response = client.get("/api/v1/events/")

    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_event_not_found():
    response = client.get("/api/v1/events/999999")

    assert response.status_code == 404


def test_invalid_severity_rejected():
    payload = {
        "event_type": "failed_login",
        "source": "windows",
        "hostname": "WORKSTATION-01",
        "severity": "extreme"
    }

    response = client.post("/api/v1/events/", json=payload)

    assert response.status_code == 422