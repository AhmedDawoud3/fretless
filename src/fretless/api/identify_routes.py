"""Scale and maqam identification route."""

from fastapi import APIRouter

from fretless.api.identify_mappers import identify_scale_out
from fretless.api.identify_schemas import IdentifyScaleIn, IdentifyScaleOut
from fretless.api.lookup import find
from fretless.scale_identify import identify_scales
from fretless.tuning import TUNINGS

router = APIRouter()


@router.post("/api/scales/identify")
def identify_scale_route(body: IdentifyScaleIn) -> IdentifyScaleOut:
    tuning = find(TUNINGS, body.tuning, "tuning")
    matches = identify_scales(
        body.pitches,
        category=body.category,
        ordered=body.ordered,
        limit=body.limit,
    )
    return identify_scale_out(body.pitches, matches, tuning)
