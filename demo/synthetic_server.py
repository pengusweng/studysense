"""FastAPI demonstration with a pinned synthetic input file and fitted research model."""
from __future__ import annotations

import hashlib
from pathlib import Path

from fastapi import FastAPI, Request

from api.main import create_app
from api.settings import Settings

ROOT = Path(__file__).resolve().parents[1]
SYNTHETIC_CSV = ROOT / "demo/data/synthetic_daily_features.csv"
MODEL_PATH = ROOT / "models/studysense_profile_classifier.joblib"
MODEL_SHA256 = "86045b9fdbd5f9f2b0ab0ecd6816c430d10245d1665ad095844282d2d40f08c5"
CSV_SHA256 = "bae19f4ef68cc559635eed74c32b12015973d95ed049aee5b8d6f02a73d3a641"
MODE = "SYNTHETIC_ONLY_PRIVACY_SAFE"


def verify_demo_inputs() -> None:
    if not MODEL_PATH.is_file() or hashlib.sha256(MODEL_PATH.read_bytes()).hexdigest() != MODEL_SHA256:
        raise RuntimeError("Place the approved fitted research model in models/studysense_profile_classifier.joblib.")
    # Normalize checkout line endings so the same fixture works on Windows and Unix.
    if not SYNTHETIC_CSV.is_file() or hashlib.sha256(SYNTHETIC_CSV.read_bytes().replace(b"\r\n", b"\n")).hexdigest() != CSV_SHA256:
        raise RuntimeError("The checked-in synthetic feature fixture is missing or differs from the approved fixture.")


def get_synthetic_app() -> FastAPI:
    verify_demo_inputs()
    app = create_app(Settings(
        model_path=MODEL_PATH,
        features_csv=SYNTHETIC_CSV,
        events_db=ROOT / "demo/data/unused_events.sqlite3",
        database_url=None,
        cors_origins=(),
    ))

    @app.middleware("http")
    async def label_synthetic_response(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Demonstration-Mode"] = MODE
        response.headers["X-Research-Data-Exposed"] = "NONE"
        return response

    @app.get("/demo/provenance")
    def demo_provenance():
        return {
            "demonstration_mode": MODE,
            "features_source": "demo/data/synthetic_daily_features.csv",
            "actual_participant_records_loaded": 0,
            "synthetic_profiles": list(app.state.store.days()),
            "historical_access": "BLOCKED_HTTP_404",
            "event_collection": "DISABLED_HTTP_403",
            "student_academic_support": "ACTIVE_STUDENT_DIRECTED",
        }

    return app
