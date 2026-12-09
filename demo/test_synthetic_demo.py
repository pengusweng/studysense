"""Check the live synthetic server, including the same-origin Next.js proxy."""
from __future__ import annotations

import httpx
import pytest

API = "http://127.0.0.1:8105"
PROXY = "http://127.0.0.1:3105/api"
DAYS = {"901": ["2026-11-24"], "902": ["2026-11-25"], "903": ["2026-11-26"], "904": ["2026-11-27"]}
MODE = "SYNTHETIC_ONLY_PRIVACY_SAFE"
NO_ESTIMATE = {"kind": "unavailable", "reason": "none"}


@pytest.mark.parametrize("base", [API, PROXY], ids=["backend", "next-proxy"])
def test_catalog_and_provenance(base):
    health = httpx.get(f"{base}/health")
    assert health.status_code == 200
    assert health.json() == {
        "status": "ok", "model_version": "1.0.0-79cbcbe67dcf", "contract_version": "1.0.0", "days": 4,
    }
    catalog = httpx.get(f"{base}/demo/days")
    assert catalog.status_code == 200
    assert catalog.json() == DAYS
    provenance = httpx.get(f"{base}/demo/provenance")
    assert provenance.status_code == 200
    assert provenance.json()["synthetic_profiles"] == [901, 902, 903, 904]
    assert provenance.json()["actual_participant_records_loaded"] == 0
    assert provenance.headers["X-Demonstration-Mode"] == MODE


@pytest.mark.parametrize("participant", DAYS)
def test_fitted_model_defers(participant):
    date, = DAYS[participant]
    response = httpx.get(f"{API}/predictions/{participant}/{date}")
    assert response.status_code == 200
    assert response.headers["X-Demonstration-Mode"] == MODE
    prediction = response.json()
    assert prediction["model_version"] == "1.0.0-79cbcbe67dcf"
    assert prediction["is_uncertain"]
    assert prediction["fallback_recommendation"] == "clarify_or_defer"
    if participant == "904":
        assert prediction["evidence_status"] == "missing_evidence"
        assert prediction["predicted_profile"] is None
        assert len(prediction["missing_features"]) == 9
    else:
        assert prediction["evidence_status"] == "uncertain"
        assert prediction["predicted_profile"] in {"LSLA", "LSHA", "HSLA", "HSHA"}


@pytest.mark.parametrize("base", [API, PROXY], ids=["backend", "next-proxy"])
def test_historical_and_unknown_records_have_no_fallback(base):
    with httpx.Client(base_url=base) as client:
        for participant, date in [*((n, "2025-02-24") for n in range(1, 36)), (901, "2025-02-24"),
                                  (904, "2026-11-26"), (900, "2026-11-24"), (905, "2026-11-24")]:
            result = client.get(f"predictions/{participant}/{date}")
            assert result.status_code == 404
            assert "predicted_profile" not in result.json()


def test_research_event_collection_is_disabled():
    result = httpx.post(f"{PROXY}/events", json={
        "visit_id": "00000000-0000-0000-0000-000000000000", "kind": "check_in",
        "participant": 901, "date": "2026-11-24", "check_in": "focused",
    })
    assert result.status_code == 403
    assert "disabled" in result.json()["detail"]


@pytest.mark.parametrize(("inputs", "expected"), [
    ({"check_in": "focused"}, {"kind": "silent", "reason": "flow"}),
    ({"check_in": "unasked"}, {"kind": "silent", "reason": "abstain"}),
    ({"check_in": "skipped"}, {"kind": "silent", "reason": "declined"}),
    ({"check_in": "focused", "academic_need": "remember"}, {"kind": "support", "category": "remember"}),
    ({"check_in": "unasked", "academic_need": "organize", "correction": "fine"}, {"kind": "silent", "reason": "flow"}),
    ({"check_in": "swamped", "correction": "organize"}, {"kind": "support", "category": "organize"}),
])
def test_current_needs_and_choices_govern_response(inputs, expected):
    response = httpx.post(f"{PROXY}/response", json={"estimate": NO_ESTIMATE, "history": [], **inputs})
    assert response.status_code == 200
    assert response.json() == expected
