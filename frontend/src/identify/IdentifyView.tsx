import type { NeckOut } from "../api/client";
import type { SharedSettings } from "../app/useSharedSettings";
import { rulerLabelFor } from "../explorer/readout";
import { OudNeck } from "../neck/OudNeck";
import { IdentifyControls } from "./IdentifyControls";
import { buildIdentifyMarkers } from "./identifyMarkers";
import { MatchList } from "./MatchList";
import { SelectedNotesBar } from "./SelectedNotesBar";
import { distinctInputPitchClasses, MIN_DISTINCT_NOTES } from "./selection";
import { useIdentifier } from "./useIdentifier";
import "./identify.css";

type IdentifyViewProps = {
  shared: SharedSettings;
  neck: NeckOut;
  onOpenExplore: (maqamId: string, root: number) => void;
};

/** Interactive Maqam & Scale Identifier: click notes on the neck or play the real oud into the mic. */
export function IdentifyView({ shared, neck, onOpenExplore }: IdentifyViewProps) {
  const id = useIdentifier(neck, shared.tuningId);
  const markers = buildIdentifyMarkers(
    neck,
    id.input.spots,
    id.previewMatch,
    id.liveSpot,
    shared.labelMode,
    shared.system,
  );
  const hasEnoughNotes = distinctInputPitchClasses(id.input).length >= MIN_DISTINCT_NOTES;

  return (
    <>
      <IdentifyControls
        category={id.category}
        onCategory={id.setCategory}
        micStatus={id.mic.status}
        onStartMic={() => void id.mic.start()}
        onStopMic={id.mic.stop}
        livePitch={id.livePitch}
        neck={neck}
        system={shared.system}
        hasNotes={id.input.spots.length > 0 || id.input.micPitches.length > 0}
        onClear={id.clear}
      />
      <SelectedNotesBar
        input={id.input}
        neck={neck}
        system={shared.system}
        onRemove={id.removeNote}
      />
      <div className="neck-scroll studio-stage">
        <OudNeck
          neck={neck}
          markers={markers}
          showGuides={shared.guides}
          snap={shared.snap}
          zoom={shared.neckZoom}
          system={shared.system}
          onPlay={id.toggleSpot}
          rulerLabel={rulerLabelFor(shared.guides, shared.labelMode)}
        />
      </div>
      <MatchList
        matches={id.matches}
        previewKey={id.previewKey}
        loading={id.loading}
        error={id.error}
        hasEnoughNotes={hasEnoughNotes}
        system={shared.system}
        onTogglePreview={id.togglePreview}
        onHear={id.hearMatch}
        onOpenExplore={onOpenExplore}
      />
    </>
  );
}
