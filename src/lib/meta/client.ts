import "server-only";

import * as campaigns from "./client/campaigns";
import type { CampaignContext, Rest } from "./client/campaigns";
import * as transport from "./client/transport";
import type { TransportContext } from "./client/transport";
import type { SetupReads } from "@/lib/meta-shared/setup-checklist";
import type { CampaignDeliverySnapshot } from "./types";
import { type AdResult, type CampaignInsights, type MetaCampaignState } from "./insights";
import { type WhatsAppNumberSource } from "@/lib/meta-shared/whatsapp-status-shared";
import { normalizeWhatsAppNumber } from "./whatsapp-numbers";
import { resolveWhatsAppNumberCandidate } from "./whatsapp-number-selection";
import { MetaError } from "./errors";
import { getAdResults, getCampaignInsights, readAdReview, readCampaignDelivery, readLifetimeSpendPaise, type ReadContext } from "./client/reads";
import type { AdReview } from "./client/ad-review";
import * as status from "./client/status";
export { whatsappWelcomeMessage, type WhatsAppOpening } from "./client/whatsapp-opening";
export { ICE_BREAKER_LIMITS } from "@/lib/meta-shared/limits";
export { adSetTargeting, placementCreativeSpec } from "./client/specs";
import * as createCampaign from "./client/create-campaign";
import type { CreateCampaignContext } from "./client/create-campaign";
import * as setupReads from "./client/setup-reads";
import { validateLeadForm, type LeadFormValidation } from "./client/lead-form-write";
import * as geoReads from "./client/geo-reads";
import type { SetupReadContext } from "./client/setup-reads";
import type { GeoContext } from "./client/geo-reads";
import * as accountCap from "./client/account-cap";
import type { AccountContext } from "./client/account-cap";
import type { StatusContext } from "./client/status";
import * as adSets from "./client/ad-sets";
import type { AdSetContext, AdSetBudget, AdSetBudgetChange } from "./client/ad-sets";
import { type AudienceChanges, type AudienceEdit } from "./client/audience";
export { needsRebuild, withoutAudienceNetwork, type AudienceChanges, type AudienceEdit } from "./client/audience";
export type { AdSetBudget, AdSetBudgetChange } from "./client/ad-sets";
export { MetaCreateRolledBackError, MetaWriteUncertainError } from "./client/write-errors";
export { adReviewState, type AdReview, type AdReviewFeedback, type AdReviewState } from "./client/ad-review";
export { CampaignDeliveryError, CampaignGoneError } from "./errors";
export { MetaError, MetaThrottledError, isMetaReauthError, isMetaReadInterruption, isThrottleCode, metaErrorCode, optionalAdResultsFailure, throttleWaitMs, type MetaErrorDetails } from "./errors";
import {
  fetchAdImage, findAdVideoByName, readAdVideo, startAdVideo, uploadAdImageBytes, type AdVideoLookup, type AdVideoState,
} from "./media";
import { readTrackingStatus, type TrackingEvent, type TrackingStatus } from "./pixels";
import { collectLeadPages, type MetaLeadPage } from "./lead-pages";
export type { MetaLeadPage } from "./lead-pages";
export { destinationCTA, destinationPlan, websiteUrlTags, type AdDestination, type DestinationPlan } from "./destinations";
export { CREATIVE_FEATURES_OPT_OUT, CREATIVE_OPT_OUT_FORM, creativeFeaturesForm } from "./creative-opt-out";
export { buildGeoLocations, geoItemsToTargeting, hasGeo, pickBestGeoMatch } from "./geo";
export { splitAgeRange } from "@/lib/campaign/ad-count";
export type { AdResult, CampaignInsights, MetaCampaignState } from "./insights";
export type { CampaignDeliverySnapshot } from "./types";

export * from "./client/types";
import type { MetaCredentials, LeadForm, MetaLead, GeoTargeting, GeoSearchResult, AdStatus, ResolvedGeo, CreateCampaignResult, PausedCampaignTree, CappedAdSet, AccountFunding, CappedActivation } from "./client/types";
export { metaErrorMessage, friendlyMetaError, type GraphErrorBody } from "./client/error-messages";
export { editedCreativeForm, type AdCopyEdit } from "./client/creative-edit";




/** One ad set in a campaign — its own audience, for an audience A/B test. */
export interface AdSetVariant {
  label?: string;
  ageMin?: number;
  ageMax?: number;
  location?: GeoTargeting;
  excludedLocation?: GeoTargeting;
}

/**
 * Meta Marketing API wrapper (Graph, version in graph-version.ts). Creates Advantage+ lead campaigns in
 * PAUSED state (no spend until activated) and reads insights. Validated against
 * a live ad account.
 */
export class MetaClient {
  private pageAccessToken: Promise<string> | null = null;

  constructor(
    private readonly creds: MetaCredentials,
    private readonly executionSignal?: AbortSignal,
    private readonly writes: "all" | "pause-only" = "all",
  ) {}

  /** The ad account every call of this client goes to. */
  get adAccountId(): string {
    return this.creds.adAccountId;
  }

  private get transport(): TransportContext {
    return { accessToken: this.creds.accessToken, executionSignal: this.executionSignal, writes: this.writes };
  }

  private graph<T>(path: string, opts: { method?: string; token?: string; form?: Record<string, string>; signal?: AbortSignal; retryTimeout?: boolean } = {}): Promise<T> {
    return transport.graph<T>(this.transport, path, opts);
  }

  /**
   * #1649: removes the app's whole grant for this Meta user (every business they connected with it). Callers check
   * the user has no other live connection first. A write, so the smoke account (pause-only) can't send it.
   */
  async revokeGrant(subjectId: string): Promise<void> {
    if (!/^\d+$/.test(subjectId)) throw new MetaError("Invalid Meta user.");
    await this.graph(`${subjectId}/permissions`, { method: "DELETE" });
  }

  getPageAccessToken(): Promise<string> {
    if (!this.pageAccessToken) {
      this.pageAccessToken = this.graph<{ access_token?: string }>(
        `${this.creds.pageId}?fields=access_token`,
      ).then(data => {
        if (!data.access_token) throw new MetaError("Could not retrieve page access token.");
        return data.access_token;
      }).catch(error => {
        this.pageAccessToken = null;
        throw error;
      });
    }
    return this.pageAccessToken;
  }

  /**
   * The verified WhatsApp number for click-to-WhatsApp ads: the Page's linked number, or a
   * requested number on a WhatsApp Business Account owned by the ad account's own business
   * (Meta accepts those for the Page even when the Page fields are empty, #157) that is also
   * **bound to this AdBrain business** (#253): businesses can share one Meta business, so being
   * on its WABAs alone doesn't make a number theirs. A request may name the number by its mask
   * ("+91 ••••• 4842", #235); it must match exactly one of those.
   */
  async getWhatsAppNumber(requested: string | null | undefined, bound: readonly string[] = [], source?: WhatsAppNumberSource): Promise<string | null> {
    const candidate = await this.resolveWhatsAppNumberCandidate(requested, source);
    if (!candidate || (candidate.source === "business" && !bound.some((number) => normalizeWhatsAppNumber(number) === candidate.number))) return null;
    return candidate.number;
  }

  /** The caller must enforce business bindings before using a business-number candidate. */
  async resolveWhatsAppNumberCandidate(requested: string | null | undefined, source?: WhatsAppNumberSource): Promise<{ number: string; source: WhatsAppNumberSource } | null> {
    return resolveWhatsAppNumberCandidate(
      requested,
      source,
      this.pageWhatsAppNumber(),
      () => this.businessWhatsAppNumbers(),
    );
  }

  private get setupContext(): SetupReadContext {
    return {
      creds: this.creds,
      graph: <T>(path: string, opts?: { token?: string; retryTimeout?: boolean; method?: string; form?: Record<string, string> }) => this.graph<T>(path, opts),
      getPageAccessToken: () => this.getPageAccessToken(),
    };
  }

  private get geoContext(): GeoContext {
    return {
      graph: <T>(path: string, opts?: { signal?: AbortSignal }) => this.graph<T>(path, opts),
      searchGeoLocations: query => this.searchGeoLocations(query),
    };
  }

  /**
   * The Instagram account that speaks for the Page: its linked business account, else the
   * Page-backed one. Placement creatives must name it, or Meta refuses the ad (#333).
   */
  getPageInstagramId(): Promise<string | null> { return setupReads.getPageInstagramId(this.setupContext); }

  /** #1016: the read-only reads behind Settings' setup checklist. */
  setupReads(): Promise<SetupReads> { return setupReads.setupReads(this.setupContext); }

  /** WhatsApp numbers usable for this Page's ads: the Page's own, and those on the ad account business's WABAs (#235). */
  whatsappNumbers(): Promise<{ page: string | null; business: string[]; businessUnavailable?: true; pageUnavailable?: true; pageReadError?: unknown }> { return setupReads.whatsappNumbers(this.setupContext); }
  private pageWhatsAppNumber(): Promise<string | null> { return setupReads.pageWhatsAppNumber(this.setupContext); }

  private businessWhatsAppNumbers(): Promise<string[] | MetaError> { return setupReads.businessWhatsAppNumbers(this.setupContext); }

  /** One active lead form on the connected Page, or null if it is archived, elsewhere or unreadable. */
  /** #3511: would Meta accept this lead form? validate_only, nothing is created. */
  validateLeadForm(spec: Record<string, unknown>): Promise<LeadFormValidation> { return validateLeadForm(this.setupContext, spec); }
  readActiveLeadForm(formId: string): Promise<LeadForm | null> { return setupReads.readActiveLeadForm(this.setupContext, formId); }
  listLeadFormsPage(opts: { after?: string | null } = {}): Promise<MetaLeadPage<LeadForm>> { return setupReads.listLeadFormsPage(this.setupContext, opts); }

  listLeadsForFormPage(formId: string, opts: { limit?: number; after?: string | null } = {}): Promise<MetaLeadPage<MetaLead>> { return setupReads.listLeadsForFormPage(this.setupContext, formId, opts); }

  /** Search Meta's location database for a place name. */
  searchGeoLocations(query: string, opts: { types?: string[]; limit?: number; signal?: AbortSignal } = {}): Promise<GeoSearchResult[]> { return geoReads.searchGeoLocations(this.geoContext, query, opts); }

  /** #741: the out-of-area exclusions for an ad set's included places; null for a country-wide or non-Indian area. */
  serviceAreaExclusionsFor(location: GeoTargeting | undefined): Promise<GeoTargeting | null> { return geoReads.serviceAreaExclusionsFor(this.geoContext, location); }

  /** Resolve human place names into a Meta geo targeting spec; names that don't resolve are reported in `unresolved`. */
  resolveGeoTargeting(names: string[], opts: { radiusKm?: number; preferCountry?: string; cityScope?: "city_only" | "radius" } = {}): Promise<ResolvedGeo> { return geoReads.resolveGeoTargeting(this.geoContext, names, opts); }

  /** Active instant lead forms on the page. */
  async listLeadForms(): Promise<LeadForm[]> {
    const forms = await collectLeadPages(after => this.listLeadFormsPage({ after }));
    return forms.filter(form => form.status === "ACTIVE");
  }

  /** Instant-form leads for a given lead form (newest first). */
  async listLeadsForForm(
    formId: string,
    opts: { limit?: number } = {},
  ): Promise<MetaLead[]> {
    return collectLeadPages(after => this.listLeadsForFormPage(formId, { ...opts, after }));
  }

  /** Upload an image to the ad account and return its hash. */
  async uploadAdImage(imageUrl: string): Promise<string> {
    return this.uploadAdImageBytes(await fetchAdImage(imageUrl, this.executionSignal));
  }

  uploadAdImageBytes(bytes: Uint8Array): Promise<string> { return uploadAdImageBytes((path, opts) => this.graph(path, opts), this.creds.adAccountId, bytes); }

  /** #749: start an owner's video upload by URL (Meta pulls it); poll `readAdVideo` until it's ready. */
  startAdVideo(input: { fileUrl: () => string | Promise<string>; name: string; title: string }): Promise<string> { return startAdVideo((path, opts) => this.graph(path, opts), this.creds.adAccountId, input); }
  readAdVideo(videoId: string): Promise<AdVideoState> { return readAdVideo((path, opts) => this.graph(path, opts), videoId); }

  /** #749: settle a video upload whose answer never came back by the name AdBrain gave it. */
  findAdVideoByName(name: string): Promise<AdVideoLookup> { return findAdVideoByName((path, opts) => this.graph(path, opts), this.creds.adAccountId, name); }

  /** #2712: whether the ad account's pixel saw Lead/Purchase events in the last 7 days (read-only). */
  trackingStatus(options: { pixelId?: string; need?: TrackingEvent; now?: Date; propagateReauth?: boolean } = {}): Promise<TrackingStatus> { return readTrackingStatus((path, opts) => this.graph(path, opts), this.creds.adAccountId, options); }

  private get campaignCtx(): CampaignContext {
    return { creds: this.creds, graph: <T>(path: string, opts?: { method?: string; form?: Record<string, string> }) => this.graph<T>(path, opts) };
  }

  resolveAudienceInterests(...args: Rest<typeof campaigns.resolveAudienceInterests>) { return campaigns.resolveAudienceInterests(this.campaignCtx, ...args); }
  replaceAdCreative(...args: Rest<typeof campaigns.replaceAdCreative>) { return campaigns.replaceAdCreative(this.campaignCtx, ...args); }

  listCampaigns(...args: Rest<typeof campaigns.listCampaigns>) { return campaigns.listCampaigns(this.campaignCtx, ...args); }
  listCampaignsPage(...args: Rest<typeof campaigns.listCampaignsPage>) { return campaigns.listCampaignsPage(this.campaignCtx, ...args); }

  listGoneCampaigns(...args: Rest<typeof campaigns.listGoneCampaigns>) { return campaigns.listGoneCampaigns(this.campaignCtx, ...args); }
  readBoundCampaign(...args: Rest<typeof campaigns.readBoundCampaign>) { return campaigns.readBoundCampaign(this.campaignCtx, ...args); }

  private verifyCampaignBinding(...args: Rest<typeof campaigns.verifyCampaignBinding>) { return campaigns.verifyCampaignBinding(this.campaignCtx, ...args); }
  private readCampaignBinding(...args: Rest<typeof campaigns.readCampaignBinding>) { return campaigns.readCampaignBinding(this.campaignCtx, ...args); }


  private get campaignOps(): CreateCampaignContext {
    return {
      creds: this.creds,
      graph: <T>(path: string, opts?: { method?: string; form?: Record<string, string> }) => this.graph<T>(path, opts),
      getWhatsAppNumber: (requested, bound, source) => this.getWhatsAppNumber(requested, bound, source),
      serviceAreaExclusionsFor: location => this.serviceAreaExclusionsFor(location),
      getPageInstagramId: () => this.getPageInstagramId(),
      readAdVideo: videoId => this.readAdVideo(videoId),
      uploadAdImage: imageUrl => this.uploadAdImage(imageUrl),
      uploadAdImageBytes: bytes => this.uploadAdImageBytes(bytes),
    };
  }

  createLeadCampaign(params: Parameters<typeof createCampaign.createLeadCampaign>[1]): Promise<CreateCampaignResult> { return createCampaign.createLeadCampaign(this.campaignOps, params); }







  private get reads(): ReadContext {
    return {
      creds: this.creds,
      executionSignal: this.executionSignal,
      graph: <T>(path: string) => this.graph<T>(path),
      readCampaignBinding: (campaignId, withState) => this.readCampaignBinding(campaignId, withState),
      verifyCampaignBinding: (campaignId) => this.verifyCampaignBinding(campaignId),
    };
  }

  getCampaignInsights(campaignId: string, options?: { weekly?: boolean; onOptionalReadFailure?: () => void }): Promise<CampaignInsights> { return getCampaignInsights(this.reads, campaignId, options); }

  /** #783: each ad's lifetime results (#1022: or one day's); see client/reads. */
  getAdResults(campaignId: string, options?: { day?: string }): Promise<AdResult[]> { return getAdResults(this.reads, campaignId, options); }

  /** Read-only lifetime spend (account currency, exact paise) for customer cost evidence (#216). */
  readLifetimeSpendPaise(campaignId: string): Promise<number> { return readLifetimeSpendPaise(this.reads, campaignId); }

  readCampaignDelivery(
    campaignId: string,
    expected: { dailyBudgetRupees: number; status: string; adSetIds: string[]; adIds: string[]; cappedAdSetIds?: string[] },
  ): Promise<CampaignDeliverySnapshot> {
    return readCampaignDelivery(this.reads, campaignId, expected);
  }

  /** Meta's review state for every ad in the campaign, with its reasons in English. */
  readAdReview(campaignId: string): Promise<AdReview[]> { return readAdReview(this.reads, campaignId); }

  private get status(): StatusContext {
    return {
      creds: this.creds,
      graph: <T>(path: string, opts?: { method?: string; form?: Record<string, string> }) => this.graph<T>(path, opts),
      verifyCampaignBinding: campaignId => this.verifyCampaignBinding(campaignId),
      readCampaignDelivery: (campaignId, expected) => this.readCampaignDelivery(campaignId, expected),
    };
  }

  /** Read-only: true when the campaign and all its ad sets and ads are paused. */
  readCampaignStopped(campaignId: string): Promise<boolean> { return status.readCampaignStopped(this.status, campaignId); }
  deleteObject(id: string): Promise<void> { return status.deleteObject(this.status, id); }

  verifyCampaignActivation(
    campaignId: string,
    expected: { dailyBudgetRupees: number; status: string; adSetIds: string[]; adIds: string[]; cappedAdSetIds?: string[]; keepPaused?: string[] },
  ): Promise<CampaignDeliverySnapshot> {
    return status.verifyCampaignActivation(this.status, campaignId, expected);
  }

  enforceCampaignSpendCap(campaignId: string, maximumPaise: number): Promise<void> { return status.enforceCampaignSpendCap(this.status, campaignId, maximumPaise); }

  /** Pause or resume a campaign after verifying its account and Page. */
  updateCampaignStatus(campaignId: string, newStatus: "ACTIVE" | "PAUSED"): Promise<void> { return status.updateCampaignStatus(this.status, campaignId, newStatus); }

  /** Emergency stop: pauses the campaign, then its intended ad sets and ads, and reads all three levels back. Never writes anything but PAUSED. */
  pauseCampaignTree(campaignId: string, children: { adSetIds: string[]; adIds: string[] }): Promise<PausedCampaignTree> { return status.pauseCampaignTree(this.status, campaignId, children); }

  /** #1045: turns one ad of a verified campaign off (or back on) and reads it back; `validateOnly` asks Meta to check without writing. */
  setAdStatus(campaignId: string, adId: string, newStatus: "PAUSED" | "ACTIVE", options: { validateOnly?: boolean } = {}): Promise<AdStatus> { return status.setAdStatus(this.status, campaignId, adId, newStatus, options); }

  /** #1055: the original ad each given ad was copied from; an original maps to itself. Read-only. */
  adSources(adIds: string[]): Promise<Record<string, string>> { return status.adSources(this.status, adIds); }
  private writeStatus(id: string, newStatus: "ACTIVE" | "PAUSED" | "ARCHIVED") { return status.writeStatus(this.status, id, newStatus); }

  /** Turns on only the capped ad set from createCappedAdSet, its ad copies and the campaign, after re-reading the approved lifetime cap. */
  activateCappedTree(campaignId: string, capped: CappedAdSet): Promise<CappedActivation> { return status.activateCappedTree(this.status, campaignId, capped); }

  async getCampaignState(campaignId: string): Promise<MetaCampaignState | null> {
    return (await this.readCampaignBinding(campaignId, true)).state;
  }

  private get accountOps(): AccountContext {
    return {
      creds: this.creds,
      graph: <T>(path: string, opts?: { method?: string; form?: Record<string, string> }) => this.graph<T>(path, opts),
    };
  }

  /** #1799: Meta's smallest campaign spend_cap for this INR account (paise), or null; see campaign/spend-cap-minimum. */
  readMinCampaignSpendCapPaise(): Promise<number | null> { return accountCap.readMinCampaignSpendCapPaise(this.accountOps); }

  /** Live ad account funding (#245): Meta's account spending limit and amount spent, both media paise excluding GST. */
  readAccountFunding(): Promise<AccountFunding> { return accountCap.readAccountFunding(this.accountOps); }

  /** #1058: the lifetime budget still to spend on this ad account's running capped runs; `exclude` leaves out ad sets being edited. Read-only, fails closed. */
  readLiveCappedRuns(exclude: string[] = []): Promise<{ runs: number; remainingPaise: number; uncapped: { adSets: number; dailyPaise: number } }> { return accountCap.readLiveCappedRuns(this.accountOps, exclude); }

  /** Sets the ad account's spending limit (#522) and reads it back; fails closed if Meta allows more room than `maxRoomPaise`. */
  setAccountSpendCap(capPaise: number, maxRoomPaise: number): Promise<AccountFunding> { return accountCap.setAccountSpendCap(this.accountOps, capPaise, maxRoomPaise); }

  private get adSetOps(): AdSetContext {
    return {
      creds: this.creds,
      graph: <T>(path: string, opts?: { method?: string; form?: Record<string, string> }) => this.graph<T>(path, opts),
      verifyCampaignBinding: campaignId => this.verifyCampaignBinding(campaignId),
      writeStatus: (id, newStatus) => this.writeStatus(id, newStatus),
    };
  }

  /**
   * Caps total spend on Meta's side when the amount is below the campaign spend-cap minimum: a new PAUSED
   * ad set with lifetime_budget = the approved amount and an end date, holding PAUSED copies of the
   * reviewed ads. Read back; on any difference the new ad set is removed. Never writes anything but PAUSED.
   */
  createCappedAdSet(
    campaignId: string,
    input: { sourceAdSetId: string; sourceAdIds: string[]; lifetimeBudgetPaise: number; endTime: Date },
  ): Promise<CappedAdSet> {
    return adSets.createCappedAdSet(this.adSetOps, campaignId, input);
  }

  /** #773: change a launched ad set's audience (patched in place, or rebuilt when Meta refuses the patch). */
  editAdSetTargeting(
    campaignId: string,
    input: { adSetId: string; adIds: string[]; changes: AudienceChanges },
    options: { validateOnly?: boolean } = {},
  ): Promise<AudienceEdit> {
    return adSets.editAdSetTargeting(this.adSetOps, campaignId, input, options);
  }

  readAdSetBudget(campaignId: string, adSetId: string): Promise<AdSetBudget> { return adSets.readAdSetBudget(this.adSetOps, campaignId, adSetId); }

  /** #774: change a launched ad set's daily budget, lifetime budget or end time in place. */
  editAdSetBudget(campaignId: string, adSetId: string, change: AdSetBudgetChange, options: { validateOnly?: boolean } = {}): Promise<AdSetBudget> { return adSets.editAdSetBudget(this.adSetOps, campaignId, adSetId, change, options); }
}
