
from collections import defaultdict

from app.mitre.catalogue import (
    MITRE_CATALOGUE_VERSION,
    MITRE_TECHNIQUES,
)
from app.mitre.mapper import get_detection_mappings


def calculate_coverage():
    """Calculate detection-rule mapping coverage."""

    mappings = get_detection_mappings()

    mapped_rules = defaultdict(list)

    for mapping in mappings:
        if mapping["catalogue_match"]:
            mapped_rules[mapping["technique_id"]].append(
                mapping["rule_id"]
            )

    results = []

    for technique in MITRE_TECHNIQUES:
        technique_id = technique["technique_id"]
        matching_rules = mapped_rules.get(technique_id, [])

        results.append({
            **technique,
            "coverage_status": (
                "covered" if matching_rules else "uncovered"
            ),
            "detection_rule_count": len(matching_rules),
            "detection_rules": matching_rules,
        })

    total = len(results)
    covered = sum(
        1 for item in results
        if item["coverage_status"] == "covered"
    )

    uncovered = total - covered

    return {
        "catalogue_version": MITRE_CATALOGUE_VERSION,
        "total_techniques": total,
        "covered_techniques": covered,
        "uncovered_techniques": uncovered,
        "coverage_percentage": round(
            (covered / total) * 100, 2
        ) if total else 0,
        "techniques": results,
    }
