
from fastapi.testclient import TestClient

from app.main import app


def test_coverage_summary():
    with TestClient(app) as client:
        response = client.get("/api/v1/coverage/")

        assert response.status_code == 200

        data = response.json()

        assert data["total_techniques"] == 6
        assert data["covered_techniques"] == 2
        assert data["uncovered_techniques"] == 4
        assert data["coverage_percentage"] == 33.33


def test_detection_mappings():
    with TestClient(app) as client:
        response = client.get("/api/v1/coverage/mappings")

        assert response.status_code == 200

        data = response.json()

        assert data["total_mappings"] == 2

        technique_ids = [
            item["technique_id"]
            for item in data["mappings"]
        ]

        assert "T1110" in technique_ids
        assert "T1059.001" in technique_ids


def test_coverage_gaps():
    with TestClient(app) as client:
        response = client.get("/api/v1/coverage/gaps")

        assert response.status_code == 200

        data = response.json()

        assert data["total_gaps"] == 4

        gap_ids = [
            item["technique_id"]
            for item in data["uncovered_techniques"]
        ]

        assert "T1003" in gap_ids
        assert "T1071" in gap_ids
        assert "T1041" in gap_ids
        assert "T1566" in gap_ids
