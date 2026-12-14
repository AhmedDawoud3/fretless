import pytest
from hypothesis import given
from hypothesis import strategies as st

from fretless.pitch import STEPS_PER_OCTAVE
from fretless.scale_catalog import ScaleFilter, definition_pitch_classes
from fretless.scale_identify import identify_scales

pitches_list = st.lists(st.integers(min_value=0, max_value=240), min_size=1, max_size=24)
filters = st.sampled_from(["all", "maqam", "western"])
ordered_flags = st.booleans()


@pytest.mark.parametrize(
    ("pitches", "expected_id", "expected_root"),
    [
        # C Rast: C D Ed F G Ad Bd
        ([96, 100, 103, 106, 110, 114, 117], "rast", 0),
        # D Bayati: D Ed F G A Bb C
        ([52, 55, 58, 62, 66, 68, 72], "bayati", 4),
        # D Hijaz: D Eb F# G A Bb C
        ([52, 54, 60, 62, 66, 68, 72], "hijaz", 4),
        # Ed Sikah: Ed F G A Bd C D
        ([79, 82, 86, 90, 93, 96, 100], "sikah", 7),
        # A Harmonic Minor: A B C D E F G#
        ([66, 70, 72, 76, 80, 82, 88], "harmonic_minor", 18),
    ],
)
def test_exact_scale_identification(
    pitches: list[int], expected_id: str, expected_root: int
) -> None:
    matches = identify_scales(pitches, limit=5)
    assert matches
    assert matches[0].scale.id == expected_id
    assert matches[0].root == expected_root
    assert matches[0].outside_pcs == ()
    assert matches[0].missing_pcs == ()
    assert matches[0].confidence >= 85


def test_western_dorian_and_pentatonic_matching() -> None:
    # D Dorian ordered ending on D: D E F G A B C D
    dorian_pitches = [76, 80, 82, 86, 90, 94, 96, 76]
    dorian_matches = identify_scales(dorian_pitches, category="all", ordered=True, limit=5)
    assert dorian_matches[0].scale.id == "dorian"
    assert dorian_matches[0].root == 4

    # A Minor Pentatonic ordered ending on A: A C D E G A
    pent_pitches = [66, 72, 76, 80, 86, 66]
    pent_matches = identify_scales(pent_pitches, category="western", ordered=True, limit=5)
    assert pent_matches[0].scale.id == "minor_pentatonic"
    assert pent_matches[0].root == 18


def test_category_filter_scopes_candidates_and_roots() -> None:
    # C major scale notes: C D E F G A B
    c_major = [96, 100, 104, 106, 110, 114, 118]
    maqam_only = identify_scales(c_major, category="maqam", ordered=True, limit=8)
    assert maqam_only
    assert all(m.scale.category == "maqam" for m in maqam_only)
    assert maqam_only[0].scale.id == "ajam"
    assert maqam_only[0].root == 0

    western_only = identify_scales(c_major, category="western", ordered=True, limit=8)
    assert western_only
    assert all(m.scale.category == "western" for m in western_only)
    assert all(m.root % 2 == 0 for m in western_only)
    assert western_only[0].scale.id == "major"
    assert western_only[0].scale.maqam_id == "ajam"
    assert western_only[0].root == 0


def test_passing_note_still_finds_parent_maqam() -> None:
    # C Rast + passing F# (pitch 108 -> pc 12)
    with_passing = [96, 100, 103, 106, 108, 110, 114, 117, 96]
    matches = identify_scales(with_passing, ordered=True, limit=5)
    assert matches[0].scale.id == "rast"
    assert matches[0].root == 0
    assert matches[0].outside_pcs == (12,)
    assert len(matches[0].matched_pcs) == 7


def test_ordered_cadence_disambiguates_relative_modes() -> None:
    # Same 7 notes as C major / A natural minor, but starting, repeating, and ending on A (18)
    a_minor_phrase = [66, 70, 72, 76, 80, 82, 86, 66]
    matches = identify_scales(a_minor_phrase, category="all", ordered=True, limit=5)
    assert matches[0].scale.id == "nahawand"
    assert matches[0].root == 18


def test_empty_or_zero_limit_returns_empty() -> None:
    assert identify_scales(()) == ()
    assert identify_scales([96, 100, 104], limit=0) == ()


@given(pitches_list, filters, ordered_flags)
def test_identify_scales_invariants(
    pitches: list[int], category: ScaleFilter, ordered: bool
) -> None:
    matches = identify_scales(pitches, category=category, ordered=ordered, limit=8)
    assert len(matches) <= 8
    assert matches == identify_scales(pitches, category=category, ordered=ordered, limit=8)

    unique_input = {p % STEPS_PER_OCTAVE for p in pitches}
    for match in matches:
        assert 1 <= match.confidence <= 99
        matched = set(match.matched_pcs)
        outside = set(match.outside_pcs)
        missing = set(match.missing_pcs)
        scale_pcs = set(definition_pitch_classes(match.scale, match.root))

        assert matched.isdisjoint(outside)
        assert matched | outside == unique_input
        assert matched.isdisjoint(missing)
        assert matched | missing == scale_pcs
        assert len(matched) * 2 >= len(unique_input)
        if match.scale.category == "western":
            assert match.root % 2 == 0
