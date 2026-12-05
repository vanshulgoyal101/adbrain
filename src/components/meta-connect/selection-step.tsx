import { Button } from "@/components/ui/button";
import type { AttemptDTO } from "@/lib/meta/connect-contracts";
import { CandidateChoice } from "@/components/meta-connect/candidate-choice";
import { useNotices } from "@/i18n/notices";

export function SelectionStep({ attempt, selectedPairId, requiresReplacementConfirmation, onSelect, onConfirm, onUseAnother }: {
  attempt: AttemptDTO;
  selectedPairId: string | null;
  requiresReplacementConfirmation: boolean;
  onSelect: (pairId: string) => void;
  onConfirm: () => void;
  onUseAnother: () => void;
}) {
  const tn = useNotices();
  const t = (key: string) => tn(`metaConnectSteps.${key}` as never);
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
        <p className="text-sm text-amber-800">{t("selectionReplace")}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button disabled={!selectedPairId} onClick={() => onConfirm()}>
          {requiresReplacementConfirmation ? t("confirmReplacement") : t("useSelected")}
        </Button>
        <Button variant="quiet" onClick={() => onUseAnother()}>{t("useAnother")}</Button>
      </div>
    </div>
  );
}
