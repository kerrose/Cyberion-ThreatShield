
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from app.api.events import router as events_router
from app.api.detections import router as detections_router
from app.api.hunts import router as hunts_router
from app.api.incidents import router as incidents_router
from app.api.coverage import router as coverage_router
from app.api.playbooks import router as playbooks_router
from app.api.analytics import router as analytics_router

from app.database.base import Base
from app.database.session import engine

from app.models import (
    SecurityEvent,
    SecurityAlert,
    ThreatHunt,
    HuntEvidence,
    Incident,
    IncidentAlert,
    IncidentActivity,
    PlaybookExecution,
    PlaybookStepExecution,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Path("data").mkdir(exist_ok=True)
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="Cyberion ThreatShield",
    description="Detection Engineering and Threat Hunting Platform",
    version="0.7.0",
    lifespan=lifespan,
)


@app.get("/", tags=["System"])
def root():
    return {
        "project": "Cyberion ThreatShield",
        "status": "running",
        "version": "0.7.0",
    }


@app.get("/health", tags=["System"])
def health():
    return {
        "status": "healthy",
        "service": "Cyberion ThreatShield",
    }


app.include_router(events_router)
app.include_router(detections_router)
app.include_router(hunts_router)
app.include_router(incidents_router)
app.include_router(coverage_router)
app.include_router(playbooks_router)
app.include_router(analytics_router)
