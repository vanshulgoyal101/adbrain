"use client";
import type { ComposerScope } from "@/components/campaigns/composer-scope";
import { HowItWorks } from "@/components/campaign-parts";
import Link from "next/link";
import { CheckCircle2, ChevronRight, Loader2, RefreshCw, Sparkles, Save, Trash2, X } from "lucide-react";
import { WhatsAppReadyChecklist } from "@/components/whatsapp-ready";
import { WhatsAppNumberPicker } from "@/components/whatsapp-number-picker";
import { type WhatsAppLanguage } from "@/lib/campaign/whatsapp-greeting";
import { suggestedQuestions } from "@/lib/campaign/whatsapp-questions";
import { CampaignWhatsAppMessageDialog } from "@/components/campaign-whatsapp-message-dialog";
import { draftFromSuggestion, draftFromTemplate } from "@/components/whatsapp-message-card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { TargetingControls } from "@/components/targeting-controls";
import { CampaignChat } from "@/components/campaign-chat";
import { BudgetField } from "@/components/campaigns/budget-field";
import { CampaignLaunchReview } from "@/components/campaign-launch-review";
import { PlacementPreview } from "@/components/placement-preview";
import { DestinationChoice, WebsiteDestinationFields } from "@/components/campaign-destination";
import { CampaignAdPicker } from "@/components/campaign-ad-picker";
import { VideoPrepare } from "@/components/video-prepare";
import { CopyEditNotice, CreativeEditor, UnsavedPreviewBadge } from "@/components/creative-copy-editor";
import { REVIEW_AND_SPEND, whatsappExpectation } from "@/lib/campaign/expectations";
import { MEDIA_PILOT_AD_LIMIT } from "@/lib/campaign/ad-count";
import { CampaignLeadFormSelect } from "@/components/campaign-lead-form-select";
import { HelpOnWhatsApp } from "@/components/support-link";
import { cn } from "@/lib/utils";
import { CampaignTestOptions } from "@/components/campaign-test-options";
import { useNotices } from "@/i18n/notices";
import { radiusDisplay } from "@/lib/distance";

/** The New campaign setup: the manual form and the guided chat, rendered from the campaigns screen's state. */
export function ComposerPanel({ s }: { s: ComposerScope }) {
  const tn = useNotices();
  const {
  abTest, adDraft, adDraftUnsaved, adEditNotes, adPicture, adsFor, adsLanguage, animateImage, approved, audiencePreview, autoReviewPending,
  availableForms, budget, business, campaignWords, composerAdSetCount, composerCap, connectedForDraft, creating, creationMode, destination,
  destinationChosenRef, destinationRecoveryLocked, draftGoal, editingAd, editingAdId, excludedNames, formsError, formsLoading,
  guidedModeRef, handleGuidedDraft, includedNames, internal, leadFormId, mediaPilotEnabled, messageEditorOpen, name, nameInputRef,
  noFacebookReels, onVideoProgress, pickerAds, pilotLimitError, placedError, placedErrorRef, plannedAreas, plannedExclusions,
  preparationStage, prepareManualCampaign, preparing, previewAds, requestAudienceRecommendation, savedWhatsAppMessage, selected,
  selectedLeadForm, selectedVideoItems, selectedVideos, setAbTest, setAdDraft, setAdEditNotes, setAdPicture, setAnimateImage, setBudget,
  setCreationMode, setDestination, setDraftGoal, setEditedAds, setEditingAdId, setExcludedNames, setFormsRetry, setIncludedNames,
  setLeadFormId, setMessageEditorOpen, setName, setNoFacebookReels, setPlacedError, setPrepareReview, setSavedWhatsAppMessage,
  setTargeting, setWebsiteGoal, setWhatsAppLanguage, setWhatsAppMessage, setWhoOpen, showComposer, showDestinationLock, startNewCampaign,
  stopPreparation, suggestedMessages, switchDestination, targeting, tc, totalDailyBudget, unresolvedRecovery, useSelectedAds,
  videoAssetIds, websiteCopy, websiteGoal, whatsappLanguage, whatsappLedger, whatsappMessage, whatsappOptions, whatsappSelection,
  whatsappStatus, whatsappWords, whoOpen
  } = s;
  return (
      <div id="campaign-composer" hidden={!showComposer}>
      {(
        <>
          {/* #1164: one exit above the page (Close); starting over lives with the setup it discards. */}
          <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3">
            <h2 className="font-display text-[17px] font-semibold text-slate-950">{tc("composer.title")}</h2>
            {showComposer && <Button variant="ghost" size="sm" onClick={startNewCampaign}><Trash2 className="h-4 w-4" aria-hidden="true" />{tc("composer.discard")}</Button>}
          </div>
          {approved.length > 0 && connectedForDraft ? (
            <p aria-label={tn("labels.launchPreflight")} className="flex items-start gap-2 pb-1 text-sm text-slate-600">
              <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none text-emerald-600" aria-hidden="true" />
              <span>{tc("composer.preflightSummary", { count: approved.length })}</span>
            </p>
          ) : <section
            aria-label={tn("labels.launchPreflight")}
            className="grid gap-3 border-y border-slate-200 py-4 sm:grid-cols-3"
          >
            {[
              [tc("composer.checkAds"), approved.length ? tc("composer.adsApproved", { count: approved.length }) : tc("composer.adsNeedApproval"), Boolean(approved.length)],
              [tc("composer.checkMeta"), connectedForDraft ? tc("composer.connected") : tc("composer.notConnected"), connectedForDraft],
              [tc("composer.checkSafety"), tc("composer.createdPaused"), true],
            ].map(([label, value, ready]) => (
              <div key={label as string} className="flex items-start gap-3 py-2">
                <CheckCircle2 className={cn("mt-0.5 h-4 w-4 flex-none", ready ? "text-emerald-600" : "text-amber-600")} />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">{label}</p>
                  <p className="mt-1 truncate text-sm font-semibold text-slate-900">{value}</p>
                </div>
              </div>
            ))}
          </section>}
          {!connectedForDraft && <p className="-mt-1 mb-2"><HelpOnWhatsApp label={tc("composer.stuckHelp")} /></p>}
          <div className="my-4 flex flex-col gap-4 sm:flex-row sm:gap-8">
          <fieldset disabled={preparing || creating} className="flex flex-wrap gap-2">
            <legend className="mb-2 text-xs font-medium text-slate-500">{tc("composer.setup")}</legend>
            {[["manual", tc("composer.modeManual")], ["guided", tc("composer.modeGuided")]].map(([value, label]) => <label key={value} className={cn("flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm", creationMode === value ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200")}><input ref={value === "guided" ? guidedModeRef : undefined} type="radio" name="creation-mode" value={value} checked={creationMode === value} onChange={() => setCreationMode(value)} className="accent-blue-600" />{label}</label>)}
          </fieldset>
          <DestinationChoice value={destination} offerWebsite={internal} words={campaignWords} disabled={preparing || creating || destinationRecoveryLocked} describedBy={showDestinationLock ? "destination-lock-reason" : undefined}
            onChange={(value) => { if (!unresolvedRecovery()) { destinationChosenRef.current = true; setDestination(value); setPrepareReview(null); } }} />
          </div>
          {showDestinationLock && <p id="destination-lock-reason" role="status" className="mb-4 text-sm text-amber-800">{tc("composer.destinationLocked")}</p>}
          {showComposer && destination === "whatsapp" && <div className="mb-4"><WhatsAppReadyChecklist businessId={business.id} />
            {/* #1171 (QA): WhatsApp stays the default; an owner without a linked number can still run ads today. */}
            {whatsappStatus?.state !== "ready" && <Button type="button" variant="ghost" className="mt-1 h-11 px-0 text-blue-700" disabled={preparing || creating || destinationRecoveryLocked} onClick={() => switchDestination("instant_form")}>{tc("composer.noWhatsappYet")}</Button>}
          </div>}
          {showComposer && creationMode === "manual" && destination === "website" && <div className="mb-4"><WebsiteDestinationFields website={business.website} words={campaignWords} goalChoice={{ value: websiteGoal, tracking: undefined, onChange: (value) => { setWebsiteGoal(value); if (!unresolvedRecovery()) setPrepareReview(null); }, copy: websiteCopy.goals, disabled: preparing || creating || destinationRecoveryLocked }} /></div>}
          {showComposer && creationMode === "guided" && <CampaignChat
            businessId={business.id}
            {...(destination === "website"
              ? { destination: "website" as const, websiteGoal, websiteDraftMismatch: websiteCopy.chat.draftMismatch }
              : { destination, ...(destination === "whatsapp" ? whatsappSelection.guidedProps : {}) })}
            onStarted={() => { destinationChosenRef.current = true; }}
            onDraftReady={(draft) => void handleGuidedDraft(draft)}
            onEditManually={(goal) => {
              if (unresolvedRecovery()) return;
              setDraftGoal(goal);
              setCreationMode("manual");
              setPrepareReview(null);
            }}
          />}
        </>
      )}

      {(
        <Card hidden={creationMode !== "manual"} className="min-w-0 rounded-none border-0 bg-white" onChange={() => { if (!unresolvedRecovery()) setPrepareReview(null); }}>
          <CardContent className="flex flex-col gap-5 px-0 pt-0">
            <fieldset disabled={preparing || creating} className="flex min-w-0 flex-col gap-5">
            {approved.length === 0 ? (
              <div className="flex flex-col items-start gap-3 py-2">
                <p className="text-sm text-slate-500">
                  {tc("composer.needApproved")}
                </p>
                <Link href="/studio">
                  <Button variant="outline" size="sm">
                    <Sparkles className="h-4 w-4" /> {tc("composer.goStudio")}
                  </Button>
                </Link>
              </div>
            ) : (
              <>
                <div>
                  {mediaPilotEnabled && <p className="mt-1 text-sm text-slate-600">{tc("picker.pilotLimit", { max: MEDIA_PILOT_AD_LIMIT })}</p>}
                  {pilotLimitError && <p id="pilot-limit-error" role="alert" className="mt-1 text-sm font-medium text-red-800">{pilotLimitError}</p>}
                  {/* #724: above the grid, so it shows where focus lands on the first ad. */}
                  {placedError?.at === "ads" && <p id="ads-error" role="alert" className="mt-1 text-sm font-medium text-red-800">{placedError.message}</p>}
                  <CampaignAdPicker
                    ads={pickerAds}
                    selected={[...selected]}
                    dailyBudgetInr={totalDailyBudget}
                    videoAssetIds={videoAssetIds}
                    words={campaignWords}
                    editingAdId={editingAdId}
                    adPicture={adPicture}
                    hasPlacedError={placedError?.at === "ads"}
                    hasPilotLimitError={Boolean(pilotLimitError)}
                    onSelectionChange={useSelectedAds}
                    onEditAd={(id) => { setAdEditNotes(null); setEditingAdId(id); }}
                  />
                  {selectedVideos.length > 0 && <VideoPrepare
                    assetIds={selectedVideos}
                    labels={Object.fromEntries(selectedVideoItems.map((item) => [item.id, item.label]))}
                    onProgress={onVideoProgress}
                    words={{ working: tc("picker.preparing"), delayed: tc("picker.prepareLong"), waiting: tc("picker.prepareWaiting"),
                      ready: tc("picker.prepared"), error: tc("picker.prepareFailed"), retry: tc("targeting.retry") }}
                  />}
                  {editingAd && (
                    <section aria-label={tn("labels.editAd")} className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3">
                      <p className="mb-1 truncate text-sm font-medium text-slate-800">{tc("composer.editing", { headline: adDraft?.headline ?? editingAd.headline ?? "" })}</p>
                      {adDraftUnsaved && <div className="mb-2"><UnsavedPreviewBadge /></div>}
                      <CreativeEditor
                        key={editingAd.id}
                        creative={editingAd}
                        brand={business}
                        onDraft={setAdDraft}
                        onPicturePreview={setAdPicture}
                        onCancel={() => setEditingAdId(null)}
                        onSaved={(next, notes) => {
                          setEditedAds((current) => ({ ...current, [next.id]: next }));
                          setAdEditNotes({ id: next.id, notes });
                          setEditingAdId(null);
                          // A review prepared before the edit would show the old words.
                          if (!unresolvedRecovery()) setPrepareReview(null);
                        }}
                      />
                    </section>
                  )}
                  {adEditNotes && !editingAd && (
                    <div className="mt-3">
                      <p className="mb-1 truncate text-xs font-medium text-slate-700">
                        {pickerAds.find((c) => c.id === adEditNotes.id)?.headline}
                      </p>
                      <CopyEditNotice notes={adEditNotes.notes} />
                    </div>
                  )}
                </div>

                <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <Label htmlFor="name">{tc("composer.campaignName")}</Label>
                    <Input
                      id="name"
                      ref={nameInputRef}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <BudgetField
                    budget={budget}
                    abTest={abTest}
                    totalDailyBudget={totalDailyBudget}
                    error={placedError?.at === "budget" ? placedError.message : null}
                    cap={composerCap}
                    onChange={(value) => { setBudget(value); if (placedError?.at === "budget") setPlacedError(null); }}
                    onPreset={(amount) => { setBudget(amount); if (!unresolvedRecovery()) setPrepareReview(null); }}
                  />
                  {destination === "instant_form" && (
                    <CampaignLeadFormSelect
                      value={leadFormId} forms={availableForms} error={placedError?.at === "leadform" ? placedError.message : undefined}
                      onChange={(id) => { setLeadFormId(id); if (placedError?.at === "leadform") setPlacedError(null); }}
                      placeholder={connectedForDraft ? tc("composer.chooseForm") : tc("composer.connectToChoose")}
                      hint={autoReviewPending && !leadFormId && !formsLoading && availableForms.length > 1 ? tc("composer.chooseFormHint") : undefined}
                    />
                  )}
                  {destination === "whatsapp" && <WhatsAppNumberPicker
                    options={whatsappOptions} selected={whatsappSelection.selectedChoice} wanted={whatsappSelection.wantedMask}
                    businessUnavailable={whatsappStatus?.state === "ready" && whatsappStatus.businessUnavailable === true}
                    notLinked={whatsappStatus?.state === "not_linked"} checking={connectedForDraft && !whatsappStatus}
                    onChoose={whatsappSelection.choose}
                  />}
                  {destination === "whatsapp" && <div className="flex min-w-0 flex-col gap-1.5">
                    {/* #840: which WhatsApp message this campaign sends; the language picker drives only the suggestion. */}
                    <span className="text-sm font-medium leading-none text-slate-900">{tc("composer.whatsappMessage")}</span>
                    <p className="text-sm text-slate-700">
                      {whatsappMessage ? tc("composer.messageEdited") : savedWhatsAppMessage ? tc("composer.messageSaved") : tc("composer.messageSuggested")}
                      {" · "}
                      <button id="whatsapp-message" type="button" onClick={() => setMessageEditorOpen(true)} className="inline-flex min-h-11 items-center font-medium text-blue-700 underline">{tc("composer.editForCampaign")}</button>
                    </p>
                    {messageEditorOpen && (() => {
                      const ads = adsFor(selected);
                      const suggested = suggestedMessages(ads);
                      const language = whatsappLanguage !== "ad" ? whatsappLanguage : adsLanguage(ads);
                      const current = whatsappMessage ?? savedWhatsAppMessage;
                      return <CampaignWhatsAppMessageDialog businessId={business.id} businessName={business.name} firstOffer={business.offers?.[0]} words={whatsappWords}
                        initial={current ? draftFromTemplate(current) : draftFromSuggestion(suggested, language)} suggested={suggested}
                        suggestedQuestions={(chosen) => suggestedQuestions(business, chosen === "auto" ? language : chosen)}
                        followsSuggestion={!current} edited={Boolean(whatsappMessage)} onClose={() => setMessageEditorOpen(false)}
                        onUse={(template, saved) => {
                          setWhatsAppMessage(template);
                          if (saved) setSavedWhatsAppMessage(saved);
                          setMessageEditorOpen(false);
                          if (!unresolvedRecovery()) setPrepareReview(null);
                        }} />;
                    })()}
                  </div>}
                  {destination === "whatsapp" && !whatsappMessage && !savedWhatsAppMessage && <div className="flex min-w-0 flex-col gap-1.5">
                    <Label htmlFor="whatsapp-language">{tc("composer.messageLanguage")}</Label>
                    <select
                      id="whatsapp-language"
                      value={whatsappLanguage}
                      onChange={(e) => { setWhatsAppLanguage(e.target.value as WhatsAppLanguage); if (!unresolvedRecovery()) setPrepareReview(null); }}
                      className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-500"
                    >
                      <option value="ad">{tc("composer.langAd")}</option>
                      <option value="en">{tc("composer.langEn")}</option>
                      <option value="hi">{tc("composer.langHi")}</option>
                      <option value="hinglish">{tc("composer.langHinglish")}</option>
                      <option value="pa">{tc("composer.langPa")}</option>
                    </select>
                    <p className="text-xs text-slate-500">{tc("composer.messageLanguageHint")}</p>
                  </div>}
                </div>

                {/* #761: what to expect, from AdBrain's own runs (#588 ledger; #1307: facts with n until 20 results). #1038: no lead-form figure until AdBrain has run lead forms. */}
                <p className="-mt-2 text-xs text-slate-500">
                  {destination === "website" ? tc("destination.expectWebsite") : <>{tc("composer.expectPrefix")} {destination === "whatsapp"
                    ? whatsappExpectation(whatsappLedger ?? undefined)
                    : tc("composer.expectInstant")} {REVIEW_AND_SPEND}</>}
                </p>

                {destination === "instant_form" && formsLoading && <p role="status" className="text-sm text-slate-500">{tc("composer.loadingForms")}</p>}
                {destination === "instant_form" && formsError && (
                  <Alert variant="warning">
                    {tc("composer.formsError", { error: formsError })}
                    <Button variant="outline" onClick={() => setFormsRetry(current => current + 1)} disabled={formsLoading}>
                      <RefreshCw className="h-4 w-4" aria-hidden="true" /> {tc("composer.retryForms")}
                    </Button>
                  </Alert>
                )}

                <details id="who-sees-it" open={whoOpen} onToggle={(event) => setWhoOpen(event.currentTarget.open)} className="group border-y border-slate-200">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 py-2 [&::-webkit-details-marker]:hidden">
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-open:rotate-90" aria-hidden="true" />
                    <span className="text-sm font-medium text-slate-900">{tc("composer.whoSees")}</span>
                    <span className="min-w-0 truncate text-xs text-slate-500 max-sm:hidden">{tc("composer.whoSeesHint")}</span>
                  </summary>
                <div className="flex flex-col gap-4 pb-4 pt-2">
                <div className="flex flex-col gap-2">
                  <div><Label htmlFor="campaign-goal">{tc("composer.goal")}</Label><Input id="campaign-goal" value={draftGoal} onChange={(event) => setDraftGoal(event.target.value)} placeholder={tn("labels.goalHint")} /></div>
                  <Label className="mt-4">{tc("composer.audienceLocation")}</Label>
                  <TargetingControls words={campaignWords} country={business.country}
                    value={targeting}
                    onDecide={(field) => void requestAudienceRecommendation(field)}
                    onChange={(value) => { setTargeting(value.radiusKm !== targeting.radiusKm ? { ...value, locationMode: "manual" } : value); if (!unresolvedRecovery()) setPrepareReview(null); }}
                    brandAreas={business.locations ?? []}
                    plannedAreas={plannedAreas}
                    plannedExclusions={plannedExclusions}
                    areaFields={<>
                      <div><Label htmlFor="planned-areas">{tc("composer.plannedAreas")}</Label><Textarea id="planned-areas" rows={2} placeholder={tn("labels.placesHint")} value={includedNames} onChange={(event) => { setIncludedNames(event.target.value); setPrepareReview(null); }} className="mt-1 rounded-md p-2" /></div>
                      <div><Label htmlFor="planned-exclusions">{tc("composer.excludedAreas")}</Label><Textarea id="planned-exclusions" rows={2} placeholder={tn("labels.placesHint")} value={excludedNames} onChange={(event) => { setExcludedNames(event.target.value); setPrepareReview(null); }} className="mt-1 rounded-md p-2" /></div>
                    </>}
                  />
                  <Button id="recommend-audience" variant="outline" onClick={() => void requestAudienceRecommendation()} disabled={preparing || selected.size === 0 || budget <= 0}>
                    <Sparkles className="h-4 w-4" aria-hidden="true" /> {tc("composer.recommend")}
                  </Button>
                  {targeting.audience && <div className="space-y-3 border-t border-slate-200 pt-3">
                    <p className="text-sm text-slate-700">{targeting.audience.rationale}</p>
                    <div><Label htmlFor="audience-interests">{tc("composer.interests")}</Label>
                      <Textarea id="audience-interests" rows={3} value={targeting.audience.interestNames.join("\n")} onChange={(event) => setTargeting({ ...targeting, audience: { ...targeting.audience!, interestNames: event.target.value.split("\n") } })} className="mt-1 rounded-md p-2" />
                    </div>
                    <p className="text-xs text-slate-500">{tc("composer.interestsNote")}</p>
                  </div>}
                </div>

                <CampaignTestOptions abTest={abTest} onAbTest={setAbTest} totalDailyBudget={totalDailyBudget}
                  adSetCount={composerAdSetCount} agePending={abTest && targeting.ageMode === "ai"}
                  {...(internal ? { noFacebookReels, onNoFacebookReels: setNoFacebookReels } : {})} />
                </div>
                </details>

                <div className="grid gap-5 border-t border-slate-200 pt-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(15rem,1fr)]">
                  <CampaignLaunchReview
                    selectedCount={selected.size}
                    budget={totalDailyBudget}
                    leadFormName={selectedLeadForm?.name}
                    destination={destination}
                    websiteReview={destination === "website" ? { goal: websiteGoal, attribution: null, copy: websiteCopy.review } : undefined}
                    whatsappNumber={destination === "whatsapp" && whatsappSelection.draft.whatsappNumber ? whatsappSelection.draft.whatsappNumber : undefined}
                    website={business.website} websiteAds={destination === "website" ? adsFor(selected) : undefined} words={campaignWords}
                    weeklyCap={composerCap}
                    animateImage={internal && animateImage}
                    onAnimateImage={internal ? (value) => { setAnimateImage(value); setPrepareReview(null); } : undefined}
                    audience={[
                      audiencePreview,
                      targeting.ageMode === "manual" ? tc("composer.ageManual", { min: targeting.ageMin, max: targeting.ageMax === 65 ? tc("composer.ageMax65") : targeting.ageMax }) : tc("composer.ageAi"),
                      { all: tc("composer.genderAll"), men: tc("composer.genderMen"), women: tc("composer.genderWomen") }[targeting.gender ?? "all"],
                      targeting.cityScope === "city_only" ? tc("composer.cityOnly") : tc("composer.cityRadius", radiusDisplay(targeting.radiusKm, business.country, (unit) => tc(`distance.${unit}`))),
                      ...(targeting.audience?.interestNames.length ? [tc("composer.interestsList", { names: targeting.audience.interestNames.join(", ") })] : []),
                    ].join("; ")}
                  />
                  {previewAds.length > 0 && (
                    <section aria-label={tc("review.previewEachAd")} className="min-w-0">
                      <h3 className="mb-3 text-sm font-semibold text-slate-900">{tc("review.previewEachAd")}</h3>
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                        {previewAds.map((ad) => {
                          const title = ad.headline?.trim() || tc("picker.thisAd");
                          const isVideo = ad.media_asset_id !== null && ad.media_asset_id !== undefined
                            && videoAssetIds.includes(ad.media_asset_id);
                          return <div key={ad.id} className="flex min-w-0 flex-col gap-2"><PlacementPreview imageUrl={ad.image_url} title={title} verdicts={null} />
                            {isVideo && <p className="text-xs text-slate-500">{tc("review.videoPreviewUnavailable")}</p>}</div>;
                        })}
                      </div>
                    </section>
                  )}
                </div>

                {placedError?.at === "composer" && <p ref={placedErrorRef} role="alert" className="scroll-mt-24 text-sm font-medium text-red-800">{placedError.message}</p>}
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="outline" onClick={() => void prepareManualCampaign(false)} disabled={preparing || creating}>
                    <Save className="h-4 w-4" aria-hidden="true" /> {tc("composer.saveDraft")}
                  </Button>
                  {/* #772: incomplete stays tappable (aria-disabled, so telemetry skips it) and says what's missing beside the control. */}
                  <Button data-product-event="campaign.review" onClick={() => void prepareManualCampaign()} disabled={preparing} aria-disabled={selected.size === 0 || budget <= 0 || composerCap?.exceeds || Boolean(pilotLimitError) || undefined}>
                    {preparing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    {tc("composer.check")}
                  </Button>
                </div>
                <details className="border-t border-slate-200 pt-3"><summary className="flex min-h-11 cursor-pointer items-center text-xs font-medium text-slate-500">{tc("composer.afterCreation")}</summary><HowItWorks /></details>
              </>
            )}
            </fieldset>
            {preparing && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <p role="status" className="text-sm text-slate-600">{preparationStage}</p>
                <Button variant="outline" onClick={() => stopPreparation()}>
                  <X className="h-4 w-4" aria-hidden="true" /> {tc("composer.stop")}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      </div>
  );
}
