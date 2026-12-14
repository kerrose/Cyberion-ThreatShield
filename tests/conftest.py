
import pytest

from app.database.base import Base
from app.database.session import engine
from app.models.event import SecurityEvent
from app.models.alert import SecurityAlert


@pytest.fixture(scope="session", autouse=True)
def create_database_tables():
    """Create all database tables before the test suite runs."""

    Base.metadata.create_all(bind=engine)

    yield
