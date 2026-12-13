"use client";
import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useCampaignList } from "@/lib/meta-connect-ui/use-campaign-list";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronRight, Loader2, Plus, Search, X } from "lucide-react";
import { useWhatsAppNumberSelection } from "@/components/whatsapp-number-picker";
import { type WhatsAppLanguage } from "@/lib/campaign/whatsapp-greeting";
import { whatsappTemplateSchema, type WhatsAppTemplate } from "@/lib/campaign/whatsapp-template";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { defaultTargeting, type TargetingValue } from "@/components/targeting-controls";
import type { CampaignsProps, ComposerSetup } from "@/components/campaigns/types";
import { useActivationReview } from "@/components/campaigns/use-activation-review";
import { ActivationReviewPanel } from "@/components/campaigns/activation-review-panel";
import { WHATSAPP_LINK_URL } from "@/lib/meta-shared/setup-checklist";
import { CampaignEditDialogs } from "@/components/campaigns/campaign-edit-dialogs";
import { CampaignListHeader } from "@/components/campaigns/campaign-list-header";
import { useMetaConnectHandlers } from "@/components/campaigns/use-meta-connect-handlers";
import { useComposerDerived } from "@/components/campaigns/use-composer-derived";
import { useAdWords } from "@/components/campaigns/use-ad-words";
import { SignedOutNotice } from "@/components/signed-out-notice";
import { usePlacedErrors } from "@/components/campaigns/use-placed-errors";
import { SavedDraftsList } from "@/components/campaigns/saved-drafts-list";
import { useAdPickerState } from "@/components/campaigns/use-ad-picker-state";
import { useComposerActions } from "@/components/campaigns/use-composer-actions";
import { useDraftRecovery } from "@/components/campaigns/use-draft-recovery";
import { usePrepareFlow } from "@/components/campaigns/use-prepare-flow";
import { ComposerPanel } from "@/components/campaigns/composer-panel";
import { useCampaignSync } from "@/components/campaigns/use-campaign-sync";
import { useCampaignCardActions } from "@/components/campaigns/use-campaign-card-actions";
import { CampaignCard } from "@/components/campaigns/campaign-card";
import { PrepareReviewPanel, type PrepareReviewState } from "@/components/campaigns/prepare-review-panel";
import { budgetFormStart } from "@/lib/campaign/budget-edit-form";
import { composerDestination } from "@/lib/brand/usable";
import { type ComposerDestination } from "@/components/campaign-destination";
import { MetaConnectDialog } from "@/components/meta-connect/meta-connect-dialog";
import type { DraftDTO, OperationDTO } from "@/lib/campaign/connect-contracts";
import { campaignNameDate, defaultCampaignName } from "@/lib/campaign/draft-name";
import { websiteTrackingCopy } from "@/i18n/website-tracking";
import { useCampaignPreparation } from "@/lib/meta-connect-ui/use-campaign-preparation";
import { parseWhatsAppStatus, type WhatsAppStatus } from "@/lib/meta-shared/whatsapp-status-shared";
import type { ConnectIntent } from "@/lib/meta/connect-contracts";
import type { Campaign, Creative } from "@/lib/types";
import { campaignAdCount, MEDIA_PILOT_AD_LIMIT } from "@/lib/campaign/ad-count";
import { runningNow } from "@/lib/campaign/activation";
import { CampaignConnectPrompt, CampaignRecoveryNotice } from "@/components/campaign-review-notices";
import { campaignsTranslator } from "@/i18n/words";
import { LaunchNextSteps } from "@/components/campaigns/launch-next-steps";
import { useNotices } from "@/i18n/notices";
import { CampaignSyncNotice } from "@/components/campaign-sync-notice";
import { recoveryStorageKey, type CampaignRecovery } from "@/lib/meta-connect-ui/recovery";
import { orderCampaigns } from "@/lib/campaign/list-order";
import { goneInMeta } from "@/lib/campaign/gone-in-meta";

const subscribeNever = () => () => {};


export function Campaigns(props: CampaignsProps) {
  const [setups, saveSetup] = useReducer((current: Map<string, ComposerSetup>, [scope, setup]: [string, ComposerSetup]) => {
    const next = new Map(current);
    next.set(scope, setup);
    return next;
  }, new Map<string, ComposerSetup>());
  const scope = `${props.business.owner_id}:${props.business.id}`;
  return <BusinessCampaigns key={scope} {...props} scope={scope} initialSetup={setups.get(scope)} onSetupChange={saveSetup} />;
}

function BusinessCampaigns({
  business,
  approved,
  initialCampaigns,
  initialNextCursor = null,
  initialDrafts,
  initialResults,
  videoAssetIds = [],
  mediaPilotEnabled = false,
  renderId,
  leadForms,
  leadFormError,
  metaReady,
  adAccountId,
  newCampaign,
  adResults = false,
  whatsappLedger = null,
  weeklyCap = null,
  verdictWords,
  campaignWords, whatsappWords,
  metaWaitUntil = null,
  internal = false,
  scope,
  initialSetup,
  onSetupChange,
}: CampaignsProps & { scope: string; initialSetup?: ComposerSetup; onSetupChange: (value: [string, ComposerSetup]) => void }) {
  const tc = campaignsTranslator(campaignWords);
  const websiteCopy = websiteTrackingCopy();
  const tn = useNotices(), formsLoadFailed = tn("goLive.formsLoadFailed"), formsUnavailable = tn("goLive.formsUnavailable");
  const draftsLoadFailed = tc("notices.draftsLoadFailed"), recoveryUnavailable = tc("notices.recoveryUnavailable");
  const [hadInitialSetup] = useState(Boolean(initialSetup));
  const [fromReview] = useState(Boolean(newCampaign) && !initialSetup);
  const [selected, setSelected] = useState<Set<string>>(() => initialSetup?.selected ?? new Set(
    newCampaign?.creativeIds.filter(id => approved.some(creative => creative.id === id)),
  ));
  // #761: ₹300 a day is the core run (#334); less rarely gets Meta out of learning.
  const [budget, setBudget] = useState(initialSetup?.budget ?? newCampaign?.budget ?? 300);
  const [destination, setDestination] = useState<ComposerDestination>(initialSetup?.destination ?? composerDestination(business));
  const [websiteGoal, setWebsiteGoal] = useState<import("@/lib/types/campaign").WebsiteGoal>(initialSetup?.websiteGoal ?? "visits");
  const [whatsappLanguage, setWhatsAppLanguage] = useState<WhatsAppLanguage>(initialSetup?.whatsappLanguage ?? "ad");
  const [whatsappMessage, setWhatsAppMessage] = useState<WhatsAppTemplate | null>(initialSetup?.whatsappMessage ?? null);
  const [savedWhatsAppMessage, setSavedWhatsAppMessage] = useState<WhatsAppTemplate | null>(() => whatsappTemplateSchema.safeParse(business.whatsapp_template).data ?? null);
  const [messageEditorOpen, setMessageEditorOpen] = useState(false);
  const [whatsappStatus, setWhatsAppStatus] = useState<WhatsAppStatus | null>(null);
  // #235: an India-based business starts new campaigns on WhatsApp once a number is ready; a choice or a restored draft wins.
  const destinationChosenRef = useRef(Boolean(initialSetup));
  const whatsappOptions = whatsappStatus?.state === "ready" ? whatsappStatus.numbers : [];
  const whatsappSelection = useWhatsAppNumberSelection(
    whatsappOptions,
    initialSetup,
    whatsappStatus?.state === "ready" && whatsappStatus.businessUnavailable === true,
  );
  const { whatsappNumber, whatsappNumberSource, whatsappNumberChoiceId } = whatsappSelection;
  // #840: the chosen ads' words and stored language, as launch reads them for the WhatsApp message.
  const { adLanguages, adsFor, adsLanguage, suggestedMessages } = useAdWords({ approved, business });

  const [leadFormId, setLeadFormId] = useState(initialSetup?.leadFormId ?? leadForms[0]?.id ?? "");
  const leadFormMemoryKey = `campaign-lead-form:${business.owner_id}:${business.id}`;
  const [availableForms, setAvailableForms] = useState(leadForms);
  const [formsLoading, setFormsLoading] = useState(false);
  const [formsError, setFormsError] = useState(leadFormError);
  const [formsRetry, setFormsRetry] = useState(0);
  const [connectedForDraft, setConnectedForDraft] = useState(metaReady);
  const [customName, setName] = useState<string | null>(initialSetup?.name ?? null);
  // #1151: client-only, so the server render (UTC) and the owner's browser never disagree on the day.
  const nameDate = useSyncExternalStore(subscribeNever, () => campaignNameDate(new Date()), () => null);
  const firstSelected = selected.values().next().value;
  const name = customName ?? defaultCampaignName({
    headline: approved.find((creative) => creative.id === firstSelected)?.headline, businessName: business.name, destination, date: nameDate,
  });
  const [targeting, setTargeting] = useState<TargetingValue>(initialSetup?.targeting ?? defaultTargeting);
  const [draftGoal, setDraftGoal] = useState(initialSetup?.draftGoal ?? "");
  const [includedNames, setIncludedNames] = useState(initialSetup?.includedNames ?? "");
  const [excludedNames, setExcludedNames] = useState(initialSetup?.excludedNames ?? "");
  const [abTest, setAbTest] = useState(initialSetup?.abTest ?? false);
  const [animateImage, setAnimateImage] = useState(initialSetup?.animateImage ?? false);
  const pilotCountIsExact = !abTest || targeting.ageMode === "manual";
  const pilotAdCount = campaignAdCount(selected.size, pilotCountIsExact && abTest, targeting.ageMin, targeting.ageMax);
  const pilotLimitError = mediaPilotEnabled && pilotAdCount > MEDIA_PILOT_AD_LIMIT
    ? tc(pilotCountIsExact ? "picker.pilotLimitExceeded" : "picker.pilotLimitAtLeast", { max: MEDIA_PILOT_AD_LIMIT, count: pilotAdCount })
    : null;
  const [noFacebookReels, setNoFacebookReels] = useState(false);
  // #1155: who sees the ads folds under one line; it starts open only for a setup that already changed it.
  const [whoOpen, setWhoOpen] = useState(() => abTest || targeting.locationMode === "manual" || targeting.ageMode === "manual"
    || targeting.gender !== "all" || targeting.cityScope !== "city_only" || Boolean(targeting.audience) || Boolean(initialSetup?.excludedNames || initialSetup?.includedNames));
  const { setError, clearErrors, sendingNew, creating, placedError, setPlacedError, failAt, setCreating, setSendingNew, error, placedErrorRef } = usePlacedErrors();

  // #723: a Review blocker's fix opens the composer and jumps to the first of its controls on screen.
  function jumpToFix(targets: string[]) {
    flushSync(() => setShowComposer(true));
    const target = targets.map((id) => document.getElementById(id)).find((element) => element !== null);
    if (target?.closest("details#who-sees-it") && !whoOpen) flushSync(() => setWhoOpen(true));
    const control = target?.id === "campaign-ad-picker"
      ? target.querySelector<HTMLElement>('button[aria-pressed]')
      : target?.matches("button, input, select, textarea") ? target : target?.querySelector<HTMLElement>("button, input, select, textarea");
    control?.scrollIntoView?.({ block: "center" });
    control?.focus();
  }
  // #662: a card action's failure shows on that card, where the owner tapped (the page banner is off-screen on a phone).
  // #757: adsManager adds a direct link when AdBrain can't act for the owner (Meta refused its token).
  const [cardError, setCardError] = useState<{ id: string; message: string; adsManager?: boolean } | null>(null);
  // #671: a refresh always answers on the card, even when Meta's numbers didn't move.
  const [cardNotice, setCardNotice] = useState<{ id: string; message: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [askConfirm, confirmDialog] = useConfirm();
  const { campaigns, setCampaigns, results, setResults, campaignQuery, setCampaignQuery, statusFilter, setStatusFilter,
    nextListCursor, listLoading, loadCampaignPage, replaceCampaignPage } = useCampaignList({
    ownerId: business.owner_id, businessId: business.id, initialCampaigns, initialResults, initialNextCursor, renderId, onError: setError,
  });
  const { syncFromMeta, syncing, syncError, syncDetails, lastSynced } = useCampaignSync({
    tc, campaignWords, scope, adAccountId, metaReady, clearErrors, replaceCampaignPage, setNotice,
  });
  const [showComposer, setShowComposer] = useState(initialSetup?.showComposer ?? (fromReview || initialCampaigns.length === 0));
  const [creationMode, setCreationMode] = useState(initialSetup?.creationMode ?? "manual");
  const nameInputRef = useRef<HTMLInputElement>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const guidedModeRef = useRef<HTMLInputElement>(null);
  const focusOnOpenRef = useRef(false);
  useEffect(() => {
    if (showComposer && focusOnOpenRef.current) {
      (creationMode === "guided" ? guidedModeRef : nameInputRef).current?.focus();
      focusOnOpenRef.current = false;
    }
  }, [showComposer, creationMode]);
  const [connectOpen, setConnectOpen] = useState(false);
  const [connectionIntent, setConnectionIntent] = useState<ConnectIntent>({ kind: "setup" });
  const { activationReviewRef, activationReview, setActivationReview, reviewConnection, setReviewConnection, activationDigest, activationDelivery, activationFunding,
    activationCapped, activationReady, activationFunded, activationCapPaise, learningWarnings, spendLimitRequired, capDays, setCapDays,
    keptPaused, statusChangingId, launched, setLaunched, openActivationReview, setCampaignStatus,
  } = useActivationReview({ business, tc, tn, setError, setCardError, clearErrors, setCampaigns, setNotice, setConnectOpen, setConnectionIntent });
  const [prepareReview, setPrepareReview] = useState<PrepareReviewState | null>(null);
  // Ads edited from the picker (#280); the server reads the saved copy at launch.
  const [editedAds, setEditedAds] = useState<Record<string, Creative>>({});
  const { rewritingAsks, setRewritingAsks, savedPickerAds, videosReady, adDraft, adDraftUnsaved, adEditNotes, adPicture, editingAd, editingAdId, onVideoProgress, pickerAds, previewAds, selectedVideoItems, selectedVideos, setAdDraft, setAdEditNotes, setAdPicture, setEditingAdId } = useAdPickerState({ approved, editedAds, prepareReview, selected, showComposer, creationMode, connectedForDraft, videoAssetIds, tc });

  const { preparing, preparationStage, beginPreparation, finishPreparation, stopPreparation, setPreparationStage, isPreparing } = useCampaignPreparation(`${business.owner_id}:${business.id}`, timedOut => {
    setPrepareReview(null);
    const detail = tc("notices.inputsPreserved");
    if (timedOut) setError(tc("notices.preparationTimedOut", { detail }));
    else setNotice(tc("notices.preparationStopped", { detail }));
  });
  const reviewPanelRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!prepareReview || prepareReview.status === "checking") return;
    reviewPanelRef.current?.focus({ preventScroll: true });
    reviewPanelRef.current?.scrollIntoView?.({ block: "start", behavior: "instant" });
  }, [prepareReview]);
  const preparedDraftRef = useRef<DraftDTO | null>(null);
  const operationRef = useRef<{ reviewKey: string; idempotencyKey: string } | null>(null);
  const operationControllerRef = useRef<AbortController | null>(null);
  const [operation, setOperation] = useState<OperationDTO | null>(null);
  const [operationChecking, setOperationChecking] = useState(false);
  const router = useRouter();
  const recoveryKey = recoveryStorageKey(business.owner_id, business.id);
  const recoveryRef = useRef<CampaignRecovery | null>(null);
  const [recoveryPending, setRecoveryPending] = useState(false);
  const destinationRecoveryLocked = recoveryPending || Boolean(operation && !["succeeded", "failed"].includes(operation.state));
  const showDestinationLock = destinationRecoveryLocked && !sendingNew;
  const [savedDrafts, setSavedDrafts] = useState<DraftDTO[]>(initialDrafts ?? []);
  const [draftBusy, setDraftBusy] = useState<string | null>(null);
  const [retryAllowed, setRetryAllowed] = useState(false);
  useEffect(() => {
    onSetupChange([scope, { selected, budget, destination, websiteGoal, whatsappNumber, whatsappNumberSource, whatsappNumberChoiceId, whatsappLanguage, whatsappMessage, leadFormId, name: customName, targeting, draftGoal, includedNames, excludedNames, abTest, animateImage, creationMode, showComposer }]);
  }, [selected, budget, destination, websiteGoal, whatsappNumber, whatsappNumberSource, whatsappNumberChoiceId, whatsappLanguage, whatsappMessage, leadFormId, customName, targeting, draftGoal, includedNames, excludedNames, abTest, animateImage, creationMode, showComposer, scope, onSetupChange]);
  const visibleCampaigns = campaigns.filter(campaign =>
    (statusFilter === "all" || campaign.status === statusFilter) &&
    (campaign.name ?? business.name).toLocaleLowerCase().includes(campaignQuery.trim().toLocaleLowerCase()),
  );
  // #1150: campaigns deleted or archived in Meta fold under "Deleted (n)" after the live list. One that a
  // Refresh found gone during this visit stays in place, with its notice, until the next visit.
  const [endedHere, setEndedHere] = useState<ReadonlySet<string>>(() => new Set());
  const folded = (campaign: Campaign) => Boolean(goneInMeta(campaign)) && !endedHere.has(campaign.id);
  const liveCampaigns = visibleCampaigns.filter(campaign => !folded(campaign));
  // #1588 (Designer, 390): search and the status filter earn their place only on a long list (or one that pages).
  const showListTools = campaigns.filter(campaign => !goneInMeta(campaign)).length >= 6 || Boolean(initialNextCursor || nextListCursor) || Boolean(campaignQuery) || statusFilter !== "all";
  const goneCampaigns = visibleCampaigns.filter(folded);
  // #1926: deleted campaigns and saved drafts aren't running; with any of them the header keeps its New campaign.
  const liveCount = campaigns.filter(campaign => !goneInMeta(campaign)).length;
  const hasHistory = campaigns.length > 0 || savedDrafts.length > 0;
  const { plannedAreas, plannedExclusions, composerCap, setSummaries, activationCap, audiencePreview, composerAdSetCount, selectedLeadForm, totalDailyBudget, summaries, mounted, updatingIds } = useComposerDerived({ abTest, targeting, budget, weeklyCap, campaigns, activationReview, results, setResults, setEndedHere, setCampaigns, availableForms, leadFormId, includedNames, excludedNames, business });


  const { saveRecovery, restoreDraft, refreshDraftForms, reopenDraft, removeDraft, toggleComposer, startNewCampaign, rerunBusy, rerunError, runAgain } = useDraftRecovery({ setName, setSelected, setBudget, setLeadFormId, setDestination, setWebsiteGoal, whatsappSelection, setWhatsAppLanguage, setWhatsAppMessage, destinationChosenRef, setAbTest, setAnimateImage, setNoFacebookReels, setCreationMode, setDraftGoal, setIncludedNames, setExcludedNames, setShowComposer, setTargeting, availableForms, formsLoadFailed, setAvailableForms, leadFormMemoryKey, showComposer, connectedForDraft, business, destination, formsUnavailable, draftsLoadFailed, formsRetry, setFormsLoading, setFormsError, setSavedDrafts, setError, recoveryKey, fromReview, recoveryRef, preparedDraftRef, setRecoveryPending, operationRef, setNotice, setOperation, setRetryAllowed, hadInitialSetup, setConnectedForDraft, setPrepareReview, recoveryUnavailable, operationControllerRef, preparing, creating, unresolvedRecovery: () => unresolvedRecovery(), tn, setDraftBusy, clearErrors, tc, askConfirm, hasHistory, focusOnOpenRef, operation, creationMode, nameInputRef, selected, internal, noticeRef });
  useEffect(() => {
    if (!showComposer || !connectedForDraft) return;
    const controller = new AbortController();
    void fetch(`/api/meta/whatsapp?businessId=${encodeURIComponent(business.id)}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => parseWhatsAppStatus(response.ok ? await response.json() : null))
      .catch((): WhatsAppStatus => ({ state: "unavailable" }))
      .then((status) => { if (!controller.signal.aborted) setWhatsAppStatus(status); });
    return () => controller.abort();
  }, [showComposer, connectedForDraft, business.id]);


  const { unresolvedRecovery, manualDraftInput, recommendAudience, loadPrepareReview, acceptOperation, openConnect, switchDestination, rewriteQuotedAsks, finishDraftConnection, requestAudienceRecommendation, useSelectedAds } = useComposerActions({ setConnectedForDraft, setReviewConnection, setConnectOpen, setPrepareReview, setShowComposer, setFormsRetry, setNotice, destination, recoveryRef, saveRecovery, setOperation, setRecoveryPending, setRetryAllowed, router, operation, setError, tn, destinationChosenRef, setDestination, jumpToFix, setConnectionIntent, business, tc, placedError, setPlacedError, setSelected, selected, budget, name, draftGoal, preparedDraftRef, creationMode, leadFormId, websiteGoal, whatsappSelection, whatsappLanguage, whatsappMessage, targeting, plannedAreas, plannedExclusions, abTest, internal, noFacebookReels, animateImage, showComposer, pilotLimitError, isPreparing, setPreparationStage, setTargeting, setIncludedNames, setExcludedNames, clearErrors, beginPreparation, failAt, finishPreparation, rewritingAsks, setRewritingAsks, savedPickerAds, adLanguages, setEditedAds, prepareManualCampaign: (...args: Parameters<typeof prepareManualCampaign>) => prepareManualCampaign(...args) });


  const { prepareManualCampaign, checkExistingOperation, createPreparedCampaign, autoReviewPending, handleGuidedDraft } = usePrepareFlow({ isPreparing, unresolvedRecovery, failAt, clearErrors, setNotice, setPrepareReview, selected, pilotLimitError, budget, composerCap, manualDraftInput, tc, connectedForDraft, beginPreparation, business, recommendAudience, setPreparationStage, preparedDraftRef, savedDrafts, recoveryRef, setSavedDrafts, saveRecovery, leadFormMemoryKey, setOperation, operationRef, setRecoveryPending, setConnectedForDraft, setConnectionIntent, setConnectOpen, loadPrepareReview, finishPreparation, newCampaign, initialSetup, recoveryPending, videosReady, destination, leadFormId, formsError, whatsappStatus, showComposer, operationControllerRef, setOperationChecking, acceptOperation, prepareReview, operation, setCreating, setSendingNew, setRetryAllowed, setShowComposer, setError, tn, restoreDraft, refreshDraftForms });


  const { refresh, adsLink, deleteCampaign, refreshingId, deletingId, reviews, waitingReplies, weakAdCards, weakAdShown } = useCampaignCardActions({
    tc, adAccountId, campaigns, results, askConfirm, clearErrors, setCampaigns, setResults, setSummaries, setEndedHere, setCardError, setCardNotice,
  });
  // #773: the paused campaign whose audience is being edited.
  const [audienceEdit, setAudienceEdit] = useState<Campaign | null>(null);
  const [budgetEdit, setBudgetEdit] = useState<{ campaign: Campaign; start: NonNullable<ReturnType<typeof budgetFormStart>> } | null>(null);
  const [adEdit, setAdEdit] = useState<Campaign | null>(null);
  // #1274: the card's "Edit the ad" (no chats yet) opens the same editor with a hint about the last line.
  const [adEditHint, setAdEditHint] = useState<string | undefined>(undefined);

  const savedDraftsBlock = savedDrafts.length > 0 && (
    <SavedDraftsList drafts={savedDrafts} busy={draftBusy !== null || creating} checking={operationChecking} title={tc("header.savedDrafts")} onReopen={(id) => void reopenDraft(id)} onRemove={(draft) => void removeDraft(draft)} />
  );

  const { connectBeforeStart, onMetaConnected } = useMetaConnectHandlers({ connectionIntent, unresolvedRecovery, tn, setPrepareReview, manualDraftInput, preparedDraftRef, savedDrafts, recoveryRef, setSavedDrafts, saveRecovery, setOperation, operationRef, setRecoveryPending, setConnectionIntent, campaigns, openActivationReview, finishDraftConnection });

  return (
    <div className="flex flex-col gap-6">
      <SignedOutNotice />
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
      {confirmDialog}
        <p className="text-sm text-slate-500">{tc("header.running", { n: campaigns.filter(campaign => runningNow(campaign)).length })} <span className="mx-2 text-slate-300">/</span> {tc("header.paused", { n: campaigns.filter(campaign => campaign.status === "paused").length })}</p>
        <div className="flex flex-wrap items-center gap-2">
          {/* #1588: the zero state carries its own New campaign; a pending audience decision owns the one solid button.
              #1934 (CPO): New campaign is the guided 3 steps everywhere; this composer stays as a quiet More options. */}
          {hasHistory && !showComposer && <Link href="/brand?again=1" className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><Plus className="h-4 w-4" aria-hidden="true" />{tc("header.newCampaign")}</Link>}
          {(showComposer || hasHistory) && <Button variant={showComposer ? "outline" : "quiet"} onClick={toggleComposer} aria-expanded={showComposer} aria-controls="campaign-composer">{showComposer && <X className="h-4 w-4" aria-hidden="true" />}{tc(showComposer ? "header.closeSetup" : "header.moreOptions")}</Button>}
        </div>
      </div>
      {error && <Alert variant="error">{error}</Alert>}
      {placedError?.at === "review" && !prepareReview && <Alert variant="error">{placedError.message}</Alert>}
      <CampaignSyncNotice ref={noticeRef} notice={notice} details={syncDetails?.notice === notice ? syncDetails.lines : []} detailsLabel={tc("sync.details")} />
      {launched && <LaunchNextSteps onDone={() => setLaunched(false)} />}
      {!connectedForDraft && <CampaignConnectPrompt tc={tc} onConnect={openConnect} />}
      {activationReview && (
        <ActivationReviewPanel tc={tc} locale={campaignWords?.locale ?? "en"} panelRef={activationReviewRef} campaign={activationReview} connection={reviewConnection} delivery={activationDelivery}
          funding={activationFunding} capped={activationCapped} ready={activationReady} funded={activationFunded} digest={activationDigest}
          cap={activationCap} capPaise={activationCapPaise} capDays={capDays} onCapDays={setCapDays} keptPaused={keptPaused}
          learningWarnings={learningWarnings} spendLimitRequired={spendLimitRequired} statusChanging={statusChangingId === activationReview.id}
          adsHref={adsLink(activationReview)} onRefresh={() => void openActivationReview(activationReview, reviewConnection!, true)}
          onActivate={() => void setCampaignStatus(activationReview, "active", true)} onCancel={() => setActivationReview(null)} />
      )}
      {recoveryPending && !operation && !sendingNew && (
        <CampaignRecoveryNotice tc={tc} checking={operationChecking} creating={creating} canRetry={retryAllowed && prepareReview?.status === "ready"}
          onCheck={() => void checkExistingOperation()} onRetry={() => void createPreparedCampaign()} />
      )}
      {prepareReview && (
        <PrepareReviewPanel tc={tc} whatsappLinkUrl={WHATSAPP_LINK_URL} campaignWords={campaignWords} business={business} campaigns={campaigns} results={results}
          prepareReview={prepareReview} panelRef={reviewPanelRef} selectedCount={selected.size} budget={budget}
          preparing={preparing} creating={creating} rewritingAsks={rewritingAsks} operation={operation} operationChecking={operationChecking}
          recoveryPending={recoveryPending} sendingNew={sendingNew} placedError={placedError} placedErrorRef={placedErrorRef}
          adsFor={adsFor} adsLanguage={adsLanguage} openConnect={openConnect} switchDestination={switchDestination} jumpToFix={jumpToFix}
          prepareManualCampaign={prepareManualCampaign} loadPrepareReview={loadPrepareReview} checkExistingOperation={checkExistingOperation}
          createPreparedCampaign={createPreparedCampaign} rewriteQuotedAsks={rewriteQuotedAsks} startNewCampaign={startNewCampaign}
          switchToWhatsApp={() => { if (unresolvedRecovery()) return; setDestination("whatsapp"); destinationChosenRef.current = true; setPrepareReview(null); jumpToFix(["destination-whatsapp"]); }}
          editMessage={() => { setMessageEditorOpen(true); document.getElementById("whatsapp-message")?.scrollIntoView({ block: "center" }); }} />
      )}
      <MetaConnectDialog
        businessId={business.id}
        intent={connectionIntent}
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        onBeforeStart={connectBeforeStart}
        onConnected={onMetaConnected}
      />

      {/* #847 T6: while a setup is open, saved drafts fold to one line above it; #1154: otherwise they follow the campaigns. */}
      {showComposer && savedDraftsBlock}
      <ComposerPanel s={{
        abTest, adDraft, adDraftUnsaved, adEditNotes, adPicture, adsFor, adsLanguage, animateImage, approved, audiencePreview, autoReviewPending,
        availableForms, budget, business, campaignWords, composerAdSetCount, composerCap, connectedForDraft, creating, creationMode, destination,
        destinationChosenRef, destinationRecoveryLocked, draftGoal, editingAd, editingAdId, excludedNames, formsError, formsLoading, guidedModeRef,
        handleGuidedDraft, includedNames, internal, leadFormId, mediaPilotEnabled, messageEditorOpen, name, nameInputRef, noFacebookReels,
        onVideoProgress, pickerAds, pilotLimitError, placedError, placedErrorRef, plannedAreas, plannedExclusions, preparationStage,
        prepareManualCampaign, preparing, previewAds, requestAudienceRecommendation, savedWhatsAppMessage, selected, selectedLeadForm,
        selectedVideoItems, selectedVideos, setAbTest, setAdDraft, setAdEditNotes, setAdPicture, setAnimateImage, setBudget, setCreationMode,
        setDestination, setDraftGoal, setEditedAds, setEditingAdId, setExcludedNames, setFormsRetry, setIncludedNames, setLeadFormId,
        setMessageEditorOpen, setName, setNoFacebookReels, setPlacedError, setPrepareReview, setSavedWhatsAppMessage, setTargeting, setWebsiteGoal,
        setWhatsAppLanguage, setWhatsAppMessage, setWhoOpen, showComposer, showDestinationLock, startNewCampaign, stopPreparation, suggestedMessages,
        switchDestination, targeting, tc, totalDailyBudget, unresolvedRecovery, useSelectedAds, videoAssetIds, websiteCopy, websiteGoal,
        whatsappLanguage, whatsappLedger, whatsappMessage, whatsappOptions, whatsappSelection, whatsappStatus, whatsappWords, whoOpen,
      }} />

      <div>
        <CampaignListHeader tc={tc} businessId={business.id} metaReady={metaReady} liveCount={liveCount} syncing={syncing} syncError={syncError}
          syncDetails={syncDetails} lastSynced={lastSynced} notice={notice} verdictWords={verdictWords} syncFromMeta={syncFromMeta}
          campaigns={campaigns} results={results} whatsappSuppressed={showComposer && destination === "whatsapp"} showListTools={showListTools}
          campaignQuery={campaignQuery} setCampaignQuery={setCampaignQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} />
        {liveCount === 0 && !campaignQuery && statusFilter === "all" && (
          <div className="flex flex-col items-center gap-3 border-y border-slate-200 py-12 text-center">
            <h3 className="font-display font-semibold text-slate-900">{tc(hasHistory ? "empty.noneRunning" : "empty.none")}</h3>
            <p className="max-w-sm text-sm text-slate-600">{savedDrafts.length ? tc("empty.drafts", { n: savedDrafts.length }) : tc("empty.start")}</p>
            {!showComposer && !hasHistory && <Button id="campaigns-empty-new" onClick={toggleComposer} aria-controls="campaign-composer"><Plus className="h-4 w-4" aria-hidden="true" />{tc("header.newCampaign")}</Button>}
          </div>
        )}
        {campaigns.length === 0 && !campaignQuery && statusFilter === "all" ? null : visibleCampaigns.length === 0 ? <div className="flex flex-col items-center gap-3 border-y border-slate-200 py-12"><Search aria-hidden="true" className="text-slate-400" /><h3 className="font-semibold">{tc("filters.noMatch")}</h3><Button variant="outline" onClick={() => { setCampaignQuery(""); setStatusFilter("all"); }}>{tc("filters.clear")}</Button></div> : (
          <div className="flex flex-col border-t border-slate-200">
            <CampaignEditDialogs business={business} approved={approved} campaignWords={campaignWords} audienceEdit={audienceEdit} setAudienceEdit={setAudienceEdit}
              budgetEdit={budgetEdit} setBudgetEdit={setBudgetEdit} adEdit={adEdit} setAdEdit={setAdEdit} adEditHint={adEditHint} setAdEditHint={setAdEditHint}
              setCampaigns={setCampaigns} setCardNotice={setCardNotice} />
            {[orderCampaigns(liveCampaigns, { reviews }), goneCampaigns].map((list, folded) => {
            const cards = list.map((c) => (
              <CampaignCard key={c.id} c={c} folded={Boolean(folded)} tc={tc} business={business} results={results} setResults={setResults} campaigns={campaigns}
                reviews={reviews} summaries={summaries} verdictWords={verdictWords} adResults={adResults} metaWaitUntil={metaWaitUntil} mounted={mounted}
                adsLink={adsLink} statusChangingId={statusChangingId} refreshingId={refreshingId} updatingIds={updatingIds} deletingId={deletingId}
                rerunBusy={rerunBusy} rerunError={rerunError} waitingReplies={waitingReplies} weakAdCards={weakAdCards} cardError={cardError} cardNotice={cardNotice}
                askConfirm={askConfirm} setCampaignStatus={setCampaignStatus} refresh={refresh} deleteCampaign={deleteCampaign} runAgain={runAgain} weakAdShown={weakAdShown}
                onEditAudience={setAudienceEdit} onEditBudget={(campaign) => setBudgetEdit({ campaign, start: budgetFormStart(campaign)! })}
                onEditAd={(campaign, hint) => { setAdEditHint(hint); setAdEdit(campaign); }} setCardError={setCardError} setCardNotice={setCardNotice} />
            ));
            return folded // #2150: Saved drafts (actionable) come before the Deleted fold (history).
              ? list.length > 0 && [!showComposer && savedDraftsBlock && <div key="drafts" className="-mt-px">{savedDraftsBlock}</div>, <details key="gone" className="group border-b border-slate-200"><summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-medium text-slate-600 [&::-webkit-details-marker]:hidden"><ChevronRight className="h-4 w-4 text-slate-500 transition-transform group-open:rotate-90" aria-hidden="true" />{tc("list.deleted", { n: list.length })}</summary>{cards}</details>]
              : cards;
            })}
          </div>
        )}
        {(nextListCursor || listLoading) && <div className="mt-4 flex justify-center">
          <Button variant="outline" disabled={listLoading} onClick={() => void loadCampaignPage(true)}>
            {listLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {tc(listLoading ? "list.loading" : "list.loadMore")}
          </Button>
        </div>}
        {!showComposer && savedDraftsBlock && goneCampaigns.length === 0 && <div className="-mt-px">{savedDraftsBlock}</div>}
      </div>
    </div>
  );
}
