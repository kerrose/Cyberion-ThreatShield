
PLAYBOOKS = {
    "PB-AUTH-001": {
        "id": "PB-AUTH-001",
        "name": "Brute Force Response",
        "description": (
            "Investigation and response procedure for repeated "
            "failed authentication attempts and suspected brute-force attacks."
        ),
        "trigger": "Repeated failed login attempts or DET-AUTH-001 alert.",
        "steps": [
            {
                "title": "Validate the authentication alert",
                "description": (
                    "Review the alert details, timestamps, affected account, "
                    "source information, and associated security events."
                ),
            },
            {
                "title": "Identify the attack source",
                "description": (
                    "Investigate source IP addresses, hostnames, geographic "
                    "indicators, and authentication patterns."
                ),
            },
            {
                "title": "Assess account exposure",
                "description": (
                    "Check whether authentication attempts were followed by "
                    "successful logins or other suspicious account activity."
                ),
            },
            {
                "title": "Contain the suspected activity",
                "description": (
                    "Document recommended containment actions. Account "
                    "lockout or access restrictions require authorized action."
                ),
            },
            {
                "title": "Verify containment and document findings",
                "description": (
                    "Review subsequent authentication events and record "
                    "investigation findings and recommended improvements."
                ),
            },
        ],
    },

    "PB-WIN-001": {
        "id": "PB-WIN-001",
        "name": "Suspicious PowerShell Response",
        "description": (
            "Investigation procedure for suspicious PowerShell execution "
            "and potential command-based attacks."
        ),
        "trigger": "Suspicious PowerShell activity or DET-WIN-001 alert.",
        "steps": [
            {
                "title": "Validate the detection",
                "description": (
                    "Review the alert, command-line indicators, event "
                    "timestamps, affected host, and associated user."
                ),
            },
            {
                "title": "Investigate command execution",
                "description": (
                    "Examine available process events, command-line arguments, "
                    "parent processes, and execution context."
                ),
            },
            {
                "title": "Check for malicious indicators",
                "description": (
                    "Review scripts, encoded commands, suspicious URLs, "
                    "download activity, and related indicators."
                ),
            },
            {
                "title": "Assess host impact",
                "description": (
                    "Investigate related process activity, persistence "
                    "indicators, network connections, and other affected systems."
                ),
            },
            {
                "title": "Document findings and containment",
                "description": (
                    "Record evidence, recommended containment actions, "
                    "and any required follow-up investigation."
                ),
            },
        ],
    },

    "PB-ACC-001": {
        "id": "PB-ACC-001",
        "name": "Account Compromise Response",
        "description": (
            "Investigation procedure for suspected compromised user "
            "accounts and unauthorized access."
        ),
        "trigger": "Suspicious login activity or suspected credential compromise.",
        "steps": [
            {
                "title": "Validate the compromise indicator",
                "description": (
                    "Review authentication alerts, affected accounts, "
                    "timestamps, and supporting security events."
                ),
            },
            {
                "title": "Review account activity",
                "description": (
                    "Investigate login history, unusual access patterns, "
                    "privilege changes, and suspicious account operations."
                ),
            },
            {
                "title": "Identify potential lateral movement",
                "description": (
                    "Review available events for access to other hosts, "
                    "privilege escalation, and suspicious remote sessions."
                ),
            },
            {
                "title": "Recommend account containment",
                "description": (
                    "Document appropriate actions such as credential resets, "
                    "session revocation, and temporary access restrictions. "
                    "These actions require authorization."
                ),
            },
            {
                "title": "Verify account security",
                "description": (
                    "Review subsequent account activity and document "
                    "investigation findings and recovery recommendations."
                ),
            },
        ],
    },

    "PB-MAL-001": {
        "id": "PB-MAL-001",
        "name": "Malware Incident Response",
        "description": (
            "Investigation and containment procedure for suspected malware "
            "activity on monitored systems."
        ),
        "trigger": "Malware detection, suspicious executable activity, or related alert.",
        "steps": [
            {
                "title": "Validate the malware alert",
                "description": (
                    "Review the detection source, affected host, file details, "
                    "timestamps, and associated security events."
                ),
            },
            {
                "title": "Investigate the suspicious file",
                "description": (
                    "Collect available file metadata, hashes, file paths, "
                    "process information, and detection evidence."
                ),
            },
            {
                "title": "Assess system impact",
                "description": (
                    "Investigate related processes, persistence mechanisms, "
                    "network activity, and potentially affected systems."
                ),
            },
            {
                "title": "Document containment actions",
                "description": (
                    "Record recommended isolation, blocking, or quarantine "
                    "actions. Execution requires appropriate authorization."
                ),
            },
            {
                "title": "Verify recovery and document findings",
                "description": (
                    "Review follow-up security events, record investigation "
                    "results, and document recovery recommendations."
                ),
            },
        ],
    },
}


def list_playbooks() -> list[dict]:
    """Return all available playbook definitions."""
    return list(PLAYBOOKS.values())


def get_playbook(playbook_id: str) -> dict | None:
    """Return a playbook by ID, or None if it does not exist."""
    return PLAYBOOKS.get(playbook_id)
