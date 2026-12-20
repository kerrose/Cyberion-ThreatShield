

MITRE_CATALOGUE_VERSION = "1.0"

MITRE_TECHNIQUES = [
    {
        "technique_id": "T1110",
        "technique_name": "Brute Force",
        "tactic": "Credential Access",
        "description": "Adversaries may use brute force techniques to gain access to accounts.",
    },
    {
        "technique_id": "T1059.001",
        "technique_name": "PowerShell",
        "tactic": "Execution",
        "description": "Adversaries may abuse PowerShell for command execution.",
    },
    {
        "technique_id": "T1003",
        "technique_name": "OS Credential Dumping",
        "tactic": "Credential Access",
        "description": "Adversaries may attempt to obtain credential material.",
    },
    {
        "technique_id": "T1071",
        "technique_name": "Application Layer Protocol",
        "tactic": "Command and Control",
        "description": "Adversaries may communicate using application layer protocols.",
    },
    {
        "technique_id": "T1041",
        "technique_name": "Exfiltration Over C2 Channel",
        "tactic": "Exfiltration",
        "description": "Adversaries may exfiltrate data over an existing command and control channel.",
    },
    {
        "technique_id": "T1566",
        "technique_name": "Phishing",
        "tactic": "Initial Access",
        "description": "Adversaries may use phishing to gain initial access.",
    },
]


def get_technique(technique_id: str):
    for technique in MITRE_TECHNIQUES:
        if technique["technique_id"] == technique_id:
            return technique

    return None
