import itertools

import pytest
from hypothesis import given
from hypothesis import strategies as st

from fretless.maqam import MAQAMAT
from fretless.pitch import LETTER_STEPS, STEPS_PER_OCTAVE
from fretless.scale_catalog import (
    ALL_SCALES,
    MAQAM_SCALES,
    WESTERN_SCALES,
    ScaleDefinition,
    definition_ascending_octave,
    definition_pitch_classes,
    scales_for_filter,
    spell_definition,
)

roots = st.integers(min_value=0, max_value=23)
lowest_pitches = st.integers(min_value=24, max_value=96)
all_scale_defs = st.sampled_from(list(ALL_SCALES + WESTERN_SCALES))


def test_filter_sets_contents_and_counts() -> None:
    maqams = scales_for_filter("maqam")
    assert len(maqams) == 8
    assert [s.id for s in maqams] == list(MAQAMAT)
    assert all(s.category == "maqam" and s.maqam_id == s.id for s in maqams)
    assert scales_for_filter("maqam") == MAQAM_SCALES

    all_scales = scales_for_filter("all")
    assert len(all_scales) == 14
    assert all_scales == ALL_SCALES
    assert len({s.intervals for s in all_scales}) == len(all_scales)

    western = scales_for_filter("western")
    assert len(western) == 10
    assert western == WESTERN_SCALES
    assert all(s.category == "western" and s.arabic_name == "" for s in western)
    western_ids = {s.id for s in western}
    assert {
        "major",
        "natural_minor",
        "phrygian",
        "phrygian_dominant",
        "dorian",
        "mixolydian",
        "lydian",
        "harmonic_minor",
        "major_pentatonic",
        "minor_pentatonic",
    } == western_ids
    linked = {s.id: s.maqam_id for s in western if s.maqam_id is not None}
    assert linked == {
        "major": "ajam",
        "natural_minor": "nahawand",
        "phrygian": "kurd",
        "phrygian_dominant": "hijaz",
    }


def test_overlapping_maqams_carry_western_aliases() -> None:
    by_id = {s.id: s for s in MAQAM_SCALES}
    assert by_id["ajam"].western_alias == "Major (Ionian)"
    assert by_id["nahawand"].western_alias == "Natural Minor (Aeolian)"
    assert by_id["kurd"].western_alias == "Phrygian"
    assert by_id["hijaz"].western_alias == "Phrygian Dominant"
    assert by_id["rast"].western_alias is None
    assert by_id["bayati"].western_alias is None
    assert by_id["saba"].western_alias is None
    assert by_id["sikah"].western_alias is None


def test_invalid_intervals_raise_value_error() -> None:
    with pytest.raises(ValueError, match="24"):
        ScaleDefinition("bad", "Bad", "", "western", (4, 4, 4, 4, 4, 4, 4), 0, "bad", None)
    with pytest.raises(ValueError, match="positive"):
        ScaleDefinition("bad0", "Bad", "", "western", (0, 4, 4, 4, 4, 4, 4), 0, "bad", None)


def test_pentatonic_spelling_uses_natural_notes() -> None:
    by_id = {s.id: s for s in WESTERN_SCALES}
    assert spell_definition(by_id["major_pentatonic"], 0) == (
        ("C", 0),
        ("D", 0),
        ("E", 0),
        ("G", 0),
        ("A", 0),
    )
    assert spell_definition(by_id["minor_pentatonic"], 18) == (
        ("A", 0),
        ("C", 0),
        ("D", 0),
        ("E", 0),
        ("G", 0),
    )


@given(all_scale_defs, roots, lowest_pitches)
def test_scale_definition_invariants(scale: ScaleDefinition, root: int, lowest: int) -> None:
    pcs = definition_pitch_classes(scale, root)
    assert len(pcs) == len(scale.intervals)
    assert pcs[0] == root
    assert len(set(pcs)) == len(pcs)
    assert all(0 <= pc < STEPS_PER_OCTAVE for pc in pcs)

    octave = definition_ascending_octave(scale, root, lowest)
    assert len(octave) == len(scale.intervals) + 1
    assert octave[0] >= lowest
    assert octave[0] % STEPS_PER_OCTAVE == root
    assert octave[-1] - octave[0] == STEPS_PER_OCTAVE
    assert all(b > a for a, b in itertools.pairwise(octave))

    spelled = spell_definition(scale, root)
    assert len(spelled) == len(scale.intervals)
    for (letter, alter), pc in zip(spelled, pcs, strict=True):
        assert (LETTER_STEPS[letter] + alter) % STEPS_PER_OCTAVE == pc
