"""Shared fixtures for DataGuard-QA tests."""
import pytest
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'src'))

from source.seed_data import seed_database, seed_csv_files, seed_dashboard_json

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
SEED_DIR = DATA_DIR / "seed"
SOURCE_DIR = DATA_DIR / "source_data"
ETL_DIR = DATA_DIR / "etl_data"
DASHBOARD_DIR = DATA_DIR / "dashboard_data"
REPORTS_DIR = BASE_DIR / "reports"

DB_PATH = SEED_DIR / "source.db"


@pytest.fixture(scope="session", autouse=True)
def setup_data():
    """Seed test data once per test session."""
    for d in [SEED_DIR, SOURCE_DIR, ETL_DIR, DASHBOARD_DIR, REPORTS_DIR]:
        d.mkdir(parents=True, exist_ok=True)

    os.environ['DATABASE_URL'] = f"sqlite:///{DB_PATH}"

    seed_database()
    seed_csv_files()
    seed_dashboard_json()

    yield

    print(f"\nData seeded. DB: {DB_PATH}")


@pytest.fixture
def db_path() -> str:
    return str(DB_PATH)


@pytest.fixture
def source_dir() -> Path:
    return SOURCE_DIR


@pytest.fixture
def etl_dir() -> Path:
    return ETL_DIR


@pytest.fixture
def dashboard_dir() -> Path:
    return DASHBOARD_DIR


@pytest.fixture
def reports_dir() -> Path:
    return REPORTS_DIR
