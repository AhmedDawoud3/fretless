import { useState } from "react";
import type { PageProps } from "../app/useSharedSettings";
import { IdentifyView } from "../identify/IdentifyView";
import { OudNeck } from "../neck/OudNeck";
import { MaqamControls } from "./MaqamControls";
import { MaqamPanel } from "./MaqamPanel";
import { ReadoutLine } from "./ReadoutLine";
import { rulerLabelFor } from "./readout";
import { useExplorer } from "./useExplorer";
import { WhyNote } from "./WhyNote";

type MaqamMode = "explore" | "identify";

/** Maqam explorer and scale identifier: browse maqamat or identify notes clicked or played on the oud. */
export function MaqamPage({ shared, neck }: PageProps) {
  const [mode, setMode] = useState<MaqamMode>("explore");
  const x = useExplorer(shared, neck);

  return (
    <>
      <div className="maqam-mode-row">
        <fieldset className="segmented" aria-label="Maqam mode">
          <button
            type="button"
            aria-pressed={mode === "explore"}
            onClick={() => setMode("explore")}
          >
            Explore
          </button>
          <button
            type="button"
            aria-pressed={mode === "identify"}
            onClick={() => setMode("identify")}
          >
            Identify
          </button>
        </fieldset>
      </div>
      {mode === "identify" ? (
        <IdentifyView
          shared={shared}
          neck={neck}
          onOpenExplore={(id, root) => {
            x.maqam.select(id, root);
            setMode("explore");
          }}
        />
      ) : (
        <>
          <MaqamControls
            maqam={x.maqam}
            neck={neck}
            system={shared.system}
            playback={{ playing: x.playback.playing, toggle: x.togglePlayback }}
            tempo={x.tempo}
            onTempo={x.setTempo}
          />
          <ReadoutLine readout={x.readout} />
          <div className="neck-scroll studio-stage">
            <OudNeck
              neck={neck}
              markers={x.markers}
              showGuides={shared.guides}
              snap={shared.snap}
              zoom={shared.neckZoom}
              system={shared.system}
              onPlay={x.play}
              rulerLabel={rulerLabelFor(shared.guides, shared.labelMode)}
            />
          </div>
          {x.maqam.maqam ? (
            <MaqamPanel
              maqam={x.maqam.maqam}
              scale={x.maqam.scale}
              failed={x.maqam.scaleFailed}
              intervals={shared.intervals}
              system={shared.system}
            />
          ) : (
            <WhyNote />
          )}
        </>
      )}
    </>
  );
}
