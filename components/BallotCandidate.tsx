import { CandidatePhoto } from "@/components/CandidatePhoto";
import { CheckIcon } from "@/components/Icons";
import type { Aspirant } from "@/lib/types";

export function BallotCandidate({ aspirant, completed, selected, disabled, busy, onSelect }: {
  aspirant: Aspirant;
  completed: boolean;
  selected: boolean;
  disabled: boolean;
  busy: boolean;
  onSelect: () => void;
}) {
  return (
    <article className={`ballot-candidate${selected ? " is-recorded" : ""}`} aria-label={aspirant.name}>
      <div className="ballot-candidate-identity">
        <CandidatePhoto name={aspirant.name} url={aspirant.imageUrl} />
        <div className="ballot-candidate-name">
          <h3>{aspirant.name}</h3>
        </div>
      </div>
      <button type="button" className={`ballot-candidate-select${selected ? " is-recorded" : ""}`} disabled={completed || disabled}
        aria-label={selected ? `Your recorded vote: ${aspirant.name}` : completed ? `Voting completed for ${aspirant.position}` : `Select ${aspirant.name} for ${aspirant.position}`}
        onClick={onSelect}>
        <span>{selected ? "Selected" : completed ? "Completed" : busy ? "Saving…" : "Select"}</span>
        {selected && <CheckIcon />}
      </button>
    </article>
  );
}
