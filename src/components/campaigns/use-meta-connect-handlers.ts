"use client";

import type { ComponentProps, Dispatch, RefObject, SetStateAction } from "react";
import { useComposerActions, type ComposerActionsContext } from "@/components/campaigns/use-composer-actions";
import { saveOverDraft } from "@/components/campaigns/use-prepare-flow";
import { type PrepareReviewState } from "@/components/campaigns/prepare-review-panel";
import { MetaConnectDialog } from "@/components/meta-connect/meta-connect-dialog";
import { createMetaConnectClient } from "@/lib/meta-connect-ui/client";
import type { DraftDTO } from "@/lib/campaign/connect-contracts";
import { draftForSelection } from "@/lib/campaign/draft-name";
import type { Campaign } from "@/lib/types";
import { useNotices } from "@/i18n/notices";

export type MetaConnectHandlersContext = {
  connectionIntent: ComposerActionsContext["setConnectionIntent"] extends (v: SetStateAction<infer T>) => void ? T : never;
  unresolvedRecovery: () => boolean;
  tn: ReturnType<typeof useNotices>;
  setPrepareReview: (value: SetStateAction<PrepareReviewState | null>) => void;
  manualDraftInput: ReturnType<typeof useComposerActions>["manualDraftInput"];
  preparedDraftRef: ComposerActionsContext["preparedDraftRef"];
  savedDrafts: DraftDTO[];
  recoveryRef: ComposerActionsContext["recoveryRef"];
  setSavedDrafts: Dispatch<SetStateAction<DraftDTO[]>>;
  saveRecovery: ComposerActionsContext["saveRecovery"];
  setOperation: ComposerActionsContext["setOperation"];
  operationRef: RefObject<{ reviewKey: string; idempotencyKey: string; } | null>;
  setRecoveryPending: (value: SetStateAction<boolean>) => void;
  setConnectionIntent: ComposerActionsContext["setConnectionIntent"];
  campaigns: Campaign[];
  openActivationReview: (campaign: Campaign, connection: Parameters<ReturnType<typeof useComposerActions>["finishDraftConnection"]>[0], refreshing?: boolean) => Promise<void>;
  finishDraftConnection: ReturnType<typeof useComposerActions>["finishDraftConnection"];
};

export function useMetaConnectHandlers(c: MetaConnectHandlersContext) {
  const { connectionIntent, unresolvedRecovery, tn, setPrepareReview, manualDraftInput, preparedDraftRef, savedDrafts, recoveryRef, setSavedDrafts, saveRecovery, setOperation, operationRef, setRecoveryPending, setConnectionIntent, campaigns, openActivationReview, finishDraftConnection } = c;
  const connectBeforeStart = connectionIntent.kind === "setup" ? async () => {
          if (unresolvedRecovery()) throw new Error(tn("goLive.checkOperationBeforeConnect"));
          setPrepareReview(null);
          const client = createMetaConnectClient();
          const input = manualDraftInput(false);
          const previous = preparedDraftRef.current ?? draftForSelection(savedDrafts, input.creativeIds);
          const over = recoveryRef.current?.request ? null : previous;
          const draft = await saveOverDraft(client, over, input);
          if (over && over.draftId !== draft.draftId) setSavedDrafts((drafts) => drafts.filter((saved) => saved.draftId !== over.draftId));
          preparedDraftRef.current = draft;
          saveRecovery({ draft, request: null, operationId: null });
          setOperation(null);
          operationRef.current = null;
          setRecoveryPending(false);
          const prepareIntent = { kind: "prepare_campaign" as const, draftId: draft.draftId, draftVersion: draft.version };
          setConnectionIntent(prepareIntent);
          return prepareIntent;
            } : undefined;
  const onMetaConnected = (connection: Parameters<ComponentProps<typeof MetaConnectDialog>["onConnected"]>[0]) => {
      if (connectionIntent.kind === "review_activation") {
        const campaign = campaigns.find((item) => item.id === connectionIntent.campaignId);
        if (campaign) void openActivationReview(campaign, connection);
      } else if (preparedDraftRef.current) {
        void finishDraftConnection(connection);
      } else {
        window.location.reload();
      }
  };
  return { connectBeforeStart, onMetaConnected };
}
