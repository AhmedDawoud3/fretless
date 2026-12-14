import type { NeckLocation, NeckOut, ScaleMatch } from "../api/client";
import { labelledMarkers, type NeckNote } from "../explorer/labelledMarkers";
import { describePlay, type LabelMode, markerLabel } from "../explorer/readout";
import { scaleMarkers, withMarker } from "../explorer/scaleOverlay";
import type { Marker } from "../neck/MarkerDots";
import type { NamingSystem } from "../notation/noteName";
import { STEPS_PER_OCTAVE } from "../tab/schedule";
import type { SelectedSpot } from "./selection";

function spotMarker(
  neck: NeckOut,
  spot: { course: number; position: number; pitch: number },
  tone: Marker["tone"],
  mode: LabelMode,
  system: NamingSystem,
  compact: boolean,
): Marker {
  const readout = describePlay(neck, spot, system);
  return {
    course: spot.course,
    position: spot.position,
    label: readout ? markerLabel(readout, mode) : undefined,
    tone,
    compact,
  };
}

function spotToNeckNote(neck: NeckOut, spot: SelectedSpot): NeckNote {
  const loc = neck.locations.find((l) => l.course === spot.course && l.position === spot.position);
  return {
    course: spot.course,
    position: spot.position,
    name: loc?.name ?? { letter: "C", alter: 0, octave: 4 },
    root: false,
  };
}

export function buildIdentifyMarkers(
  neck: NeckOut,
  spots: readonly SelectedSpot[],
  preview: ScaleMatch | null,
  liveSpot: NeckLocation | null,
  labelMode: LabelMode,
  system: NamingSystem,
): Marker[] {
  if (!preview) {
    const base = labelledMarkers(
      spots.map((s) => spotToNeckNote(neck, s)),
      labelMode,
      system,
    ).map((m) => ({ ...m, tone: "active" as const, compact: false }));
    if (!liveSpot) return base;
    return withMarker(base, spotMarker(neck, liveSpot, "active", labelMode, system, false));
  }

  const scalePcs = new Set(preview.degrees.map((d) => d.pitch_class));
  let markers = scaleMarkers(preview.locations, labelMode, system);
  for (const spot of spots) {
    const inScale = scalePcs.has(spot.pitch % STEPS_PER_OCTAVE);
    const tone: Marker["tone"] = inScale ? "active" : "outside";
    markers = withMarker(markers, spotMarker(neck, spot, tone, labelMode, system, true));
  }
  if (liveSpot) {
    markers = withMarker(markers, spotMarker(neck, liveSpot, "active", labelMode, system, true));
  }
  return markers;
}
