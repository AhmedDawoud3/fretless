"""Unified catalog of Arabic maqamat and common Western scales/modes."""

from dataclasses import dataclass
from typing import Literal

from fretless.maqam import (
    MAQAMAT,
    Maqam,
    intervals_ascending_octave,
    intervals_pitch_classes,
)
from fretless.pitch import DEFAULT_SPELLING, STEPS_PER_OCTAVE, Letter, spell_above

ScaleCategory = Literal["maqam", "western"]
ScaleFilter = Literal["all", "maqam", "western"]

_HEPTATONIC_LEN = 7

_WESTERN_ALIASES: dict[str, str] = {
    "ajam": "Major (Ionian)",
    "nahawand": "Natural Minor (Aeolian)",
    "kurd": "Phrygian",
    "hijaz": "Phrygian Dominant",
}


@dataclass(frozen=True)
class ScaleDefinition:
    """One maqam or Western scale pattern over 24 steps per octave."""

    id: str
    name: str
    arabic_name: str
    category: ScaleCategory
    intervals: tuple[int, ...]
    default_root: int
    description: str
    maqam_id: str | None
    western_alias: str | None = None

    def __post_init__(self) -> None:
        if any(gap <= 0 for gap in self.intervals):
            raise ValueError(f"intervals must be positive: {self.intervals}")
        if sum(self.intervals) != STEPS_PER_OCTAVE:
            raise ValueError(f"intervals must sum to {STEPS_PER_OCTAVE}: {self.intervals}")


def _from_maqam(maqam: Maqam) -> ScaleDefinition:
    return ScaleDefinition(
        id=maqam.id,
        name=maqam.name,
        arabic_name=maqam.arabic_name,
        category="maqam",
        intervals=maqam.intervals,
        default_root=maqam.default_root,
        description=maqam.description,
        maqam_id=maqam.id,
        western_alias=_WESTERN_ALIASES.get(maqam.id),
    )


def _western_alias_of(
    scale_id: str,
    name: str,
    maqam_id: str,
    default_root: int,
    description: str,
) -> ScaleDefinition:
    maqam = MAQAMAT[maqam_id]
    return ScaleDefinition(
        id=scale_id,
        name=name,
        arabic_name="",
        category="western",
        intervals=maqam.intervals,
        default_root=default_root,
        description=description,
        maqam_id=maqam.id,
    )


MAQAM_SCALES: tuple[ScaleDefinition, ...] = tuple(_from_maqam(m) for m in MAQAMAT.values())

_DISTINCT_WESTERN_SCALES: tuple[ScaleDefinition, ...] = (
    ScaleDefinition(
        "dorian",
        "Dorian",
        "",
        "western",
        (4, 2, 4, 4, 4, 2, 4),
        4,
        "Minor scale with a raised 6th. Classic soulful, jazzy, and folk mode.",
        None,
    ),
    ScaleDefinition(
        "mixolydian",
        "Mixolydian",
        "",
        "western",
        (4, 4, 2, 4, 4, 2, 4),
        14,
        "Major scale with a flat 7th. Common in rock, blues, and modal riffs.",
        None,
    ),
    ScaleDefinition(
        "lydian",
        "Lydian",
        "",
        "western",
        (4, 4, 4, 2, 4, 4, 2),
        10,
        "Major scale with a raised 4th. Bright, floating, and dreamy.",
        None,
    ),
    ScaleDefinition(
        "harmonic_minor",
        "Harmonic Minor",
        "",
        "western",
        (4, 2, 4, 4, 2, 6, 2),
        18,
        "Natural minor with a raised 7th, creating a dramatic step-and-a-half pull to the root.",
        None,
    ),
    ScaleDefinition(
        "major_pentatonic",
        "Major Pentatonic",
        "",
        "western",
        (4, 4, 6, 4, 6),
        0,
        "Five-note major scale with no half steps. Open and melodic.",
        None,
    ),
    ScaleDefinition(
        "minor_pentatonic",
        "Minor Pentatonic",
        "",
        "western",
        (6, 4, 4, 6, 4),
        18,
        "Five-note minor box scale familiar to every guitarist.",
        None,
    ),
)

_OVERLAPPING_WESTERN_SCALES: tuple[ScaleDefinition, ...] = (
    _western_alias_of(
        "major", "Major (Ionian)", "ajam", 0, "Standard major scale (same intervals as Maqam Ajam)."
    ),
    _western_alias_of(
        "natural_minor",
        "Natural Minor (Aeolian)",
        "nahawand",
        18,
        "Standard natural minor scale (same intervals as Maqam Nahawand).",
    ),
    _western_alias_of(
        "phrygian",
        "Phrygian",
        "kurd",
        8,
        "Minor mode with a flat 2nd (same intervals as Maqam Kurd).",
    ),
    _western_alias_of(
        "phrygian_dominant",
        "Phrygian Dominant",
        "hijaz",
        8,
        "Fifth mode of harmonic minor (same intervals as Maqam Hijaz).",
    ),
)

ALL_SCALES: tuple[ScaleDefinition, ...] = MAQAM_SCALES + _DISTINCT_WESTERN_SCALES
WESTERN_SCALES: tuple[ScaleDefinition, ...] = _OVERLAPPING_WESTERN_SCALES + _DISTINCT_WESTERN_SCALES

_FILTERS: dict[ScaleFilter, tuple[ScaleDefinition, ...]] = {
    "all": ALL_SCALES,
    "maqam": MAQAM_SCALES,
    "western": WESTERN_SCALES,
}


def scales_for_filter(category: ScaleFilter) -> tuple[ScaleDefinition, ...]:
    """Return all scale definitions matching the selected category filter."""
    return _FILTERS[category]


def definition_pitch_classes(scale: ScaleDefinition, root_pc: int) -> tuple[int, ...]:
    """The pitch classes of `scale`, starting at `root_pc`."""
    return intervals_pitch_classes(scale.intervals, root_pc)


def definition_ascending_octave(
    scale: ScaleDefinition, root_pc: int, lowest_pitch: int
) -> tuple[int, ...]:
    """Scale pitches from the lowest root at or above `lowest_pitch` up to its octave."""
    return intervals_ascending_octave(scale.intervals, root_pc, lowest_pitch)


def spell_definition(scale: ScaleDefinition, root_pc: int) -> tuple[tuple[Letter, int], ...]:
    """Spell each degree of `scale` from `root_pc`."""
    pcs = definition_pitch_classes(scale, root_pc)
    if len(pcs) != _HEPTATONIC_LEN:
        return tuple(DEFAULT_SPELLING[pc] for pc in pcs)
    root_letter, root_alter = DEFAULT_SPELLING[root_pc % STEPS_PER_OCTAVE]
    return (
        (root_letter, root_alter),
        *(spell_above(root_letter, i, pc) for i, pc in enumerate(pcs[1:], 1)),
    )
