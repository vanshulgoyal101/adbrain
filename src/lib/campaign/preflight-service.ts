import { isDraftExpired, type DraftRecord } from "@/lib/campaign/draft-store";
import type { AppLocale } from "@/i18n/locale";
import {
  runPreflight,
  type PreflightConnection,
  type PreflightCreative,
  type PreflightForm,
  type PreflightGeo,
} from "@/lib/campaign/preflight";
import type { DraftInput, ReviewDTO } from "@/lib/campaign/connect-contracts";
import type { ResolvedWhatsAppMessage } from "@/lib/campaign/whatsapp-template";
import { printedPhoneProblem } from "@/lib/creative/printed-phone";
import { alignPrintedNumbers } from "@/lib/creative/chat-number";
import type { LeadDestination } from "@/lib/types/campaign";
import type { ReviewDestination } from "@/lib/campaign/plan-check";
import { websiteAdLink } from "@/lib/campaign/website-review";
import type { WebsiteReach } from "@/lib/campaign/website-reach";
import type { WhatsAppNumberSource } from "@/lib/meta-shared/whatsapp-status-shared";
import { conversionGoal, websiteGoalOpen, type ConversionGoal, type ReviewTracking } from "@/lib/campaign/website-tracking";

export type PreflightActor = {
  businessId: string;
  userId: string;
};

export type PreflightLoaders = {
  findDraft: (actor: PreflightActor, draftId: string) => Promise<DraftRecord | null>;
  findCreatives: (businessId: string, creativeIds: string[]) => Promise<PreflightCreative[]>;
  findForm: (businessId: string, formId: string) => Promise<PreflightForm | null>;
  findWhatsAppNumber?: (actor: PreflightActor, requested?: string, source?: WhatsAppNumberSource, choiceId?: string) =>
    Promise<{ number: string; source: WhatsAppNumberSource } | null>;
  findWebsite?: (actor: PreflightActor) => Promise<string | null>;
  /** #2599: opens a website ad's link; Review blocks the ad unless it reaches the advertiser's own site. */
  checkWebsite?: (url: string) => Promise<WebsiteReach>;
  /** #840: the WhatsApp message launch will send, and a problem with this campaign's edit; null when unreadable. */
  findWhatsAppMessage?: (actor: PreflightActor, draft: DraftInput) => Promise<{ message: ResolvedWhatsAppMessage; problem: string | null } | null>;
  /** The business's industry, for the health claim rules on the ad wording (#739). */
  findVertical?: (actor: PreflightActor) => Promise<string | null>;
  /** #3541: the Brand phone and market the printed pictures are checked against. */
  findBusinessPhone?: (actor: PreflightActor) => Promise<{ phone: string | null; country: string | null } | null>;
  /** #418 rule 5: the Brand's facts (USPs, description), for the proof-line warning only. */
  findBrandFacts?: (actor: PreflightActor) => Promise<string[]>;
  /** #780: current Brand facts and vertical for owner-written ads; required only when one is selected. */
  findOwnWordsContext?: (actor: PreflightActor) => Promise<{ brandFacts: string[]; vertical: string | null }>;
  /** #419 2(b): the business's own cost per result for this kind of campaign, or null. */
  findCostPerResult?: (actor: PreflightActor, destination: Exclude<LeadDestination, "call">) => Promise<number | null>;
  /** #2274: redraws one picture's printed phone over its saved background; the new picture's URL, or null. */
  redrawPictureNumber?: (actor: PreflightActor, creativeId: string, phone: string) => Promise<string | null>;
  /** #784: the owner confirmed the current rights terms for their own photos; read only when an ad uses one. */
  findMediaConsent?: (actor: PreflightActor) => Promise<boolean>;
  /** Server-only eligibility, evaluated for the authorized Review actor. */
  isMediaPilot: (actor: PreflightActor) => boolean;
  /** #2714: the Brand's chosen tracking and Meta's read of it for a signup or sales goal; absent or failing blocks Review. */
  findTracking?: (actor: PreflightActor, goal: ConversionGoal) => Promise<ReviewTracking>;
  getConnection: (actor: PreflightActor) => Promise<PreflightConnection | null>;
  resolveGeo: (actor: PreflightActor, draft: DraftRecord) => Promise<PreflightGeo>;
  hash: (payload: string) => string;
};

export type PreflightServiceResult =
  | { kind: "review"; review: ReviewDTO }
  | { kind: "not_found" }
  | { kind: "forbidden" }
  | { kind: "stale"; draftVersion: number }
  /** #2688: a website draft from an account website ads aren't open to (website-gate.ts). */
  | { kind: "website_closed" };

export async function prepareCampaignReview(
  loaders: PreflightLoaders,
  input: {
    actor: PreflightActor;
    draftId: string;
    requestedDraftVersion: number;
    now: string;
    /** #2333: the blocker sentences' language; English when absent. */
    locale?: AppLocale;
    /** #2688: asked only for a website draft; absent means closed. */
    websiteOpen?: () => boolean | Promise<boolean>;
  },
): Promise<PreflightServiceResult> {
  const draft = await loaders.findDraft(input.actor, input.draftId);
  if (!draft) return { kind: "not_found" };
  if (draft.businessId !== input.actor.businessId || draft.ownerId !== input.actor.userId) {
    return { kind: "forbidden" };
  }
  if (isDraftExpired(draft.expiresAt, input.now)) return { kind: "not_found" };
  if (draft.version !== input.requestedDraftVersion) {
    return { kind: "stale", draftVersion: draft.version };
  }

  const destination: ReviewDestination = draft.input.destination ?? "instant_form";
  // #2710/#2714: a signup or sales goal stays closed to every account until the CEO opens it (websiteGoalOpen).
  if (destination === "website" && !(websiteGoalOpen(draft.input.websiteGoal) && await input.websiteOpen?.())) return { kind: "website_closed" };
  const mediaPilotEnabled = loaders.isMediaPilot(input.actor);
  const goal = conversionGoal(draft.input.destination, draft.input.websiteGoal);
  const connectionPromise = loaders.getConnection(input.actor);
  const creativesPromise = loaders.findCreatives(input.actor.businessId, draft.input.creativeIds);
  const ownWordsContextPromise = creativesPromise.then((creatives) => {
    if (!creatives.some((creative) => creative.ownWords)) return undefined;
    if (!loaders.findOwnWordsContext) throw new Error("Current Brand facts could not be checked for owner-written ads.");
    return loaders.findOwnWordsContext(input.actor);
  });
  const [connection, creatives, form, geo, whatsappChoice, [website, websiteReach], costPerResultRupees, vertical, whatsappMessage, brandFacts, tracking, ownWordsContext] = await Promise.all([
    connectionPromise,
    creativesPromise,
    destination === "instant_form" && draft.input.leadFormId
      ? loaders.findForm(input.actor.businessId, draft.input.leadFormId)
      : Promise.resolve(null),
    loaders.resolveGeo(input.actor, draft),
    draft.input.destination === "whatsapp"
      ? loaders.findWhatsAppNumber?.(input.actor, draft.input.whatsappNumber, draft.input.whatsappNumberSource, draft.input.whatsappNumberChoiceId) ?? Promise.resolve(null)
      : Promise.resolve(null),
    destination === "whatsapp" ? Promise.resolve([undefined, undefined] as const) : websiteAndReach(loaders, input.actor, destination === "website"),
    // Only a warning depends on it: an unreadable history means no budget warning, never a failed review.
    // A visits website ad compares against its cost per landing-page view (#2601); a leads or sales goal has no such history.
    destination === "website" && draft.input.websiteGoal ? Promise.resolve(null)
      : loaders.findCostPerResult?.(input.actor, destination).catch(() => null) ?? Promise.resolve(null),
    loaders.findVertical?.(input.actor) ?? Promise.resolve(null),
    draft.input.destination === "whatsapp" ? loaders.findWhatsAppMessage?.(input.actor, draft.input) ?? Promise.resolve(null) : Promise.resolve(null),
    // Only a warning depends on it, like the cost per result.
    loaders.findBrandFacts?.(input.actor).catch(() => []) ?? Promise.resolve([]),
    // An unreadable tracking is a blocker (preflight.ts), never a pass.
    goal ? loaders.findTracking?.(input.actor, goal).catch(() => undefined) ?? Promise.resolve(undefined) : Promise.resolve(undefined),
    ownWordsContextPromise,
  ]);
  // #2274: the picture prints the chat's number, not an older Brand phone. Before the creative hash, so
  // Review and launch both see the redrawn picture.
  const whatsappNumber = whatsappChoice?.number ?? null;
  const redraw = loaders.redrawPictureNumber;
  const aligned = draft.input.destination === "whatsapp" && whatsappNumber && /^\+[1-9]\d{6,14}$/.test(whatsappNumber) && redraw
    ? await alignPrintedNumbers(creatives, whatsappNumber, (creative, phone) => redraw(input.actor, creative.id, phone))
    : { creatives, notice: null };
  // A failed read is no check, never a failed Review.
  const business = destination === "whatsapp" ? null : await loaders.findBusinessPhone?.(input.actor).catch(() => null);
  const phoneProblem = business ? printedPhoneProblem(aligned.creatives, business) : null;
  // A failed read throws (Review says try again), never a pass.
  const mediaConsent = creatives.some((creative) => creative.ownMedia) && loaders.findMediaConsent
    ? await loaders.findMediaConsent(input.actor)
    : undefined;

  return {
    kind: "review",
    review: runPreflight({
      draft: draft.input,
      draftId: draft.id,
      draftVersion: draft.version,
      connection,
      creatives: aligned.creatives,
      pictureNotice: aligned.notice ?? (phoneProblem?.blocking ? null : phoneProblem?.message ?? null),
      pictureBlocker: phoneProblem?.blocking ? phoneProblem.message : null,
      form,
      whatsappNumber,
      whatsappNumberSource: whatsappChoice?.source,
      whatsappMessage: whatsappMessage?.message ?? null,
      whatsappMessageProblem: whatsappMessage?.problem ?? null,
      website,
      websiteReach,
      tracking,
      vertical,
      brandFacts,
      ownWordsContext,
      geo,
      hash: loaders.hash,
      costPerResultRupees,
      locale: input.locale,
      mediaConsent,
      mediaPilotEnabled,
    }),
  };
}
/** The Brand website, and for a website ad whether its link opens; a failed check reads as unreachable, never a pass. */
async function websiteAndReach(loaders: PreflightLoaders, actor: PreflightActor, check: boolean): Promise<readonly [string | null | undefined, WebsiteReach | undefined]> {
  const website = await loaders.findWebsite?.(actor);
  const url = check ? websiteAdLink(website) : null;
  if (!url || !loaders.checkWebsite) return [website, undefined];
  const reach = await loaders.checkWebsite(url).catch((): WebsiteReach => ({ url, ok: false, problem: "unreachable" }));
  return [website, reach];
}
