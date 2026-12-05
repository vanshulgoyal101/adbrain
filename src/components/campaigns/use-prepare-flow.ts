"use client";
import { isSignedOut } from "@/lib/signed-out";

import { campaignsTranslator } from "@/i18n/words";
import { useNotices } from "@/i18n/notices";
import { MetaConnectClientError } from "@/lib/meta-connect-ui/client";
import type { CampaignRecovery } from "@/lib/meta-connect-ui/recovery";

import type { Dispatch, RefObject, SetStateAction } from "react";
import type { WeeklyCapNotice } from "@/lib/campaign/spend";
import type { Business } from "@/lib/types";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { ComposerSetup } from "@/components/campaigns/types";
import { type PrepareReviewState } from "@/components/campaigns/prepare-review-panel";
import { weeklyCapWords } from "@/components/weekly-cap-line";
import { createMetaConnectClient } from "@/lib/meta-connect-ui/client";
import { buildCreateCampaignRequest, canStartCreate, isTerminalOperation, stableOperationKey } from "@/lib/meta-connect-ui/campaign-flow";
import type { DraftDTO, DraftInput, OperationDTO, ReviewDTO } from "@/lib/campaign/connect-contracts";
import { needsAudiencePlan } from "@/lib/campaign/audience-plan";
import { draftForSelection } from "@/lib/campaign/draft-name";
import { saveLeadFormMemory } from "@/lib/campaign/campaigns-memory";

// #681: a draft past its 7 days, or removed in another tab, can't be updated; the owner's current choices go into a new one.
export async function saveOverDraft(client: ReturnType<typeof createMetaConnectClient>, previous: DraftDTO | null | undefined, input: DraftInput, signal?: AbortSignal): Promise<DraftDTO> {
  if (!previous) return client.saveDraft(input, signal);
  try {
    return await client.updateDraft(previous.draftId, previous.version, input, signal);
  } catch (reason) {
    if (!(reason instanceof MetaConnectClientError && reason.code === "NOT_FOUND")) throw reason;
    return client.saveDraft(input, signal);
  }
}

export type PrepareFlowContext = {
  isPreparing: () => boolean;
  unresolvedRecovery: () => boolean;
  failAt: (at: "leadform" | "budget" | "ads" | "composer" | "review", message: string) => void;
  clearErrors: () => void;
  setNotice: (value: SetStateAction<string | null>) => void;
  setPrepareReview: (value: SetStateAction<PrepareReviewState | null>) => void;
  selected: Set<string>;
  pilotLimitError: string | null;
  budget: number;
  composerCap: WeeklyCapNotice | null;
  manualDraftInput: (requireComplete?: boolean) => DraftInput;
  tc: ReturnType<typeof campaignsTranslator>;
  connectedForDraft: boolean;
  beginPreparation: () => AbortSignal;
  business: Business;
  recommendAudience: (input: DraftInput, signal: AbortSignal, reuseBackground?: boolean) => Promise<DraftInput>;
  setPreparationStage: (signal: AbortSignal, label: string) => void;
  preparedDraftRef: RefObject<DraftDTO | null>;
  savedDrafts: DraftDTO[];
  recoveryRef: RefObject<CampaignRecovery | null>;
  setSavedDrafts: Dispatch<SetStateAction<DraftDTO[]>>;
  saveRecovery: (recovery: CampaignRecovery) => void;
  leadFormMemoryKey: string;
  setOperation: (value: SetStateAction<{ operationId: string; businessId: string; state: "running" | "failed" | "succeeded" | "pending" | "needs_reconciliation"; campaignId: string | null; blockers: { code: "UNAUTHENTICATED" | "NOT_FOUND" | "FORBIDDEN" | "INVALID_INPUT" | "CONFLICT" | "RATE_LIMITED" | "UNAVAILABLE" | "REAUTH_REQUIRED" | "ATTEMPT_EXPIRED" | "DISCOVERY_INCOMPLETE" | "MISSING_PERMISSION" | "ACCOUNT_RESTRICTED" | "BILLING_REQUIRED" | "UNSUPPORTED_CURRENCY" | "SETUP_REQUIRED" | "PREFLIGHT_BLOCKED" | "RECONCILIATION_REQUIRED" | "SMOKE_FENCE"; message: string; action: { kind: "reconnect"; } | { kind: "retry_check"; } | { kind: "choose_assets"; } | { kind: "contact_admin"; } | { kind: "open_brand"; } | { kind: "open_meta"; url: string; label: string; } | null; reason?: "REVIEW_NO_META_CONNECTION" | "REVIEW_CURRENCY" | "REVIEW_META_ACCESS" | "REVIEW_CREATIVES" | "REVIEW_WHATSAPP_NOT_LINKED" | "REVIEW_WHATSAPP_CHOOSE" | "REVIEW_NO_LEAD_FORM" | "REVIEW_NO_WEBSITE" | "REVIEW_WEBSITE_UNREACHABLE" | "REVIEW_BUDGET" | "REVIEW_NO_AGE_RANGE" | "REVIEW_RADIUS" | "REVIEW_CITY_RADIUS" | "REVIEW_AREAS_UNRESOLVED" | "REVIEW_NO_AUDIENCE" | "REVIEW_AD_POLICY" | "REVIEW_INTERESTS_UNRESOLVED" | "REVIEW_WHATSAPP_MESSAGE" | "REVIEW_MEDIA_RIGHTS" | "REVIEW_TRACKING" | "REVIEW_GOAL_WORDS" | undefined; }[]; } | null>) => void;
  operationRef: RefObject<{ reviewKey: string; idempotencyKey: string; } | null>;
  setRecoveryPending: (value: SetStateAction<boolean>) => void;
  setConnectedForDraft: (value: SetStateAction<boolean>) => void;
  setConnectionIntent: (value: SetStateAction<{ kind: "setup"; } | { kind: "prepare_campaign"; draftId: string; draftVersion: number; } | { kind: "review_activation"; campaignId: string; }>) => void;
  setConnectOpen: (value: SetStateAction<boolean>) => void;
  loadPrepareReview: (draft: DraftDTO, connection: Extract<PrepareReviewState, { status: "checking" }>["connection"], signal?: AbortSignal) => Promise<void>;
  finishPreparation: (signal: AbortSignal) => void;
  newCampaign: { creativeIds: string[]; review?: boolean | undefined; budget?: number | undefined; } | undefined;
  initialSetup: ComposerSetup | undefined;
  recoveryPending: boolean;
  videosReady: boolean;
  destination: "whatsapp" | "instant_form" | "website";
  leadFormId: string;
  formsError: string | null;
  whatsappStatus: { state: string; businessUnavailable?: boolean } | null;
  showComposer: boolean;
  operationControllerRef: RefObject<AbortController | null>;
  setOperationChecking: (value: SetStateAction<boolean>) => void;
  acceptOperation: (next: { operationId: string; businessId: string; state: "running" | "failed" | "succeeded" | "pending" | "needs_reconciliation"; campaignId: string | null; blockers: { code: "UNAUTHENTICATED" | "NOT_FOUND" | "FORBIDDEN" | "INVALID_INPUT" | "CONFLICT" | "RATE_LIMITED" | "UNAVAILABLE" | "REAUTH_REQUIRED" | "ATTEMPT_EXPIRED" | "DISCOVERY_INCOMPLETE" | "MISSING_PERMISSION" | "ACCOUNT_RESTRICTED" | "BILLING_REQUIRED" | "UNSUPPORTED_CURRENCY" | "SETUP_REQUIRED" | "PREFLIGHT_BLOCKED" | "RECONCILIATION_REQUIRED" | "SMOKE_FENCE"; message: string; action: { kind: "reconnect"; } | { kind: "retry_check"; } | { kind: "choose_assets"; } | { kind: "contact_admin"; } | { kind: "open_brand"; } | { kind: "open_meta"; url: string; label: string; } | null; reason?: "REVIEW_NO_META_CONNECTION" | "REVIEW_CURRENCY" | "REVIEW_META_ACCESS" | "REVIEW_CREATIVES" | "REVIEW_WHATSAPP_NOT_LINKED" | "REVIEW_WHATSAPP_CHOOSE" | "REVIEW_NO_LEAD_FORM" | "REVIEW_NO_WEBSITE" | "REVIEW_WEBSITE_UNREACHABLE" | "REVIEW_BUDGET" | "REVIEW_NO_AGE_RANGE" | "REVIEW_RADIUS" | "REVIEW_CITY_RADIUS" | "REVIEW_AREAS_UNRESOLVED" | "REVIEW_NO_AUDIENCE" | "REVIEW_AD_POLICY" | "REVIEW_INTERESTS_UNRESOLVED" | "REVIEW_WHATSAPP_MESSAGE" | "REVIEW_MEDIA_RIGHTS" | "REVIEW_TRACKING" | "REVIEW_GOAL_WORDS" | undefined; }[]; }) => void;
  prepareReview: PrepareReviewState | null;
  operation: { operationId: string; businessId: string; state: "running" | "failed" | "succeeded" | "pending" | "needs_reconciliation"; campaignId: string | null; blockers: { code: "UNAUTHENTICATED" | "NOT_FOUND" | "FORBIDDEN" | "INVALID_INPUT" | "CONFLICT" | "RATE_LIMITED" | "UNAVAILABLE" | "REAUTH_REQUIRED" | "ATTEMPT_EXPIRED" | "DISCOVERY_INCOMPLETE" | "MISSING_PERMISSION" | "ACCOUNT_RESTRICTED" | "BILLING_REQUIRED" | "UNSUPPORTED_CURRENCY" | "SETUP_REQUIRED" | "PREFLIGHT_BLOCKED" | "RECONCILIATION_REQUIRED" | "SMOKE_FENCE"; message: string; action: { kind: "reconnect"; } | { kind: "retry_check"; } | { kind: "choose_assets"; } | { kind: "contact_admin"; } | { kind: "open_brand"; } | { kind: "open_meta"; url: string; label: string; } | null; reason?: "REVIEW_NO_META_CONNECTION" | "REVIEW_CURRENCY" | "REVIEW_META_ACCESS" | "REVIEW_CREATIVES" | "REVIEW_WHATSAPP_NOT_LINKED" | "REVIEW_WHATSAPP_CHOOSE" | "REVIEW_NO_LEAD_FORM" | "REVIEW_NO_WEBSITE" | "REVIEW_WEBSITE_UNREACHABLE" | "REVIEW_BUDGET" | "REVIEW_NO_AGE_RANGE" | "REVIEW_RADIUS" | "REVIEW_CITY_RADIUS" | "REVIEW_AREAS_UNRESOLVED" | "REVIEW_NO_AUDIENCE" | "REVIEW_AD_POLICY" | "REVIEW_INTERESTS_UNRESOLVED" | "REVIEW_WHATSAPP_MESSAGE" | "REVIEW_MEDIA_RIGHTS" | "REVIEW_TRACKING" | "REVIEW_GOAL_WORDS" | undefined; }[]; } | null;
  setCreating: (value: SetStateAction<boolean>) => void;
  setSendingNew: (value: SetStateAction<boolean>) => void;
  setRetryAllowed: (value: SetStateAction<boolean>) => void;
  setShowComposer: (value: SetStateAction<boolean>) => void;
  setError: (value: SetStateAction<string | null>) => void;
  tn: ReturnType<typeof useNotices>;
  restoreDraft: (draft: DraftDTO) => void;
  refreshDraftForms: (signal?: AbortSignal | undefined) => Promise<void>;
};

export function usePrepareFlow(c: PrepareFlowContext) {
  const { isPreparing, unresolvedRecovery, failAt, clearErrors, setNotice, setPrepareReview, selected, pilotLimitError, budget, composerCap, manualDraftInput, tc, connectedForDraft, beginPreparation, business, recommendAudience, setPreparationStage, preparedDraftRef, savedDrafts, recoveryRef, setSavedDrafts, saveRecovery, leadFormMemoryKey, setOperation, operationRef, setRecoveryPending, setConnectedForDraft, setConnectionIntent, setConnectOpen, loadPrepareReview, finishPreparation, newCampaign, initialSetup, recoveryPending, videosReady, destination, leadFormId, formsError, whatsappStatus, showComposer, operationControllerRef, setOperationChecking, acceptOperation, prepareReview, operation, setCreating, setSendingNew, setRetryAllowed, setShowComposer, setError, tn, restoreDraft, refreshDraftForms } = c;
  async function prepareManualCampaign(reviewAfterSave = true) {
    if (isPreparing()) return;
    if (unresolvedRecovery()) {
      failAt("composer", "Check the existing campaign operation before preparing another campaign.");
      return;
    }
    clearErrors();
    setNotice(null);
    setPrepareReview(null);
    if (reviewAfterSave && selected.size === 0) {
      failAt("ads", "Choose at least one ad to send to Meta.");
      return;
    }
    if (reviewAfterSave && pilotLimitError) {
      const field = document.getElementById("campaign-ad-picker")?.querySelector<HTMLElement>('button[aria-pressed]');
      field?.scrollIntoView?.({ block: "center" });
      field?.focus();
      return;
    }
    if (reviewAfterSave && budget <= 0) {
      failAt("budget", "Set a daily budget above ₹0.");
      return;
    }
    if (reviewAfterSave && composerCap?.exceeds) {
      failAt("budget", weeklyCapWords(composerCap));
      return;
    }
    let input: DraftInput;
    try {
      input = manualDraftInput(reviewAfterSave);
    } catch (reason) {
      if (!isSignedOut(reason)) failAt("composer", reason instanceof Error ? reason.message : tc("notices.detailsIncomplete"));
      return;
    }
    if (reviewAfterSave && connectedForDraft && (input.destination ?? "instant_form") === "instant_form" && !input.leadFormId) {
      failAt("leadform", "Choose a lead form before preparing campaign review.");
      return;
    }
    const signal = beginPreparation();
    const client = createMetaConnectClient();
    // #366: the connection check doesn't depend on the plan or the draft, so it runs alongside them.
    const connectionCheck = reviewAfterSave ? client.status(business.id, signal) : null;
    connectionCheck?.catch(() => {});
    try {
      if (reviewAfterSave && needsAudiencePlan(input)) {
        input = await recommendAudience(input, signal, true);
      }
      signal.throwIfAborted();
      setPreparationStage(signal, "Saving draft...");
      // #1151: the same ads prepared again update their saved draft instead of adding another.
      const previous = preparedDraftRef.current ?? draftForSelection(savedDrafts, input.creativeIds);
      const over = recoveryRef.current?.request ? null : previous;
      const draft = await saveOverDraft(client, over, input, signal);
      if (over && over.draftId !== draft.draftId) setSavedDrafts((drafts) => drafts.filter((saved) => saved.draftId !== over.draftId));
      signal.throwIfAborted();
      saveRecovery({ draft, request: null, operationId: null });
      if (reviewAfterSave && (input.destination ?? "instant_form") === "instant_form") saveLeadFormMemory(leadFormMemoryKey, input.leadFormId);
      setOperation(null);
      operationRef.current = null;
      setRecoveryPending(false);
      preparedDraftRef.current = draft;
      if (!reviewAfterSave || !connectionCheck) { setPrepareReview(null); setNotice("Campaign draft saved."); return; }
      setPreparationStage(signal, "Checking Meta connection...");
      const connection = await connectionCheck;
      signal.throwIfAborted();
      setConnectedForDraft(connection.authorization === "connected" && Boolean(connection.selected));
      if (connection.authorization !== "connected" || !connection.selected) {
        setConnectionIntent({ kind: "setup" });
        setConnectOpen(true);
        return;
      }
      setPreparationStage(signal, "Checking campaign readiness...");
      await loadPrepareReview(draft, connection, signal);
    } catch (reason) {
      if (!signal.aborted) if (!isSignedOut(reason)) failAt("composer", reason instanceof Error ? reason.message : tc("notices.draftSaveFailed"));
    } finally {
      finishPreparation(signal);
    }
  }

  // #1004: from Create's 'Review this ad', the same prepare as the Review button runs once, after the
  // WhatsApp check, once WhatsApp has a ready number (#1171: else its checklist shows first) or, for a form,
  // a lead form is chosen or its error shown.
  const autoReviewRef = useRef(Boolean(newCampaign?.review) && !initialSetup);
  const [autoReviewPending, setAutoReviewPending] = useState(Boolean(newCampaign?.review) && !initialSetup);
  const autoReview = useEffectEvent(() => {
    if (!autoReviewRef.current || recoveryPending || unresolvedRecovery() || isPreparing() || !videosReady) return;
    if (selected.size === 0 || (destination === "instant_form" && !leadFormId && !formsError)) return;
    if (destination === "whatsapp" && whatsappStatus?.state !== "ready") return;
    autoReviewRef.current = false;
    setAutoReviewPending(false);
    void prepareManualCampaign();
  });
  useEffect(() => {
    if (!showComposer || !connectedForDraft || whatsappStatus === null) return;
    const timer = window.setTimeout(autoReview, 0);
    return () => window.clearTimeout(timer);
  }, [showComposer, connectedForDraft, whatsappStatus, recoveryPending, selected, destination, leadFormId, formsError, videosReady]);

  function stableIdempotencyKey(review: ReviewDTO): string {
    const next = stableOperationKey(operationRef.current, review, () => crypto.randomUUID());
    operationRef.current = next;
    return next.idempotencyKey;
  }

  async function pollOperation(operationId: string): Promise<OperationDTO | null> {
    const controller = operationControllerRef.current;
    if (!controller) return null;
    setOperationChecking(true);
    try {
      for (let attempt = 0; attempt < 60; attempt += 1) {
        const next = await createMetaConnectClient().operation(operationId, controller.signal);
        acceptOperation(next);
        if (isTerminalOperation(next)) return next;
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 1000);
          controller.signal.addEventListener("abort", () => {
            window.clearTimeout(timer);
            resolve();
          }, { once: true });
        });
        if (controller.signal.aborted) return null;
      }
      failAt("review", "Campaign creation is still processing. Check the operation status before taking another action.");
      return null;
    } catch (reason) {
      if (!controller.signal.aborted) {
        if (!isSignedOut(reason)) failAt("review", reason instanceof Error ? reason.message : tc("notices.operationStatusUnavailable"));
      }
      return null;
    } finally {
      setOperationChecking(false);
    }
  }

  async function createPreparedCampaign() {
    if (!prepareReview || prepareReview.status !== "ready") return;
    const { draft, review } = prepareReview;
    if (!review.canCreatePaused || !review.planHash || !review.selected || review.blockers.length) {
      failAt("review", "Resolve the campaign review blockers before creating.");
      return;
    }
    if (composerCap?.exceeds) {
      failAt("budget", weeklyCapWords(composerCap));
      return;
    }
    if (!canStartCreate(operation)) return;
    clearErrors();
    setNotice(null);
    setCreating(true);
    setSendingNew(!recoveryRef.current?.request);
    operationControllerRef.current?.abort();
    const controller = new AbortController();
    operationControllerRef.current = controller;
    try {
      const request = recoveryRef.current?.request ?? buildCreateCampaignRequest(business.id, draft, review, stableIdempotencyKey(review));
      saveRecovery({ draft: recoveryRef.current?.request ? recoveryRef.current.draft : draft, request, operationId: recoveryRef.current?.operationId ?? null });
      setRecoveryPending(true);
      setRetryAllowed(false);
      const next = await createMetaConnectClient().createCampaign(
        request,
        controller.signal,
      );
      acceptOperation(next);
      if (next.state === "succeeded") {
        setNotice("Paused campaign created. Review it before activating spend.");
        setShowComposer(false);
      } else if (next.state === "needs_reconciliation") {
        failAt("review", "Campaign creation needs reconciliation. Do not retry the create operation.");
      } else if (next.state === "pending" || next.state === "running") {
        await pollOperation(next.operationId);
      }
    } catch (reason) {
      if (!controller.signal.aborted) {
        if (!isSignedOut(reason)) failAt("review", reason instanceof Error ? reason.message : tc("notices.creationNotStarted"));
      }
    } finally {
      setCreating(false);
      setSendingNew(false);
    }
  }

  async function checkExistingOperation() {
    if (!operation && recoveryRef.current?.request) {
      setOperationChecking(true);
      try {
        const next = await createMetaConnectClient().operationForRequest(business.id, recoveryRef.current.request.idempotencyKey);
        if (next) acceptOperation(next);
        else { setRetryAllowed(true); setNotice("No operation is recorded yet. Retrying will reuse the original request."); }
      } catch (reason) { if (!isSignedOut(reason)) failAt("review", reason instanceof Error ? reason.message : tc("notices.operationStatusShort")); }
      finally { setOperationChecking(false); }
      return;
    }
    if (!operation || ["succeeded", "failed", "needs_reconciliation"].includes(operation.state)) return;
    operationControllerRef.current?.abort();
    operationControllerRef.current = new AbortController();
    await pollOperation(operation.operationId);
  }

  async function handleGuidedDraft(draft: DraftDTO) {
    if (unresolvedRecovery()) {
      setError(tn("goLive.checkBeforePrepare"));
      return;
    }
    saveRecovery({ draft, request: null, operationId: null });
    setRecoveryPending(false);
    preparedDraftRef.current = draft;
    restoreDraft(draft);
    setOperation(null);
    operationRef.current = null;
    clearErrors();
    try {
      const connection = await createMetaConnectClient().status(business.id);
      if (connection.authorization !== "connected" || !connection.selected) {
        setConnectionIntent({ kind: "setup" });
        setConnectOpen(true);
        return;
      }
      if ((draft.input.destination ?? "instant_form") === "instant_form") await refreshDraftForms();
      await loadPrepareReview(draft, connection);
    } catch (reason) {
      if (!isSignedOut(reason)) setError(reason instanceof Error ? reason.message : tc("notices.reviewOpenFailed"));
    }
  }
  return { prepareManualCampaign, checkExistingOperation, createPreparedCampaign, autoReviewPending, handleGuidedDraft };
}
