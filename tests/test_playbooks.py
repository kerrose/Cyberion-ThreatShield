
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app


def create_test_incident(client):
    response = client.post(
        "/api/v1/incidents/",
        json={
            "title": f"Playbook test incident {uuid4()}",
            "description": "Incident created for playbook execution testing.",
            "severity": "high",
            "priority": "high",
            "created_by": "playbook_test_analyst",
        },
    )

    assert response.status_code == 201
    return response.json()["id"]


def test_list_playbooks():
    with TestClient(app) as client:
        response = client.get("/api/v1/playbooks/")

        assert response.status_code == 200

        playbooks = response.json()

        assert len(playbooks) == 4

        playbook_ids = {
            playbook["id"] for playbook in playbooks
        }

        assert playbook_ids == {
            "PB-AUTH-001",
            "PB-WIN-001",
            "PB-ACC-001",
            "PB-MAL-001",
        }


def test_get_playbook_details():
    with TestClient(app) as client:
        response = client.get(
            "/api/v1/playbooks/PB-AUTH-001"
        )

        assert response.status_code == 200

        data = response.json()

        assert data["name"] == "Brute Force Response"
        assert len(data["steps"]) == 5
        assert data["steps"][0]["step_number"] == 1


def test_unknown_playbook_not_found():
    with TestClient(app) as client:
        response = client.get(
            "/api/v1/playbooks/UNKNOWN-001"
        )

        assert response.status_code == 404


def test_execute_playbook():
    with TestClient(app) as client:
        incident_id = create_test_incident(client)

        response = client.post(
            f"/api/v1/incidents/{incident_id}/playbooks/"
            "PB-AUTH-001/execute",
            json={
                "performed_by": "analyst_01",
            },
        )

        assert response.status_code == 201

        data = response.json()

        assert data["incident_id"] == incident_id
        assert data["playbook_id"] == "PB-AUTH-001"
        assert data["status"] == "in_progress"
        assert data["started_by"] == "analyst_01"
        assert len(data["steps"]) == 5

        assert all(
            step["status"] == "pending"
            for step in data["steps"]
        )


def test_playbook_step_update_workflow():
    with TestClient(app) as client:
        incident_id = create_test_incident(client)

        execution_response = client.post(
            f"/api/v1/incidents/{incident_id}/playbooks/"
            "PB-WIN-001/execute",
            json={
                "performed_by": "analyst_02",
            },
        )

        assert execution_response.status_code == 201

        execution = execution_response.json()
        execution_id = execution["id"]
        first_step = execution["steps"][0]
        step_id = first_step["id"]

        # Move the step into progress.
        progress_response = client.patch(
            f"/api/v1/playbook-executions/{execution_id}/"
            f"steps/{step_id}",
            json={
                "status": "in_progress",
                "notes": "Initial investigation started.",
                "performed_by": "analyst_02",
            },
        )

        assert progress_response.status_code == 200

        updated_step = progress_response.json()["steps"][0]

        assert updated_step["status"] == "in_progress"
        assert updated_step["notes"] == "Initial investigation started."
        assert updated_step["performed_by"] == "analyst_02"
        assert updated_step["started_at"] is not None

        # Complete the step.
        complete_response = client.patch(
            f"/api/v1/playbook-executions/{execution_id}/"
            f"steps/{step_id}",
            json={
                "status": "completed",
                "notes": "Investigation completed.",
                "performed_by": "analyst_02",
            },
        )

        assert complete_response.status_code == 200

        completed_step = complete_response.json()["steps"][0]

        assert completed_step["status"] == "completed"
        assert completed_step["completed_at"] is not None


def test_invalid_step_transition():
    with TestClient(app) as client:
        incident_id = create_test_incident(client)

        execution_response = client.post(
            f"/api/v1/incidents/{incident_id}/playbooks/"
            "PB-AUTH-001/execute",
            json={},
        )

        execution_id = execution_response.json()["id"]
        step_id = execution_response.json()["steps"][0]["id"]

        # A pending step cannot jump directly back to pending.
        response = client.patch(
            f"/api/v1/playbook-executions/{execution_id}/"
            f"steps/{step_id}",
            json={
                "status": "pending",
            },
        )

        assert response.status_code == 400


def test_playbook_execution_completion():
    with TestClient(app) as client:
        incident_id = create_test_incident(client)

        execution_response = client.post(
            f"/api/v1/incidents/{incident_id}/playbooks/"
            "PB-MAL-001/execute",
            json={},
        )

        assert execution_response.status_code == 201

        execution = execution_response.json()
        execution_id = execution["id"]

        for index, step in enumerate(execution["steps"]):
            final_status = (
                "completed" if index < 4 else "skipped"
            )

            response = client.patch(
                f"/api/v1/playbook-executions/{execution_id}/"
                f"steps/{step['id']}",
                json={
                    "status": final_status,
                    "notes": f"Test result for step {index + 1}.",
                    "performed_by": "analyst_03",
                },
            )

            assert response.status_code == 200

        final_response = client.get(
            f"/api/v1/playbook-executions/{execution_id}"
        )

        assert final_response.status_code == 200

        final_data = final_response.json()

        assert final_data["status"] == "completed"
        assert final_data["completed_at"] is not None

        assert all(
            step["status"] in {"completed", "skipped"}
            for step in final_data["steps"]
        )


def test_playbook_activity_logging():
    with TestClient(app) as client:
        incident_id = create_test_incident(client)

        execution_response = client.post(
            f"/api/v1/incidents/{incident_id}/playbooks/"
            "PB-AUTH-001/execute",
            json={
                "performed_by": "analyst_04",
            },
        )

        execution_id = execution_response.json()["id"]
        step_id = execution_response.json()["steps"][0]["id"]

        client.patch(
            f"/api/v1/playbook-executions/{execution_id}/"
            f"steps/{step_id}",
            json={
                "status": "in_progress",
                "performed_by": "analyst_04",
            },
        )

        activity_response = client.get(
            f"/api/v1/incidents/{incident_id}/activities"
        )

        assert activity_response.status_code == 200

        actions = [
            item["action"]
            for item in activity_response.json()
        ]

        assert "incident_created" in actions
        assert "playbook_started" in actions
        assert "playbook_step_updated" in actions


def test_closed_incident_cannot_execute_playbook():
    with TestClient(app) as client:
        incident_id = create_test_incident(client)

        # Move incident through valid transitions to closed.
        for target_status, extra in [
            ("investigating", {}),
            ("resolved", {
                "resolution": "Test incident resolved successfully."
            }),
            ("closed", {}),
        ]:
            response = client.patch(
                f"/api/v1/incidents/{incident_id}/status",
                json={
                    "status": target_status,
                    **extra,
                    "performed_by": "analyst_05",
                },
            )

            assert response.status_code == 200

        response = client.post(
            f"/api/v1/incidents/{incident_id}/playbooks/"
            "PB-AUTH-001/execute",
            json={},
        )

        assert response.status_code == 400


def test_closed_incident_cannot_update_playbook_step():
    with TestClient(app) as client:
        incident_id = create_test_incident(client)

        execution_response = client.post(
            f"/api/v1/incidents/{incident_id}/playbooks/"
            "PB-AUTH-001/execute",
            json={},
        )

        execution = execution_response.json()
        execution_id = execution["id"]
        step_id = execution["steps"][0]["id"]

        for target_status, extra in [
            ("investigating", {}),
            ("resolved", {
                "resolution": "Test incident resolved successfully."
            }),
            ("closed", {}),
        ]:
            response = client.patch(
                f"/api/v1/incidents/{incident_id}/status",
                json={
                    "status": target_status,
                    **extra,
                },
            )

            assert response.status_code == 200

        response = client.patch(
            f"/api/v1/playbook-executions/{execution_id}/"
            f"steps/{step_id}",
            json={
                "status": "in_progress",
            },
        )

        assert response.status_code == 400
