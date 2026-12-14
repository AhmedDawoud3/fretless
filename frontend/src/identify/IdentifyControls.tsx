import type { NeckOut, ScaleCategoryFilter } from "../api/client";
import type { MicrophoneStatus } from "../listen";
import { formatNoteName, type NamingSystem } from "../notation/noteName";
import { micProblem } from "../practice/mic/micMessages";
import { findSpotForPitch } from "./selection";

const CATEGORIES: readonly { id: ScaleCategoryFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "maqam", label: "Maqamat" },
  { id: "western", label: "Western" },
];

type IdentifyControlsProps = {
  category: ScaleCategoryFilter;
  onCategory: (category: ScaleCategoryFilter) => void;
  micStatus: MicrophoneStatus;
  onStartMic: () => void;
  onStopMic: () => void;
  livePitch: number | null;
  neck: NeckOut;
  system: NamingSystem;
  hasNotes: boolean;
  onClear: () => void;
};

export function IdentifyControls({
  category,
  onCategory,
  micStatus,
  onStartMic,
  onStopMic,
  livePitch,
  neck,
  system,
  hasNotes,
  onClear,
}: IdentifyControlsProps) {
  const problem = micProblem(micStatus);
  const liveLoc = livePitch !== null ? findSpotForPitch(neck, livePitch) : null;
  const liveLabel = liveLoc ? formatNoteName(liveLoc.name, system) : null;

  return (
    <div className="controls identify-controls">
      <fieldset className="segmented" aria-label="Scale catalog">
        {CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={category === item.id}
            onClick={() => onCategory(item.id)}
          >
            {item.label}
          </button>
        ))}
      </fieldset>
      <div className="identify-mic-group">
        {micStatus === "listening" ? (
          <>
            <span className="mic-listening">
              <span className="mic-dot" aria-hidden="true" />
              Listening{liveLabel ? `: ${liveLabel}` : ""}
            </span>
            <button type="button" onClick={onStopMic}>
              Stop listening
            </button>
          </>
        ) : (
          <button type="button" disabled={micStatus === "requesting"} onClick={onStartMic}>
            {micStatus === "requesting" ? "Waiting for permission..." : "Listen on Oud"}
          </button>
        )}
        <button type="button" disabled={!hasNotes} onClick={onClear}>
          Clear
        </button>
      </div>
      {problem && (
        <p className="identify-mic-alert" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
