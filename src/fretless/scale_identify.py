"""Identify matching Arabic maqamat and Western scales from played or clicked pitches."""

from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass

from fretless.pitch import STEPS_PER_OCTAVE
from fretless.scale_catalog import (
    ScaleDefinition,
    ScaleFilter,
    definition_ascending_octave,
    definition_pitch_classes,
    scales_for_filter,
)

_MIN_FIT_RATIO = 0.5
_REFERENCE_OCTAVE_C4 = 96


@dataclass(frozen=True)
class ScaleMatch:
    """One ranked maqam or Western scale match with matched, outside, and missing pitch classes."""

    scale: ScaleDefinition
    root: int
    confidence: int
    matched_pcs: tuple[int, ...]
    outside_pcs: tuple[int, ...]
    missing_pcs: tuple[int, ...]
    scale_pitches: tuple[int, ...]


@dataclass(frozen=True)
class _InputProfile:
    total: int
    unique_pcs: tuple[int, ...]
    unique_set: frozenset[int]
    counts: Counter[int]
    qt_pcs: frozenset[int]
    first_pc: int
    final_pc: int
    lowest_pc: int
    most_common_pc: int
    ordered: bool


def _build_profile(pitches: Sequence[int], ordered: bool) -> _InputProfile:
    pcs = [p % STEPS_PER_OCTAVE for p in pitches]
    unique_pcs = tuple(dict.fromkeys(pcs))
    counts = Counter(pcs)
    most_common_pc = counts.most_common(1)[0][0]
    return _InputProfile(
        total=len(pcs),
        unique_pcs=unique_pcs,
        unique_set=frozenset(unique_pcs),
        counts=counts,
        qt_pcs=frozenset(pc for pc in unique_pcs if pc % 2 == 1),
        first_pc=pcs[0],
        final_pc=pcs[-1],
        lowest_pc=min(pitches) % STEPS_PER_OCTAVE,
        most_common_pc=most_common_pc,
        ordered=ordered,
    )


def _candidate_roots(scale: ScaleDefinition) -> range:
    step = 2 if scale.category == "western" else 1
    return range(0, STEPS_PER_OCTAVE, step)


def _containment_score(
    profile: _InputProfile, scale_set: frozenset[int], matched_count: int, outside_count: int
) -> float:
    unique_fit = matched_count / len(profile.unique_set)
    if profile.ordered:
        weighted_fit = sum(c for pc, c in profile.counts.items() if pc in scale_set) / profile.total
        fit = 0.55 * unique_fit + 0.45 * weighted_fit
    else:
        fit = unique_fit
    exact_bonus = 0.08 if outside_count == 0 else 0.0
    parsimony = 0.08 * (matched_count / len(scale_set))
    return 0.62 * fit + exact_bonus + parsimony


def _quarter_tone_bonus(qt_pcs: frozenset[int], scale_set: frozenset[int]) -> float:
    scale_qt = {pc for pc in scale_set if pc % 2 == 1}
    if qt_pcs:
        return 0.08 * (len(qt_pcs & scale_qt) / len(qt_pcs)) if scale_qt else -0.08
    return 0.04 if not scale_qt else -0.04


def _ordered_root_bonus(profile: _InputProfile, root: int) -> float:
    common = profile.most_common_pc
    return (
        (0.10 if root == profile.final_pc else 0.0)
        + (0.05 if root == common and profile.counts[common] > 1 else 0.0)
        + (0.04 if root == profile.lowest_pc else 0.0)
        + (0.03 if root == profile.first_pc else 0.0)
    )


def _unordered_root_bonus(profile: _InputProfile, scale: ScaleDefinition, root: int) -> float:
    return (
        (0.08 if root in profile.unique_set else 0.0)
        + (0.03 if root == scale.default_root else 0.0)
        + (0.02 if root == profile.lowest_pc else 0.0)
    )


def _root_bonus(profile: _InputProfile, scale: ScaleDefinition, root: int) -> float:
    if profile.ordered:
        return _ordered_root_bonus(profile, root)
    return _unordered_root_bonus(profile, scale, root)


def _evaluate_candidate(
    scale: ScaleDefinition, root: int, profile: _InputProfile
) -> tuple[float, ScaleMatch] | None:
    scale_pcs = definition_pitch_classes(scale, root)
    scale_set = frozenset(scale_pcs)
    matched = tuple(pc for pc in scale_pcs if pc in profile.unique_set)
    if len(matched) < len(profile.unique_set) * _MIN_FIT_RATIO:
        return None
    outside = tuple(pc for pc in profile.unique_pcs if pc not in scale_set)
    missing = tuple(pc for pc in scale_pcs if pc not in profile.unique_set)
    raw = (
        _containment_score(profile, scale_set, len(matched), len(outside))
        + _quarter_tone_bonus(profile.qt_pcs, scale_set)
        + _root_bonus(profile, scale, root)
    )
    confidence = max(1, min(99, round(raw * 100)))
    match = ScaleMatch(
        scale=scale,
        root=root,
        confidence=confidence,
        matched_pcs=matched,
        outside_pcs=outside,
        missing_pcs=missing,
        scale_pitches=definition_ascending_octave(scale, root, _REFERENCE_OCTAVE_C4),
    )
    return raw, match


def _sort_key(pair: tuple[float, ScaleMatch]) -> tuple[float, int, bool, str, int]:
    raw, match = pair
    return (
        -raw,
        len(match.outside_pcs),
        match.scale.category != "maqam",
        match.scale.id,
        match.root,
    )


def identify_scales(
    pitches: Sequence[int],
    *,
    category: ScaleFilter = "all",
    ordered: bool = False,
    limit: int = 8,
) -> tuple[ScaleMatch, ...]:
    """Identify the best matching `(scale, root)` candidates for a collection of pitches."""
    if not pitches or limit <= 0:
        return ()
    profile = _build_profile(pitches, ordered)
    scored: list[tuple[float, ScaleMatch]] = []
    for scale in scales_for_filter(category):
        for root in _candidate_roots(scale):
            candidate = _evaluate_candidate(scale, root, profile)
            if candidate is not None:
                scored.append(candidate)
    scored.sort(key=_sort_key)
    return tuple(match for _, match in scored[:limit])
