"""Pydantic models for the scale and maqam identification endpoint."""

from typing import Annotated

from pydantic import BaseModel, Field

from fretless.api.lookup import DEFAULT_TUNING
from fretless.api.schemas import DegreeOut, PlaybackOut, ScaleLocationOut
from fretless.pitch import Letter
from fretless.scale_catalog import ScaleCategory, ScaleFilter


class PitchClassOut(BaseModel):
    pitch_class: int
    letter: Letter
    alter: int


class IdentifyScaleIn(BaseModel):
    pitches: Annotated[
        list[Annotated[int, Field(ge=0, le=240)]], Field(min_length=1, max_length=512)
    ]
    tuning: str = DEFAULT_TUNING
    category: ScaleFilter = "all"
    ordered: bool = False
    limit: Annotated[int, Field(ge=1, le=20)] = 8


class ScaleMatchOut(BaseModel):
    scale_id: str
    name: str
    arabic_name: str
    western_alias: str | None
    category: ScaleCategory
    maqam_id: str | None
    root: int
    root_name: PitchClassOut
    confidence: int
    description: str
    matched_notes: list[PitchClassOut]
    outside_notes: list[PitchClassOut]
    missing_notes: list[PitchClassOut]
    degrees: list[DegreeOut]
    locations: list[ScaleLocationOut]
    playback: list[PlaybackOut]


class IdentifyScaleOut(BaseModel):
    input_notes: list[PitchClassOut]
    matches: list[ScaleMatchOut]
