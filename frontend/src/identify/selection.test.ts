import { expect, test } from "vitest";
import { fullNeck } from "../testApi";
import {
  addCapturedPitch,
  buildIdentifyRequest,
  distinctInputPitchClasses,
  EMPTY_INPUT,
  findSpotForPitch,
  removePitchClass,
  toggleClickedSpot,
} from "./selection";

test("toggleClickedSpot adds and removes the exact course/position spot", () => {
  const c4 = { course: 1, position: 0, pitch: 96 };
  const d4 = { course: 1, position: 4, pitch: 100 };
  const samePitchElsewhere = { course: 2, position: 10, pitch: 96 };

  let state = toggleClickedSpot(EMPTY_INPUT, c4);
  expect(state.spots).toEqual([{ ...c4, source: "click" }]);

  state = toggleClickedSpot(state, samePitchElsewhere);
  expect(state.spots).toHaveLength(2);

  state = toggleClickedSpot(state, d4);
  expect(state.spots).toHaveLength(3);

  state = toggleClickedSpot(state, c4);
  expect(state.spots).toEqual([
    { ...samePitchElsewhere, source: "click" },
    { ...d4, source: "click" },
  ]);
});

test("findSpotForPitch prefers exact pitch at lowest position, then same pitch class", () => {
  const exact = findSpotForPitch(fullNeck, 96);
  expect(exact).toMatchObject({ course: 1, position: 0, pitch: 96 });

  const octaved = findSpotForPitch(fullNeck, 144);
  expect(octaved).not.toBeNull();
  expect((octaved?.pitch ?? -1) % 24).toBe(0);
  expect(octaved?.position).toBe(0);

  const far = findSpotForPitch({ ...fullNeck, locations: [] }, 96);
  expect(far).toBeNull();
});

test("addCapturedPitch appends mic pitch and avoids duplicate spots", () => {
  let state = addCapturedPitch(EMPTY_INPUT, fullNeck, 96);
  expect(state.micPitches).toEqual([96]);
  expect(state.spots).toEqual([{ course: 1, position: 0, pitch: 96, source: "mic" }]);

  state = addCapturedPitch(state, fullNeck, 100);
  state = addCapturedPitch(state, fullNeck, 96);
  expect(state.micPitches).toEqual([96, 100, 96]);
  expect(state.spots).toHaveLength(2);
});

test("removePitchClass clears matching spots and mic pitches", () => {
  let state = toggleClickedSpot(EMPTY_INPUT, { course: 1, position: 0, pitch: 96 });
  state = addCapturedPitch(state, fullNeck, 120);
  state = addCapturedPitch(state, fullNeck, 100);

  const after = removePitchClass(state, 0);
  expect(after.spots.map((s) => s.pitch)).toEqual([100]);
  expect(after.micPitches).toEqual([100]);
  expect(distinctInputPitchClasses(after)).toEqual([4]);
});

test("buildIdentifyRequest requires 3 distinct pitch classes and sets ordered from mic input", () => {
  let state = toggleClickedSpot(EMPTY_INPUT, { course: 1, position: 0, pitch: 96 });
  state = toggleClickedSpot(state, { course: 1, position: 4, pitch: 100 });
  expect(buildIdentifyRequest(state, "cc", "all")).toBeNull();

  state = toggleClickedSpot(state, { course: 1, position: 7, pitch: 103 });
  expect(buildIdentifyRequest(state, "cc", "maqam")).toEqual({
    pitches: [96, 100, 103],
    tuning: "cc",
    category: "maqam",
    ordered: false,
    limit: 8,
  });

  const withMic = addCapturedPitch(state, fullNeck, 106);
  expect(buildIdentifyRequest(withMic, "cc", "all")).toEqual({
    pitches: [106, 96, 100, 103],
    tuning: "cc",
    category: "all",
    ordered: true,
    limit: 8,
  });
});
