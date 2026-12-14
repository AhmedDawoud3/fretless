import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type IdentifyScaleBody,
  identifyScales,
  type NeckOut,
  type PitchClassNote,
  type ScaleCategoryFilter,
  type ScaleMatch,
} from "../api/client";
import { playSequence, playSteps, type Run } from "../audio";
import { type MicrophoneStatus, type Reading, useMicrophone } from "../listen";
import type { Play } from "../neck/play";
import { acceptsReadings, gateAfterReference } from "../practice/mic/gate";
import { type CaptureState, captureStep, START_CAPTURE } from "./micCapture";
import {
  addCapturedPitch,
  buildIdentifyRequest,
  EMPTY_INPUT,
  findSpotForPitch,
  type IdentifyInput,
  removePitchClass,
  toggleClickedSpot,
} from "./selection";

const SCALE_TEMPO_BPM = 130;

export const matchKey = (m: Pick<ScaleMatch, "scale_id" | "root">) => `${m.scale_id}:${m.root}`;

function livePitchOf(status: MicrophoneStatus, reading: Reading): number | null {
  if (status !== "listening" || reading.state !== "steady") return null;
  return Math.round(reading.steps);
}

function useMicPhraseCapture(
  status: MicrophoneStatus,
  reading: Reading,
  gateUntilRef: RefObject<number>,
  captureRef: RefObject<CaptureState>,
  onCapture: (pitch: number) => void,
) {
  useEffect(() => {
    if (status !== "listening") {
      captureRef.current = START_CAPTURE;
      return;
    }
    const now = performance.now();
    if (!acceptsReadings(now, gateUntilRef.current)) return;
    const { state, capturedPitch } = captureStep(captureRef.current, reading, now);
    captureRef.current = state;
    if (capturedPitch !== null) onCapture(capturedPitch);
  }, [status, reading, gateUntilRef, captureRef, onCapture]);
}

function useScaleLookup(request: IdentifyScaleBody | null) {
  const [matches, setMatches] = useState<ScaleMatch[]>([]);
  const [inputNotes, setInputNotes] = useState<PitchClassNote[]>([]);
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (!request) {
      requestIdRef.current++;
      setMatches([]);
      setInputNotes([]);
      setPreviewKey(null);
      setLoading(false);
      setError(false);
      return;
    }
    const mine = ++requestIdRef.current;
    setLoading(true);
    setError(false);
    identifyScales(request)
      .then((res) => {
        if (mine !== requestIdRef.current) return;
        setMatches(res.matches);
        setInputNotes(res.input_notes);
        setLoading(false);
        setPreviewKey((curr) =>
          curr && res.matches.some((m) => matchKey(m) === curr) ? curr : null,
        );
      })
      .catch(() => {
        if (mine !== requestIdRef.current) return;
        setError(true);
        setLoading(false);
      });
  }, [request]);

  const togglePreview = useCallback((key: string) => {
    setPreviewKey((curr) => (curr === key ? null : key));
  }, []);

  const clearPreview = useCallback(() => setPreviewKey(null), []);

  return { matches, inputNotes, previewKey, loading, error, togglePreview, clearPreview };
}

/** Manages clicked + mic-captured notes, live scale identification, preview selection, and audio playback. */
export function useIdentifier(neck: NeckOut, tuningId: string | null) {
  const [input, setInput] = useState<IdentifyInput>(EMPTY_INPUT);
  const [category, setCategory] = useState<ScaleCategoryFilter>("all");
  const mic = useMicrophone();
  const captureRef = useRef<CaptureState>(START_CAPTURE);
  const gateUntilRef = useRef(0);
  const activeRunRef = useRef<Run | null>(null);

  const onCapture = useCallback(
    (pitch: number) => setInput((prev) => addCapturedPitch(prev, neck, pitch)),
    [neck],
  );
  useMicPhraseCapture(mic.status, mic.reading, gateUntilRef, captureRef, onCapture);

  const request = useMemo(
    () => buildIdentifyRequest(input, tuningId, category),
    [input, tuningId, category],
  );
  const lookup = useScaleLookup(request);

  useEffect(() => () => activeRunRef.current?.stop(), []);

  const toggleSpot = useCallback((hit: Play) => {
    gateUntilRef.current = gateAfterReference(performance.now());
    playSteps(hit.pitch);
    setInput((prev) => toggleClickedSpot(prev, hit));
  }, []);

  const removeNote = useCallback((pitchClass: number) => {
    setInput((prev) => removePitchClass(prev, pitchClass));
  }, []);

  const clear = useCallback(() => {
    setInput(EMPTY_INPUT);
    lookup.clearPreview();
    captureRef.current = START_CAPTURE;
  }, [lookup.clearPreview]);

  const hearMatch = useCallback((match: ScaleMatch) => {
    activeRunRef.current?.stop();
    const pitches = match.playback.map((p) => p.pitch);
    if (pitches.length === 0) return;
    gateUntilRef.current =
      gateAfterReference(performance.now()) + (pitches.length * 60_000) / SCALE_TEMPO_BPM;
    activeRunRef.current = playSequence(pitches, SCALE_TEMPO_BPM) ?? null;
  }, []);

  const livePitch = livePitchOf(mic.status, mic.reading);
  const liveSpot = useMemo(
    () => (livePitch !== null ? findSpotForPitch(neck, livePitch) : null),
    [neck, livePitch],
  );
  const previewMatch = useMemo(
    () => lookup.matches.find((m) => matchKey(m) === lookup.previewKey) ?? null,
    [lookup.matches, lookup.previewKey],
  );

  return {
    ...lookup,
    input,
    category,
    setCategory,
    previewMatch,
    mic,
    livePitch,
    liveSpot,
    toggleSpot,
    removeNote,
    clear,
    hearMatch,
  };
}
