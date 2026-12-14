import type { IdentifyScaleBody, NeckLocation, NeckOut, ScaleCategoryFilter } from "../api/client";
import { STEPS_PER_OCTAVE } from "../tab/schedule";

export const MIN_DISTINCT_NOTES = 3;
const DEFAULT_MATCH_LIMIT = 8;

export type SelectedSpot = {
  course: number;
  position: number;
  pitch: number;
  source: "click" | "mic";
};

export type IdentifyInput = {
  spots: readonly SelectedSpot[];
  micPitches: readonly number[];
};

export const EMPTY_INPUT: IdentifyInput = { spots: [], micPitches: [] };

const sameSpot = (
  a: { course: number; position: number },
  b: { course: number; position: number },
) => a.course === b.course && a.position === b.position;

export function toggleClickedSpot(
  input: IdentifyInput,
  hit: { course: number; position: number; pitch: number },
): IdentifyInput {
  const exists = input.spots.some((s) => sameSpot(s, hit));
  const spots = exists
    ? input.spots.filter((s) => !sameSpot(s, hit))
    : [...input.spots, { ...hit, source: "click" as const }];
  return { ...input, spots };
}

function bestLocation(locations: readonly NeckLocation[]): NeckLocation | null {
  let best: NeckLocation | null = null;
  for (const loc of locations) {
    if (
      !best ||
      loc.position < best.position ||
      (loc.position === best.position && loc.course < best.course)
    ) {
      best = loc;
    }
  }
  return best;
}

export function findSpotForPitch(neck: NeckOut, pitch: number): NeckLocation | null {
  const exact = neck.locations.filter((loc) => loc.pitch === pitch);
  if (exact.length > 0) return bestLocation(exact);
  const pc = ((pitch % STEPS_PER_OCTAVE) + STEPS_PER_OCTAVE) % STEPS_PER_OCTAVE;
  const byPitchClass = neck.locations.filter((loc) => loc.pitch % STEPS_PER_OCTAVE === pc);
  return bestLocation(byPitchClass);
}

export function addCapturedPitch(
  input: IdentifyInput,
  neck: NeckOut,
  pitch: number,
): IdentifyInput {
  const micPitches = [...input.micPitches, pitch];
  const spot = findSpotForPitch(neck, pitch);
  if (!spot || input.spots.some((s) => sameSpot(s, spot))) {
    return { ...input, micPitches };
  }
  const added: SelectedSpot = {
    course: spot.course,
    position: spot.position,
    pitch: spot.pitch,
    source: "mic",
  };
  return { spots: [...input.spots, added], micPitches };
}

export function removePitchClass(input: IdentifyInput, pitchClass: number): IdentifyInput {
  const target = ((pitchClass % STEPS_PER_OCTAVE) + STEPS_PER_OCTAVE) % STEPS_PER_OCTAVE;
  return {
    spots: input.spots.filter((s) => s.pitch % STEPS_PER_OCTAVE !== target),
    micPitches: input.micPitches.filter((p) => p % STEPS_PER_OCTAVE !== target),
  };
}

export function distinctInputPitchClasses(input: IdentifyInput): number[] {
  const seen: number[] = [];
  for (const s of input.spots) {
    const pc = s.pitch % STEPS_PER_OCTAVE;
    if (!seen.includes(pc)) seen.push(pc);
  }
  for (const p of input.micPitches) {
    const pc = p % STEPS_PER_OCTAVE;
    if (!seen.includes(pc)) seen.push(pc);
  }
  return seen;
}

export function buildIdentifyRequest(
  input: IdentifyInput,
  tuningId: string | null,
  category: ScaleCategoryFilter,
): IdentifyScaleBody | null {
  if (!tuningId) return null;
  if (distinctInputPitchClasses(input).length < MIN_DISTINCT_NOTES) return null;
  const ordered = input.micPitches.length > 0;
  const clickOnlyPitches = input.spots.filter((s) => s.source === "click").map((s) => s.pitch);
  const pitches = ordered
    ? [...input.micPitches, ...clickOnlyPitches]
    : input.spots.map((s) => s.pitch);
  return {
    pitches,
    tuning: tuningId,
    category,
    ordered,
    limit: DEFAULT_MATCH_LIMIT,
  };
}
