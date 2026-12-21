
from app.detection.engine import load_rules
from app.mitre.catalogue import MITRE_TECHNIQUES


def get_detection_mappings():
    """Map YAML detection rules to the curated MITRE catalogue."""

    catalogue = {
        item["technique_id"]: item
        for item in MITRE_TECHNIQUES
    }

    mappings = []

    for rule in load_rules():
        mitre = rule.get("mitre", {})
        technique_id = mitre.get("technique")

        if not technique_id:
            continue

        technique = catalogue.get(technique_id)

        mappings.append({
            "rule_id": rule["id"],
            "rule_name": rule["name"],
            "technique_id": technique_id,
            "technique_name": (
                technique["technique_name"]
                if technique
                else mitre.get("technique_name", "Unknown")
            ),
            "tactic": (
                technique["tactic"]
                if technique
                else mitre.get("tactic", "Unknown")
            ),
            "catalogue_match": technique is not None,
            "severity": rule.get("severity", "medium"),
        })

    return mappings
