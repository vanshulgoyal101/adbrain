import { Button } from "@/components/ui/button";
import type { AttemptDTO } from "@/lib/meta/connect-contracts";
import { CandidateChoice } from "@/components/meta-connect/candidate-choice";

export function SelectionStep({ attempt, selectedPairId, requiresReplacementConfirmation, onSelect, onConfirm, onUseAnother }: {
  attempt: AttemptDTO;
  selectedPairId: string | null;
  requiresReplacementConfirmation: boolean;
  onSelect: (pairId: string) => void;
  onConfirm: () => void;
  onUseAnother: () => void;
}) {
  return (
    <div className="space-y-3">
      {attempt.candidates.map((candidate) => (
        <CandidateChoice
          key={candidate.pairId}
          candidate={candidate}
          selected={candidate.pairId === selectedPairId}
          onChange={() => onSelect(candidate.pairId)}
        />
      ))}
      {requiresReplacementConfirmation && (
        <p className="text-sm text-amber-800">This changes the saved account and Page for this workspace.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button disabled={!selectedPairId} onClick={() => onConfirm()}>
          {requiresReplacementConfirmation ? "Confirm replacement" : "Use selected business"}
        </Button>
        <Button variant="quiet" onClick={() => onUseAnother()}>Use another Facebook account</Button>
      </div>
    </div>
  );
}
