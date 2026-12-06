"use client";
import { failureText } from "@/lib/failure-text";
import { isSignedOut } from "@/lib/signed-out";
import type { WhatsAppLanguage } from "@/lib/campaign/whatsapp-greeting";

import type { useRouter } from "next/navigation";
import type { Business } from "@/lib/types";

import type { Dispatch, RefObject, SetStateAction } from "react";

import { flushSync } from "react-dom";
import { useWhatsAppNumberSelection } from "@/components/whatsapp-number-picker";
import { quotedAsk, withQuestionsLastLine } from "@/lib/campaign/whatsapp-greeting";
import { updateCreativeCopy } from "@/app/(app)/studio/actions";
import type { EditableCopy } from "@/lib/creative/concept";
import { redrewChatNumber } from "@/lib/creative/chat-number";
import { type TargetingValue } from "@/components/targeting-controls";
import { useActivationReview } from "@/components/campaigns/use-activation-review";
import { useBackgroundAudiencePlan } from "@/components/campaigns/use-background-audience-plan";
import { type PrepareReviewState } from "@/components/campaigns/prepare-review-panel";
import { type ComposerDestination } from "@/components/campaign-destination";
import { savedAdText } from "@/components/creative-copy-editor";
import { createMetaConnectClient, MetaConnectClientError } from "@/lib/meta-connect-ui/client";
import type { DraftDTO, DraftInput, OperationDTO } from "@/lib/campaign/connect-contracts";
import { fetchAudiencePlan, needsAudiencePlan, plannedTargeting } from "@/lib/campaign/audience-plan";
import { targetingFromEditor, targetingToEditor } from "@/lib/campaign/editor-targeting";
import { buildManualDraftInput } from "@/lib/campaign/manual-draft-input";
import type { ConnectionDTO } from "@/lib/meta/connect-contracts";
import type { Creative } from "@/lib/types";
import { campaignsTranslator } from "@/i18n/words";
import { useNotices } from "@/i18n/notices";
import { type CampaignRecovery } from "@/lib/meta-connect-ui/recovery";
import { audiencePlanKey } from "@/lib/campaign/campaigns-memory";

export type ComposerActionsContext = {
  setConnectedForDraft: (value: SetStateAction<boolean>) => void;
  setReviewConnection: ReturnType<typeof useActivationReview>["setReviewConnection"];
  setConnectOpen: (value: SetStateAction<boolean>) => void;
  setPrepareReview: (value: SetStateAction<PrepareReviewState | null>) => void;
  setShowComposer: (value: SetStateAction<boolean>) => void;
  setFormsRetry: (value: SetStateAction<number>) => void;
  setNotice: (value: SetStateAction<string | null>) => void;
  destination: "whatsapp" | "instant_form" | "website";
  recoveryRef: RefObject<CampaignRecovery | null>;
  saveRecovery: (recovery: CampaignRecovery) => void;
  setOperation: Dispatch<SetStateAction<OperationDTO | null>>;
  setRecoveryPending: (value: SetStateAction<boolean>) => void;
  setRetryAllowed: (value: SetStateAction<boolean>) => void;
  router: ReturnType<typeof useRouter>;
  operation: OperationDTO | null;
  setError: (value: SetStateAction<string | null>) => void;
  tn: ReturnType<typeof useNotices>;
  destinationChosenRef: RefObject<boolean>;
  setDestination: (value: SetStateAction<ComposerDestination>) => void;
  jumpToFix: (targets: string[]) => void;
  setConnectionIntent: (value: SetStateAction<{ kind: "setup"; } | { kind: "prepare_campaign"; draftId: string; draftVersion: number; } | { kind: "review_activation"; campaignId: string; }>) => void;
  business: Business;
  tc: ReturnType<typeof campaignsTranslator>;
  placedError: { at: "leadform" | "budget" | "ads" | "composer" | "review"; message: string; } | null;
  setPlacedError: (value: SetStateAction<{ at: "leadform" | "budget" | "ads" | "composer" | "review"; message: string; } | null>) => void;
  setSelected: (value: SetStateAction<Set<string>>) => void;
  selected: Set<string>;
  budget: number;
  name: string;
  draftGoal: string;
  preparedDraftRef: RefObject<DraftDTO | null>;
  creationMode: string;
  leadFormId: string;
  websiteGoal: "visits" | "leads" | "sales";
  whatsappSelection: ReturnType<typeof useWhatsAppNumberSelection>;
  whatsappLanguage: WhatsAppLanguage;
  whatsappMessage: { greeting: string; opening: { kind: "prefill"; prefill: string; callButton: boolean; } | { kind: "ice_breakers"; questions: string[]; }; language: "en" | "hi" | "pa" | "hinglish"; } | null;
  targeting: TargetingValue;
  plannedAreas: string[];
  plannedExclusions: string[];
  abTest: boolean;
  internal: boolean;
  noFacebookReels: boolean;
  animateImage: boolean;
  showComposer: boolean;
  pilotLimitError: string | null;
  isPreparing: () => boolean;
  setPreparationStage: (signal: AbortSignal, label: string) => void;
  setTargeting: (value: SetStateAction<TargetingValue>) => void;
  setIncludedNames: (value: SetStateAction<string>) => void;
  setExcludedNames: (value: SetStateAction<string>) => void;
  clearErrors: () => void;
  beginPreparation: () => AbortSignal;
  failAt: (at: "leadform" | "budget" | "ads" | "composer" | "review", message: string) => void;
  finishPreparation: (signal: AbortSignal) => void;
  rewritingAsks: boolean;
  setRewritingAsks: (value: SetStateAction<boolean>) => void;
  savedPickerAds: Creative[];
  adLanguages: (ads: Creative[]) => (string | null)[];
  setEditedAds: Dispatch<SetStateAction<Record<string, Creative>>>;
  prepareManualCampaign: (reviewAfterSave?: boolean) => Promise<void>;
};

export function useComposerActions(c: ComposerActionsContext) {
  const { setConnectedForDraft, setReviewConnection, setConnectOpen, setPrepareReview, setShowComposer, setFormsRetry, setNotice, destination, recoveryRef, saveRecovery, setOperation, setRecoveryPending, setRetryAllowed, router, operation, setError, tn, destinationChosenRef, setDestination, jumpToFix, setConnectionIntent, business, tc, placedError, setPlacedError, setSelected, selected, budget, name, draftGoal, preparedDraftRef, creationMode, leadFormId, websiteGoal, whatsappSelection, whatsappLanguage, whatsappMessage, targeting, plannedAreas, plannedExclusions, abTest, internal, noFacebookReels, animateImage, showComposer, pilotLimitError, isPreparing, setPreparationStage, setTargeting, setIncludedNames, setExcludedNames, clearErrors, beginPreparation, failAt, finishPreparation, rewritingAsks, setRewritingAsks, savedPickerAds, adLanguages, setEditedAds, prepareManualCampaign } = c;
  function finishDraftConnection(connection: ConnectionDTO) {
    setConnectedForDraft(true);
    setReviewConnection(connection);
    setConnectOpen(false);
    setPrepareReview(null);
    setShowComposer(true);
    setFormsRetry(current => current + 1);
    setNotice(destination === "whatsapp" ? "Meta connected. Check your WhatsApp number before continuing." : "Meta connected. Review your lead form before continuing.");
  }

  function acceptOperation(next: OperationDTO) {
    if (recoveryRef.current) saveRecovery({ ...recoveryRef.current, operationId: next.operationId });
    setOperation(next);
    setRecoveryPending(false);
    setRetryAllowed(false);
    if (next.state === "succeeded") {
      setNotice("Paused campaign created. Review it before activating spend.");
      setShowComposer(false);
      router.refresh();
    }
  }

  function unresolvedRecovery() {
    return Boolean(recoveryRef.current?.request && (!operation || !["succeeded", "failed"].includes(operation.state)));
  }

  function switchDestination(value: ComposerDestination) {
    if (unresolvedRecovery()) { setError(tn("goLive.checkBeforeDestination")); return; }
    destinationChosenRef.current = true;
    flushSync(() => { setDestination(value); setPrepareReview(null); });
    jumpToFix([`destination-${value}`]);
  }

  function openConnect() {
    if (unresolvedRecovery()) { setError(tn("goLive.checkBeforeConnect")); return; }
    setConnectionIntent({ kind: "setup" });
    setPrepareReview(null);
    setConnectOpen(true);
  }

  async function loadPrepareReview(
    draft: DraftDTO,
    connection: ConnectionDTO,
    signal?: AbortSignal,
  ): Promise<void> {
    setPrepareReview({ status: "checking", draft, connection });
    try {
      const review = await createMetaConnectClient().preflight(
        business.id,
        draft.draftId,
        draft.version,
        signal,
      );
      signal?.throwIfAborted();
      setPrepareReview({ status: "ready", draft, connection, review });
      if (redrewChatNumber(review.planWarnings)) router.refresh(); // #2274: show the redrawn pictures
    } catch (reason: unknown) {
      if (signal?.aborted) throw reason;
      setPrepareReview({
        status: "blocked",
        draft,
        connection,
        message:
          reason instanceof MetaConnectClientError && reason.code === "CONFLICT"
            ? "This draft changed in another tab. Your local edits are preserved; reload the latest draft or resolve the conflict before continuing."
            : reason instanceof Error
              ? reason.message
              : tc("review.reviewUnavailable"),
      });
    }
  }

  function useSelectedAds(ids: string[]) {
    if (!unresolvedRecovery()) setPrepareReview(null);
    if (placedError?.at === "ads") setPlacedError(null);
    setSelected(new Set(ids));
  }

  function manualDraftInput(requireComplete = true): DraftInput {
    if (requireComplete && selected.size === 0) throw new Error(tn("goLive.selectCreative"));
    if (requireComplete && budget <= 0) throw new Error(tn("goLive.enterBudget"));
    return buildManualDraftInput({
      businessId: business.id,
      name,
      goal: draftGoal || name,
      mode: preparedDraftRef.current?.input.mode === "guided" || creationMode === "guided" ? "guided" : "manual",
      creativeIds: [...selected],
      dailyBudgetRupees: budget,
      leadFormId,
      destination,
      websiteGoal,
      ...whatsappSelection.draft,
      whatsappLanguage,
      whatsappMessage,
      targeting: targetingFromEditor(targeting, plannedAreas, plannedExclusions),
      abTest,
      excludeFacebookReels: internal && noFacebookReels,
      animateImage: internal && animateImage,
    });
  }

    const backgroundPlanKey = (() => {
    if (!showComposer || creationMode !== "manual" || selected.size === 0 || pilotLimitError) return null;
    try {
      const planned = { goal: draftGoal, creativeIds: [...selected], targeting: targetingFromEditor(targeting, plannedAreas, plannedExclusions), destination };
      return needsAudiencePlan(planned) ? audiencePlanKey(planned) : null;
    } catch {
      return null;
    }
  })();
  const takeBackgroundPlan = useBackgroundAudiencePlan({
    planKey: backgroundPlanKey,
    pilotLimitError,
    goal: draftGoal,
    canStart: () => !isPreparing() && !unresolvedRecovery(),
    buildInput: () => manualDraftInput(false),
  });

  async function recommendAudience(input: DraftInput, signal: AbortSignal, reuseBackground = false): Promise<DraftInput> {
    setPreparationStage(signal, "Recommending audience...");
    const background = reuseBackground ? takeBackgroundPlan(input, signal) : null;
    const reply = (background && await background) || await fetchAudiencePlan((...args) => fetch(...args), input, signal);
    signal.throwIfAborted();
    const { targeting: recommended, notice } = plannedTargeting(input, reply);
    if (notice) setNotice(notice);
    setTargeting(targetingToEditor(recommended));
    setIncludedNames((recommended.location?.includedNames ?? []).join("\n"));
    setExcludedNames((recommended.location?.excludedNames ?? []).join("\n"));
    setPrepareReview(null);
    return { ...input, targeting: recommended };
  }

  async function requestAudienceRecommendation(field?: "location" | "age") {
    if (unresolvedRecovery() || isPreparing()) return;
    clearErrors();
    setNotice(null);
    setPrepareReview(null);
    const signal = beginPreparation();
    try {
      const input = manualDraftInput();
      if (field === "location") {
        input.targeting.location = { ...input.targeting.location, mode: "ai", included: [], includedNames: [] };
      }
      if (field === "age") {
        input.targeting.age = { ...input.targeting.age, mode: "ai" };
        if (input.targeting.location?.included?.length || input.targeting.location?.includedNames?.length) {
          input.targeting.location = { ...input.targeting.location, mode: "manual" };
        }
      }
      await recommendAudience(input, signal);
    } catch (reason) {
      if (!signal.aborted) if (!isSignedOut(reason)) failAt("composer", failureText(reason, tc("notices.audienceSuggestFailed")));
    } finally {
      finishPreparation(signal);
    }
  }

  /** #1198: Quick questions show no ready message, so the chosen ads stop quoting one; then Review runs again. */
  async function rewriteQuotedAsks(creativeIds: string[]) {
    if (rewritingAsks || unresolvedRecovery()) return;
    setRewritingAsks(true);
    try {
      for (const ad of savedPickerAds.filter((item) => creativeIds.includes(item.id) && quotedAsk(item.primary_text))) {
        const primaryText = withQuestionsLastLine(ad.primary_text ?? "", adLanguages([ad])[0]);
        const text = savedAdText(ad);
        const result = await updateCreativeCopy(ad.id, { ...text, cta: text.cta as EditableCopy["cta"], primary_text: primaryText });
        if (!result.ok) { failAt("review", result.error ?? tn("goLive.adChangeFailed")); return; }
        setEditedAds((current) => ({ ...current, [ad.id]: { ...ad, ...result.creative, primary_text: result.creative?.primary_text ?? primaryText } }));
      }
      await prepareManualCampaign();
    } catch {
      failAt("review", "The ad couldn't be changed. Edit its last line, then check again.");
    } finally {
      setRewritingAsks(false);
    }
  }
  return { unresolvedRecovery, manualDraftInput, recommendAudience, loadPrepareReview, acceptOperation, openConnect, switchDestination, rewriteQuotedAsks, finishDraftConnection, requestAudienceRecommendation, useSelectedAds };
}
