import type { NeckOut } from "../api/client";
import { formatNoteName, type NamingSystem } from "../notation/noteName";
import { STEPS_PER_OCTAVE } from "../tab/schedule";
import {
  distinctInputPitchClasses,
  findSpotForPitch,
  type IdentifyInput,
  MIN_DISTINCT_NOTES,
} from "./selection";

type SelectedNotesBarProps = {
  input: IdentifyInput;
  neck: NeckOut;
  system: NamingSystem;
  onRemove: (pitchClass: number) => void;
};

function labelForPitchClass(neck: NeckOut, pitchClass: number, system: NamingSystem): string {
  const loc =
    neck.locations.find((l) => l.pitch % STEPS_PER_OCTAVE === pitchClass) ??
    findSpotForPitch(neck, pitchClass);
  return loc ? formatNoteName(loc.name, system) : `${pitchClass}`;
}

export function SelectedNotesBar({ input, neck, system, onRemove }: SelectedNotesBarProps) {
  const pcs = distinctInputPitchClasses(input);
  const remaining = Math.max(0, MIN_DISTINCT_NOTES - pcs.length);

  return (
    <section className="identify-notes-bar" aria-label="Selected notes">
      {pcs.length > 0 && (
        <div className="identify-note-chips">
          {pcs.map((pc) => {
            const label = labelForPitchClass(neck, pc, system);
            return (
              <button
                key={pc}
                type="button"
                className="identify-note-chip"
                aria-label={`Remove ${label}`}
                onClick={() => onRemove(pc)}
              >
                <span>{label}</span>
                <span aria-hidden="true">×</span>
              </button>
            );
          })}
        </div>
      )}
      {remaining > 0 && (
        <p className="identify-hint">
          {pcs.length === 0
            ? "Click notes on the neck or play your oud — add at least 3 distinct notes to identify."
            : `${pcs.length} of ${MIN_DISTINCT_NOTES} notes — add ${remaining} more to match a scale.`}
        </p>
      )}
    </section>
  );
}
