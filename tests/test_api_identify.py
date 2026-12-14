import pytest
from fastapi.testclient import TestClient

from fretless.api import app

client = TestClient(app)


def test_identify_scales_returns_ranked_matches_and_neck_data() -> None:
    response = client.post(
        "/api/scales/identify",
        json={
            "pitches": [96, 100, 103, 106, 110, 114, 117],
            "tuning": "cc",
            "category": "all",
            "ordered": False,
            "limit": 5,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert len(body["input_notes"]) == 7
    assert len(body["matches"]) == 5

    top = body["matches"][0]
    assert top["scale_id"] == "rast"
    assert top["name"] == "Rast"
    assert top["arabic_name"] == "راست"
    assert top["category"] == "maqam"
    assert top["maqam_id"] == "rast"
    assert top["root"] == 0
    assert top["root_name"] == {"pitch_class": 0, "letter": "C", "alter": 0}
    assert top["confidence"] >= 85
    assert len(top["matched_notes"]) == 7
    assert top["outside_notes"] == []
    assert top["missing_notes"] == []
    assert len(top["degrees"]) == 7
    assert len(top["locations"]) > 0
    assert len(top["playback"]) == 8


def test_identify_scales_with_western_filter_and_outside_notes() -> None:
    # A Minor Pentatonic + passing F# (pitch 108)
    response = client.post(
        "/api/scales/identify",
        json={
            "pitches": [66, 72, 76, 80, 86, 66],
            "tuning": "ff",
            "category": "western",
            "ordered": True,
            "limit": 4,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert all(m["category"] == "western" for m in body["matches"])
    top = body["matches"][0]
    assert top["scale_id"] == "minor_pentatonic"
    assert top["root"] == 18
    assert len(top["degrees"]) == 5
    assert len(top["playback"]) == 6


def test_identify_scales_unknown_tuning_returns_404() -> None:
    response = client.post(
        "/api/scales/identify",
        json={"pitches": [96, 100, 104], "tuning": "nonexistent"},
    )
    assert response.status_code == 404


@pytest.mark.parametrize(
    "bad",
    [
        {"pitches": []},
        {"pitches": [-1, 96]},
        {"pitches": [96, 241]},
        {"pitches": [96], "limit": 0},
        {"pitches": [96], "limit": 21},
        {"pitches": [96], "category": "invalid"},
    ],
)
def test_identify_scales_invalid_payloads_return_422(bad: dict) -> None:
    response = client.post("/api/scales/identify", json=bad)
    assert response.status_code == 422
