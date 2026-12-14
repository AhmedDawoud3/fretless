import type { Reading } from "../listen";
import { CENTS_PER_STEP } from "../listen/compare";

/** Milliseconds a steady note must hold before being captured into the phrase. */
export const CAPTURE_HOLD_MS = 180;
/** Maximum deviation from a quarter-tone step (in cents) to accept for capture. */
export const MAX_SNAP_CENTS = 25;

export type CaptureState = {
  candidate: number | null;
  sinceMs: number;
  emitted: number | null;
};

export const START_CAPTURE: CaptureState = { candidate: null, sinceMs: 0, emitted: null };

export function captureStep(
  state: CaptureState,
  reading: Reading,
  nowMs: number,
): { state: CaptureState; capturedPitch: number | null } {
  if (reading.state === "silent") {
    return { state: START_CAPTURE, capturedPitch: null };
  }
  if (reading.state === "settling") {
    return { state: { ...state, candidate: null, sinceMs: 0 }, capturedPitch: null };
  }
  const nearest = Math.round(reading.steps);
  const centsOff = Math.abs(reading.steps - nearest) * CENTS_PER_STEP;
  if (centsOff > MAX_SNAP_CENTS) {
    return { state: { ...state, candidate: null, sinceMs: 0 }, capturedPitch: null };
  }
  if (nearest === state.emitted) {
    return { state, capturedPitch: null };
  }
  if (nearest !== state.candidate) {
    return {
      state: { candidate: nearest, sinceMs: nowMs, emitted: state.emitted },
      capturedPitch: null,
    };
  }
  if (nowMs - state.sinceMs < CAPTURE_HOLD_MS) {
    return { state, capturedPitch: null };
  }
  return {
    state: { candidate: nearest, sinceMs: state.sinceMs, emitted: nearest },
    capturedPitch: nearest,
  };
}
