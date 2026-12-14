import { expect, test } from "vitest";
import type { ScaleMatch } from "../api/client";
import { fullNeck } from "../testApi";
import { buildIdentifyMarkers } from "./identifyMarkers";
import type { SelectedSpot } from "./selection";

const rastMatch: ScaleMatch = {
  scale_id: "rast",
  name: "Rast",
  arabic_name: "راست",
  western_alias: null,
  category: "maqam",
  maqam_id: "rast",
  root: 0,
  root_name: { pitch_class: 0, letter: "C", alter: 0 },
  confidence: 95,
  description: "Rast",
  matched_notes: [],
  outside_notes: [],
  missing_notes: [],
  degrees: [
    { degree: 1, pitch_class: 0, letter: "C", alter: 0 },
    { degree: 2, pitch_class: 4, letter: "D", alter: 0 },
    { degree: 3, pitch_class: 7, letter: "E", alter: -1 },
  ],
  locations: [
    {
      course: 1,
      position: 0,
      pitch: 96,
      degree: 1,
      name: { letter: "C", alter: 0, octave: 4 },
    },
    {
      course: 1,
      position: 4,
      pitch: 100,
      degree: 2,
      name: { letter: "D", alter: 0, octave: 4 },
    },
    {
      course: 1,
      position: 7,
      pitch: 103,
      degree: 3,
      name: { letter: "E", alter: -1, octave: 4 },
    },
  ],
  playback: [],
};

test("without a preview, draws only exact selected spots as active", () => {
  const spots: SelectedSpot[] = [
    { course: 1, position: 0, pitch: 96, source: "click" },
    { course: 2, position: 4, pitch: 90, source: "click" },
  ];
  const markers = buildIdentifyMarkers(fullNeck, spots, null, null, "both", "letters");
  expect(markers).toHaveLength(2);
  expect(markers.every((m) => m.tone === "active")).toBe(true);
  expect(markers.map((m) => `${m.course}:${m.position}`)).toEqual(["1:0", "2:4"]);
});

test("with a preview, shows scale tones, active matched spots, and outside spots", () => {
  const spots: SelectedSpot[] = [
    { course: 1, position: 0, pitch: 96, source: "click" }, // in scale (root)
    { course: 1, position: 2, pitch: 98, source: "click" }, // outside scale (C#)
  ];
  const markers = buildIdentifyMarkers(fullNeck, spots, rastMatch, null, "names", "letters");
  const at = (course: number, position: number) =>
    markers.find((m) => m.course === course && m.position === position);

  expect(at(1, 0)?.tone).toBe("active");
  expect(at(1, 4)?.tone).toBe("normal");
  expect(at(1, 2)?.tone).toBe("outside");
});
