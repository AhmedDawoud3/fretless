"""Pure mappers converting scale identification results to API response schemas."""

from collections.abc import Iterable, Sequence

from fretless.api.identify_schemas import IdentifyScaleOut, PitchClassOut, ScaleMatchOut
from fretless.api.mappers import degrees_out, scale_locations_out, scale_playback_out
from fretless.pitch import DEFAULT_SPELLING, STEPS_PER_OCTAVE, Letter
from fretless.scale_catalog import (
    definition_ascending_octave,
    definition_pitch_classes,
    spell_definition,
)
from fretless.scale_identify import ScaleMatch
from fretless.tuning import Tuning


def _pitch_class_out(
    pitch_class: int, spelled_map: dict[int, tuple[Letter, int]] | None = None
) -> PitchClassOut:
    pc = pitch_class % STEPS_PER_OCTAVE
    letter, alter = spelled_map[pc] if spelled_map and pc in spelled_map else DEFAULT_SPELLING[pc]
    return PitchClassOut(pitch_class=pc, letter=letter, alter=alter)


def _match_out(match: ScaleMatch, tuning: Tuning) -> ScaleMatchOut:
    scale = match.scale
    classes = definition_pitch_classes(scale, match.root)
    spelling = spell_definition(scale, match.root)
    spelled_map = dict(zip(classes, spelling, strict=True))
    pitches = definition_ascending_octave(scale, match.root, min(tuning.courses))
    return ScaleMatchOut(
        scale_id=scale.id,
        name=scale.name,
        arabic_name=scale.arabic_name,
        western_alias=scale.western_alias,
        category=scale.category,
        maqam_id=scale.maqam_id,
        root=match.root,
        root_name=_pitch_class_out(match.root, spelled_map),
        confidence=match.confidence,
        description=scale.description,
        matched_notes=[_pitch_class_out(pc, spelled_map) for pc in match.matched_pcs],
        outside_notes=[_pitch_class_out(pc) for pc in match.outside_pcs],
        missing_notes=[_pitch_class_out(pc, spelled_map) for pc in match.missing_pcs],
        degrees=degrees_out(classes, spelling),
        locations=scale_locations_out(tuning, classes, spelling),
        playback=scale_playback_out(tuning, pitches, spelling),
    )


def _unique_pitch_classes(pitches: Iterable[int]) -> tuple[int, ...]:
    return tuple(dict.fromkeys(p % STEPS_PER_OCTAVE for p in pitches))


def identify_scale_out(
    pitches: Sequence[int], matches: Sequence[ScaleMatch], tuning: Tuning
) -> IdentifyScaleOut:
    return IdentifyScaleOut(
        input_notes=[_pitch_class_out(pc) for pc in _unique_pitch_classes(pitches)],
        matches=[_match_out(match, tuning) for match in matches],
    )
