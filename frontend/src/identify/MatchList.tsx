import type { PitchClassNote, ScaleMatch } from "../api/client";
import { formatNoteName, type NamingSystem } from "../notation/noteName";
import { matchKey } from "./useIdentifier";

type MatchListProps = {
  matches: readonly ScaleMatch[];
  previewKey: string | null;
  loading: boolean;
  error: boolean;
  hasEnoughNotes: boolean;
  system: NamingSystem;
  onTogglePreview: (key: string) => void;
  onHear: (match: ScaleMatch) => void;
  onOpenExplore: (maqamId: string, root: number) => void;
};

const formatPitchClass = (note: PitchClassNote, system: NamingSystem) =>
  formatNoteName({ letter: note.letter, alter: note.alter, octave: 0 }, system);

function FitSummary({ match, system }: { match: ScaleMatch; system: NamingSystem }) {
  const totalInput = match.matched_notes.length + match.outside_notes.length;
  const outside = match.outside_notes.map((n) => formatPitchClass(n, system)).join(", ");
  return (
    <span className="identify-match-fit">
      {match.matched_notes.length}/{totalInput} notes fit
      {outside ? ` · outside: ${outside}` : ""}
    </span>
  );
}

function MatchCard({
  match,
  isPreviewed,
  system,
  onTogglePreview,
  onHear,
  onOpenExplore,
}: {
  match: ScaleMatch;
  isPreviewed: boolean;
  system: NamingSystem;
  onTogglePreview: (key: string) => void;
  onHear: (match: ScaleMatch) => void;
  onOpenExplore: (maqamId: string, root: number) => void;
}) {
  const key = matchKey(match);
  const rootLabel = formatPitchClass(match.root_name, system);
  const maqamId = match.maqam_id;

  return (
    <article className={isPreviewed ? "identify-match-card is-previewed" : "identify-match-card"}>
      <button
        type="button"
        className="identify-match-toggle"
        aria-pressed={isPreviewed}
        onClick={() => onTogglePreview(key)}
      >
        <span className="identify-match-title">
          <strong>
            {match.name} on {rootLabel}
          </strong>
          {match.arabic_name && (
            <span lang="ar" dir="rtl" className="arabic">
              {match.arabic_name}
            </span>
          )}
        </span>
        <span className="identify-match-confidence">{match.confidence}%</span>
        {match.western_alias && (
          <span className="identify-match-alias">Western: {match.western_alias}</span>
        )}
        <FitSummary match={match} system={system} />
      </button>
      <div className="identify-match-actions">
        <button type="button" onClick={() => onHear(match)}>
          Hear scale
        </button>
        {maqamId && (
          <button type="button" onClick={() => onOpenExplore(maqamId, match.root)}>
            Open in Explore
          </button>
        )}
      </div>
    </article>
  );
}

export function MatchList({
  matches,
  previewKey,
  loading,
  error,
  hasEnoughNotes,
  system,
  onTogglePreview,
  onHear,
  onOpenExplore,
}: MatchListProps) {
  if (!hasEnoughNotes) return null;
  if (error) {
    return (
      <p className="status status-error" role="alert">
        Could not identify scales right now. Check that the backend is running.
      </p>
    );
  }
  if (!loading && matches.length === 0) {
    return <p className="identify-hint">No matching scales found for those notes.</p>;
  }

  return (
    <section className="identify-matches" aria-label="Matching scales">
      {loading && <p className="identify-hint">Matching scales...</p>}
      <div className="identify-match-grid">
        {matches.map((match) => (
          <MatchCard
            key={matchKey(match)}
            match={match}
            isPreviewed={matchKey(match) === previewKey}
            system={system}
            onTogglePreview={onTogglePreview}
            onHear={onHear}
            onOpenExplore={onOpenExplore}
          />
        ))}
      </div>
    </section>
  );
}
