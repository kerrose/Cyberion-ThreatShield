
from fastapi import APIRouter

from app.mitre.coverage import calculate_coverage
from app.mitre.mapper import get_detection_mappings

router = APIRouter(
    prefix="/api/v1/coverage",
    tags=["MITRE ATT&CK Coverage"],
)


@router.get("/")
def get_coverage():
    return calculate_coverage()


@router.get("/mappings")
def get_mappings():
    return {
        "total_mappings": len(get_detection_mappings()),
        "mappings": get_detection_mappings(),
    }


@router.get("/gaps")
def get_coverage_gaps():
    coverage = calculate_coverage()

    gaps = [
        technique
        for technique in coverage["techniques"]
        if technique["coverage_status"] == "uncovered"
    ]

    return {
        "total_gaps": len(gaps),
        "uncovered_techniques": gaps,
    }
