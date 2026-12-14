
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from app.api.events import router as events_router
from app.api.detections import router as detections_router

from app.database.base import Base
from app.database.session import engine

# Register database models before creating tables.
from app.models.event import SecurityEvent  # noqa: F401
from app.models.alert import SecurityAlert  # noqa: F401


@asynccontextmanager
async def lifespan(app: FastAPI):
    Path("data").mkdir(exist_ok=True)
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="Cyberion ThreatShield",
    description="Detection Engineering and Threat Hunting Platform",
    version="0.2.0",
    lifespan=lifespan,
)


@app.get("/", tags=["System"])
def root():
    return {
        "project": "Cyberion ThreatShield",
        "status": "running",
        "version": "0.2.0",
    }


@app.get("/health", tags=["System"])
def health():
    return {
        "status": "healthy",
        "service": "Cyberion ThreatShield",
    }


app.include_router(events_router)
app.include_router(detections_router)
