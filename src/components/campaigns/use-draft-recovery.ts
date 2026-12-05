"use client";

import type { WebsiteGoal } from "@/lib/types/campaign";
import type { ConfirmOptions } from "@/components/ui/confirm-dialog";

import type { Dispatch, RefObject, SetStateAction } from "react";
import type { Business } from "@/lib/types";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useWhatsAppNumberSelection } from "@/components/whatsapp-number-picker";
import { type WhatsAppLanguage } from "@/lib/campaign/whatsapp-greeting";
import { defaultTargeting, type TargetingValue } from "@/components/targeting-controls";
import { fetchDraftForms, useComposerLookups } from "@/components/campaigns/use-composer-lookups";
import { type PrepareReviewState } from "@/components/campaigns/prepare-review-panel";
import { brandDestination } from "@/lib/brand/usable";
import { type ComposerDestination } from "@/components/campaign-destination";
import { createMetaConnectClient, MetaConnectClientError } from "@/lib/meta-connect-ui/client";
import type { DraftDTO, OperationDTO } from "@/lib/campaign/connect-contracts";
import { targetingToEditor } from "@/lib/campaign/editor-targeting";
import type { Campaign } from "@/lib/types";
import { campaignsTranslator } from "@/i18n/words";
import { useNotices } from "@/i18n/notices";
import type { RerunPrefill } from "@/lib/campaign/rerun";
import { readCampaignRecovery, writeCampaignRecovery, type CampaignRecovery } from "@/lib/meta-connect-ui/recovery";
import { keptLeadForm, readLeadFormMemory } from "@/lib/campaign/campaigns-memory";

export type DraftRecoveryContext = {
  setName: (value: SetStateAction<string | null>) => void;
  setSelected: (value: SetStateAction<Set<string>>) => void;
  setBudget: (value: SetStateAction<number>) => void;
  setLeadFormId: (value: SetStateAction<string>) => void;
  setDestination: (value: SetStateAction<ComposerDestination>) => void;
  setWebsiteGoal: (value: SetStateAction<WebsiteGoal>) => void;
  whatsappSelection: ReturnType<typeof useWhatsAppNumberSelection>;
  setWhatsAppLanguage: (value: SetStateAction<WhatsAppLanguage>) => void;
  setWhatsAppMessage: (value: SetStateAction<{ greeting: string; opening: { kind: "prefill"; prefill: string; callButton: boolean; } | { kind: "ice_breakers"; questions: string[]; }; language: "en" | "hi" | "pa" | "hinglish"; } | null>) => void;
  destinationChosenRef: RefObject<boolean>;
  setAbTest: (value: SetStateAction<boolean>) => void;
  setAnimateImage: (value: SetStateAction<boolean>) => void;
  setNoFacebookReels: (value: SetStateAction<boolean>) => void;
  setCreationMode: (value: SetStateAction<string>) => void;
  setDraftGoal: (value: SetStateAction<string>) => void;
  setIncludedNames: (value: SetStateAction<string>) => void;
  setExcludedNames: (value: SetStateAction<string>) => void;
  setShowComposer: (value: SetStateAction<boolean>) => void;
  setTargeting: (value: SetStateAction<TargetingValue>) => void;
  availableForms: { id: string; name: string; status: string; }[];
  formsLoadFailed: string;
  setAvailableForms: (value: SetStateAction<{ id: string; name: string; status: string; }[]>) => void;
  leadFormMemoryKey: string;
  showComposer: boolean;
  connectedForDraft: boolean;
  business: Business;
  destination: "whatsapp" | "instant_form" | "website";
  formsUnavailable: string;
  draftsLoadFailed: string;
  formsRetry: number;
  setFormsLoading: (value: SetStateAction<boolean>) => void;
  setFormsError: (value: SetStateAction<string | null>) => void;
  setSavedDrafts: Dispatch<SetStateAction<DraftDTO[]>>;
  setError: (value: SetStateAction<string | null>) => void;
  recoveryKey: string;
  fromReview: boolean;
  recoveryRef: RefObject<CampaignRecovery | null>;
  preparedDraftRef: RefObject<DraftDTO | null>;
  setRecoveryPending: (value: SetStateAction<boolean>) => void;
  operationRef: RefObject<{ reviewKey: string; idempotencyKey: string; } | null>;
  setNotice: (value: SetStateAction<string | null>) => void;
  setOperation: Dispatch<SetStateAction<OperationDTO | null>>;
  setRetryAllowed: (value: SetStateAction<boolean>) => void;
  hadInitialSetup: boolean;
  setConnectedForDraft: (value: SetStateAction<boolean>) => void;
  setPrepareReview: (value: SetStateAction<PrepareReviewState | null>) => void;
  recoveryUnavailable: string;
  operationControllerRef: RefObject<AbortController | null>;
  preparing: boolean;
  creating: boolean;
  unresolvedRecovery: () => boolean;
  tn: ReturnType<typeof useNotices>;
  setDraftBusy: (value: SetStateAction<string | null>) => void;
  clearErrors: () => void;
  tc: ReturnType<typeof campaignsTranslator>;
  askConfirm: (options: ConfirmOptions) => Promise<boolean>;
  hasHistory: boolean;
  focusOnOpenRef: RefObject<boolean>;
  operation: OperationDTO | null;
  creationMode: string;
  nameInputRef: RefObject<HTMLInputElement | null>;
  selected: Set<string>;
  internal: boolean;
  noticeRef: RefObject<HTMLParagraphElement | null>;
};

export function useDraftRecovery(c: DraftRecoveryContext) {
  const { setName, setSelected, setBudget, setLeadFormId, setDestination, setWebsiteGoal, whatsappSelection, setWhatsAppLanguage, setWhatsAppMessage, destinationChosenRef, setAbTest, setAnimateImage, setNoFacebookReels, setCreationMode, setDraftGoal, setIncludedNames, setExcludedNames, setShowComposer, setTargeting, availableForms, formsLoadFailed, setAvailableForms, leadFormMemoryKey, showComposer, connectedForDraft, business, destination, formsUnavailable, draftsLoadFailed, formsRetry, setFormsLoading, setFormsError, setSavedDrafts, setError, recoveryKey, fromReview, recoveryRef, preparedDraftRef, setRecoveryPending, operationRef, setNotice, setOperation, setRetryAllowed, hadInitialSetup, setConnectedForDraft, setPrepareReview, recoveryUnavailable, operationControllerRef, preparing, creating, unresolvedRecovery, tn, setDraftBusy, clearErrors, tc, askConfirm, hasHistory, focusOnOpenRef, operation, creationMode, nameInputRef, selected, internal, noticeRef } = c;
  function restoreDraft(draft: DraftDTO) {
    const input = draft.input;
    setName(input.name);
    setSelected(new Set(input.creativeIds));
    setBudget(input.dailyBudgetRupees);
    setLeadFormId(input.leadFormId ?? "");
    setDestination(input.destination ?? "instant_form");
    setWebsiteGoal(input.websiteGoal ?? "visits");
    whatsappSelection.restore(input);
    setWhatsAppLanguage(input.whatsappLanguage ?? "ad");
    setWhatsAppMessage(input.whatsappMessage ?? null);
    destinationChosenRef.current = true;
    setAbTest(input.abTest);
    setAnimateImage(input.animateImage === true);
    setNoFacebookReels(input.excludeFacebookReels === true);
    setCreationMode("manual");
    setDraftGoal(input.goal);
    setIncludedNames((input.targeting.location?.includedNames ?? []).join("\n"));
    setExcludedNames((input.targeting.location?.excludedNames ?? []).join("\n"));
    setShowComposer(true);
    setTargeting(targetingToEditor(input.targeting));
  }

  async function refreshDraftForms(signal?: AbortSignal) {
    const forms = await fetchDraftForms<(typeof availableForms)[number]>(formsLoadFailed, signal);
    if (signal?.aborted) return;
    setAvailableForms(forms);
    setLeadFormId(current => keptLeadForm(current, forms, readLeadFormMemory(leadFormMemoryKey)));
  }

  useComposerLookups({
    ids: { businessId: business.id, ownerId: business.owner_id }, showComposer, connectedForDraft, destination, leadFormMemoryKey,
    formsLoadFailed, formsUnavailable, draftsLoadFailed, formsRetry, setAvailableForms, setLeadFormId, setFormsLoading, setFormsError,
    setSavedDrafts, setError,
  });

  useEffect(() => {
    const saved = readCampaignRecovery(window.sessionStorage, recoveryKey, business.id);
    if (!saved) return;
    // A fresh campaign from Review starts clean unless a launch is still in flight; the old draft stays in Saved drafts.
    if (fromReview && !saved.request) return;
    recoveryRef.current = saved;
    preparedDraftRef.current = saved.draft;
    const controller = new AbortController();
    void (async () => {
      setRecoveryPending(Boolean(saved.request));
      try {
        const client = createMetaConnectClient();
        if (saved.request) {
          const found = await client.operationForRequest(business.id, saved.request.idempotencyKey, controller.signal);
          if (controller.signal.aborted) return;
          if (found?.state === "succeeded") {
            // A finished launch is reported once; replaying it would reopen an already-sent draft.
            window.sessionStorage.removeItem(recoveryKey);
            recoveryRef.current = null;
            preparedDraftRef.current = null;
            operationRef.current = null;
            setRecoveryPending(false);
            setShowComposer(false);
            setNotice("Paused campaign created. Review it before activating spend.");
            return;
          }
          setOperation(found);
          setRecoveryPending(!found);
          setRetryAllowed(!found);
        }
        const draft = await client.draft(saved.draft.draftId, controller.signal).catch((reason: unknown) => {
          // #681: a draft that expired or was removed leaves nothing to recover; without this the tab kept failing "Draft not found." on every load and Review.
          if (saved.request || !(reason instanceof MetaConnectClientError && reason.code === "NOT_FOUND")) throw reason;
          return null;
        });
        if (controller.signal.aborted) return;
        if (!draft) {
          window.sessionStorage.removeItem(recoveryKey);
          recoveryRef.current = null;
          preparedDraftRef.current = null;
          return;
        }
        if (!hadInitialSetup || saved.request) restoreDraft(draft);
        preparedDraftRef.current = draft;
        const connection = await client.status(business.id, controller.signal);
        if (controller.signal.aborted) return;
        setConnectedForDraft(connection.authorization === "connected" && Boolean(connection.selected));
        if (!saved.request) return;
        const review = await client.preflight(business.id, draft.draftId, draft.version, controller.signal);
        if (!controller.signal.aborted) setPrepareReview({ status: "ready", draft, connection, review });
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : recoveryUnavailable);
      }
    })();
    return () => { controller.abort(); operationControllerRef.current?.abort(); };
  }, [business.id, recoveryKey, hadInitialSetup, fromReview, recoveryUnavailable]);

  function saveRecovery(recovery: CampaignRecovery) {
    writeCampaignRecovery(window.sessionStorage, recoveryKey, recovery);
    recoveryRef.current = recovery;
    setSavedDrafts((drafts) => recovery.request
      ? drafts.filter((draft) => draft.draftId !== recovery.draft.draftId)
      : [recovery.draft, ...drafts.filter((draft) => draft.draftId !== recovery.draft.draftId)]);
  }

  async function reopenDraft(draftId: string) {
    if (preparing || creating) return;
    if (unresolvedRecovery()) { setError(tn("goLive.resolveBeforeDraft")); return; }
    setDraftBusy(draftId);
    clearErrors();
    try {
      const draft = await createMetaConnectClient().draft(draftId);
      preparedDraftRef.current = draft;
      saveRecovery({ draft, request: null, operationId: null });
      setOperation(null);
      setRecoveryPending(false);
      setPrepareReview(null);
      restoreDraft(draft);
    } catch (reason) { setError(reason instanceof Error ? reason.message : tc("notices.draftOpenFailed")); }
    finally { setDraftBusy(null); }
  }

  async function removeDraft(draft: DraftDTO) {
    if (preparing || creating) return;
    if (!(await askConfirm({ title: `Remove saved draft "${draft.input.name}"?`, confirmLabel: "Remove draft", tone: "danger" }))) return;
    setDraftBusy(draft.draftId);
    try {
      await createMetaConnectClient().deleteDraft(draft.draftId, draft.version);
      setSavedDrafts((drafts) => drafts.filter((saved) => saved.draftId !== draft.draftId));
      if (preparedDraftRef.current?.draftId === draft.draftId && !recoveryRef.current?.request) {
        preparedDraftRef.current = null;
        recoveryRef.current = null;
        window.sessionStorage.removeItem(recoveryKey);
        setPrepareReview(null);
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : tc("notices.draftStillHere")); }
    finally { setDraftBusy(null); }
  }

  // #1588: with no campaigns the header button goes away on close, so focus moves to the empty state's New campaign.
  const focusEmptyRef = useRef(false);
  useEffect(() => {
    if (!showComposer && focusEmptyRef.current) { focusEmptyRef.current = false; document.getElementById("campaigns-empty-new")?.focus(); }
  }, [showComposer]);
  function toggleComposer() {
    if (preparing || creating) return;
    if (showComposer) { focusEmptyRef.current = !hasHistory; setShowComposer(false); return; }
    focusOnOpenRef.current = true;
    setShowComposer(true);
  }

  async function startNewCampaign() {
    if (preparing || creating) return;
    // needs_reconciliation is terminal on the server; a new campaign uses a new request, so only in-flight work stays locked.
    const reconciling = operation?.state === "needs_reconciliation";
    if (unresolvedRecovery() && !reconciling) { setError(tn("goLive.resolveBeforeStart")); return; }
    if (!(await askConfirm(reconciling
      ? { title: "Start a new campaign?", description: "Meta only partly created the last campaign. Everything it made is paused, so nothing can spend. Sync brings it into Your campaigns if it has an ad set; an empty campaign shows only in Ads Manager, where you can delete it.", confirmLabel: "Start new campaign" }
      : { title: "Discard this setup?", description: "Start a new campaign instead. Saved drafts stay available.", confirmLabel: "Discard and start new", tone: "danger" }))) return;
    clearErrors();
    preparedDraftRef.current = null;
    recoveryRef.current = null;
    operationRef.current = null;
    window.sessionStorage.removeItem(recoveryKey);
    setOperation(null);
    setRecoveryPending(false);
    setPrepareReview(null);
    setCreationMode("manual");
    setName(null);
    setDraftGoal("");
    setSelected(new Set());
    setBudget(200);
    setAbTest(false);
    setNoFacebookReels(false);
    setTargeting(defaultTargeting);
    setIncludedNames("");
    setExcludedNames("");
    setLeadFormId("");
    // #1171: WhatsApp is the channel (#680); an instant form only when the owner picks it. #2646: a website Brand starts on website.
    setDestination(brandDestination(business));
    whatsappSelection.restore({});
    setWhatsAppLanguage("ad");
    destinationChosenRef.current = false;
    setShowComposer(true);
    if (creationMode === "guided") focusOnOpenRef.current = true;
    else nameInputRef.current?.focus();
  }

  // #1050: "Run this again" copies a campaign that worked into New campaign; Review → Send to Meta (paused) still decides.
  const [rerunBusy, setRerunBusy] = useState<string | null>(null);
  const [rerunError, setRerunError] = useState<{ id: string; message: string } | null>(null);
  async function runAgain(campaign: Campaign) {
    if (preparing || creating || rerunBusy) return;
    setRerunError(null);
    if (unresolvedRecovery()) { setRerunError({ id: campaign.id, message: tc("notices.resolveFirst") }); return; }
    if (showComposer && selected.size && !(await askConfirm({ title: tc("notices.discardTitle"), description: tc("notices.discardCopy", { name: campaign.name ?? tc("card.thisCampaign") }), confirmLabel: tc("notices.discardAndCopy"), tone: "danger" }))) return;
    setRerunBusy(campaign.id);
    try {
      const response = await fetch(`/api/campaigns/${campaign.id}/rerun`, { cache: "no-store" });
      const data = await response.json().catch(() => null) as { prefill?: RerunPrefill; error?: string } | null;
      if (!response.ok || !data?.prefill) throw new Error(data?.error ?? tc("notices.copyFailed"));
      const prefill = data.prefill;
      clearErrors();
      preparedDraftRef.current = null;
      recoveryRef.current = null;
      operationRef.current = null;
      window.sessionStorage.removeItem(recoveryKey);
      setOperation(null);
      setRecoveryPending(false);
      setPrepareReview(null);
      setCreationMode("manual");
      setName(prefill.name);
      setDraftGoal(prefill.goal);
      setSelected(new Set(prefill.creativeIds));
      setBudget(prefill.dailyBudgetRupees);
      setAbTest(prefill.abTest);
      setTargeting(prefill.targeting ? targetingToEditor(prefill.targeting) : defaultTargeting);
      setIncludedNames((prefill.targeting?.location?.includedNames ?? []).join("\n"));
      setExcludedNames((prefill.targeting?.location?.excludedNames ?? []).join("\n"));
      setLeadFormId(prefill.leadFormId ?? "");
      // #1216: a copy with a lead form is a form campaign, whatever the composer's default.
      const copiedDestination = prefill.destination === "website" && !internal ? undefined : prefill.destination ?? (prefill.leadFormId ? "instant_form" : undefined);
      if (copiedDestination) { setDestination(copiedDestination); setWebsiteGoal(prefill.websiteGoal ?? "visits"); } // #2595: website only where it is offered
      destinationChosenRef.current = Boolean(copiedDestination);
      whatsappSelection.restore(prefill);
      setWhatsAppLanguage(prefill.whatsappLanguage ?? "ad");
      setWhatsAppMessage(prefill.whatsappMessage ?? null);
      flushSync(() => setShowComposer(true));
      setNotice(prefill.dropped
        ? `Copied "${campaign.name ?? "the campaign"}". ${prefill.dropped} ad${prefill.dropped === 1 ? " isn't" : "s aren't"} approved anymore, so ${prefill.dropped === 1 ? "it was" : "they were"} left out. Check it, then Review.`
        : `Copied "${campaign.name ?? "the campaign"}" with its best ad first. Check it, then Review.`);
      // The "Copied …" line and the copied ads come into view; the name field takes focus without jumping past them.
      noticeRef.current?.scrollIntoView?.({ block: "start" });
      nameInputRef.current?.focus({ preventScroll: true });
    } catch (reason) {
      setRerunError({ id: campaign.id, message: reason instanceof Error ? reason.message : tc("notices.copyFailed") });
    } finally {
      setRerunBusy(null);
    }
  }
  return { saveRecovery, restoreDraft, refreshDraftForms, reopenDraft, removeDraft, toggleComposer, startNewCampaign, rerunBusy, rerunError, runAgain };
}
