import { expect, test } from "vitest";
import type { Reading } from "../listen";
import { CAPTURE_HOLD_MS, captureStep, START_CAPTURE } from "./micCapture";

const steady = (steps: number): Reading => ({
  state: "steady",
  steps,
  frequency: 440,
  clarity: 0.95,
});

test("emits a pitch only after holding steady for CAPTURE_HOLD_MS", () => {
  const state = START_CAPTURE;
  let step = captureStep(state, steady(96.1), 1000);
  expect(step.capturedPitch).toBeNull();

  step = captureStep(step.state, steady(95.9), 1000 + CAPTURE_HOLD_MS - 1);
  expect(step.capturedPitch).toBeNull();

  step = captureStep(step.state, steady(96.05), 1000 + CAPTURE_HOLD_MS);
  expect(step.capturedPitch).toBe(96);

  // Holding the exact same note does not re-emit immediately
  step = captureStep(step.state, steady(96.1), 1000 + CAPTURE_HOLD_MS + 100);
  expect(step.capturedPitch).toBeNull();

  // After silence, the same pitch can be captured again
  step = captureStep(step.state, { state: "silent" }, 2000);
  expect(step.capturedPitch).toBeNull();
  step = captureStep(step.state, steady(96.0), 2100);
  step = captureStep(step.state, steady(96.0), 2100 + CAPTURE_HOLD_MS);
  expect(step.capturedPitch).toBe(96);
});

test("ignores readings too far between quarter-tone steps and resets candidate on change", () => {
  let step = captureStep(START_CAPTURE, steady(96.0), 100);
  // 0.6 step = 30 cents off (> MAX_SNAP_CENTS 25) -> treated as settling
  step = captureStep(step.state, steady(96.6), 200);
  expect(step.capturedPitch).toBeNull();

  // New note 100 restarts hold clock
  step = captureStep(step.state, steady(100.1), 250);
  expect(step.capturedPitch).toBeNull();
  step = captureStep(step.state, steady(100.0), 250 + CAPTURE_HOLD_MS);
  expect(step.capturedPitch).toBe(100);
});
