import type { WhatsAppNumberSource } from "@/lib/meta-shared/whatsapp-status-shared";
import { MetaError, metaErrorCode } from "../errors";
import { hasGeo } from "../geo";
import { mergeExclusions } from "../service-area";
import { videoStorySpec, type AdVideoState } from "../media";
import { campaignObjective, destinationCTA, destinationPlan, destinationProblem, hasPlacementCreative, leavesAudienceNetworkOut, promotedObject, websiteUrlTags, type AdDestination, type WebsiteGoal } from "../destinations";
import { creativeFeaturesForm } from "../creative-opt-out";
import { withoutAudienceNetwork } from "./audience";
import { adSetTargeting, placementCreativeSpec } from "./specs";
import { MetaCreateRolledBackError } from "./write-errors";
import { whatsappWelcomeMessage, type WhatsAppOpening } from "./whatsapp-opening";
import type { AdSetVariant, AudienceInterest, CampaignMutationCheckpoint, CreateCampaignResult, CreativeInput, GeoTargeting } from "../client";

/** What launching a lead campaign needs from a MetaClient; the client builds one per call. */
export interface CreateCampaignContext {
  readonly creds: { adAccountId: string; pageId: string };
  graph<T>(path: string, opts?: { method?: string; form?: Record<string, string> }): Promise<T>;
  getWhatsAppNumber(requested: string | null | undefined, bound?: readonly string[], source?: WhatsAppNumberSource): Promise<string | null>;
  serviceAreaExclusionsFor(location: GeoTargeting | undefined): Promise<GeoTargeting | null>;
  getPageInstagramId(): Promise<string | null>;
  readAdVideo(videoId: string): Promise<AdVideoState>;
  uploadAdImage(imageUrl: string): Promise<string>;
  uploadAdImageBytes(bytes: Uint8Array): Promise<string>;
}

export async function createLeadCampaign(ctx: CreateCampaignContext, params: {
  name: string;
  dailyBudgetRupees: number;
  leadFormId?: string;
  link: string;
  creatives: CreativeInput[];
  ageMin?: number;
  ageMax?: number;
  interests?: AudienceInterest[];
  gender?: "all" | "men" | "women";
  location?: GeoTargeting;
  excludedLocation?: GeoTargeting;
  destination?: AdDestination;
  websiteGoal?: WebsiteGoal; pixelId?: string; // #2713: a website goal (absent: visits); leads/sales optimise for this pixel's Lead/Purchase
  whatsappNumber?: string;
  /** The source Review verified and hashed; it must still be the same source at creation. */
  whatsappNumberSource?: WhatsAppNumberSource;
  /** Numbers bound to this AdBrain business (#253); a non-Page number must be one of them. */
  boundWhatsAppNumbers?: readonly string[];
  whatsappGreeting?: WhatsAppOpening;
  phone?: string;
  variants?: AdSetVariant[];
  /** #2273 (#680 placement test): WhatsApp and lead-form ad sets leave Facebook Reels out. Off by default. */
  excludeFacebookReels?: boolean;
  onCheckpoint?: (checkpoint: CampaignMutationCheckpoint) => void | Promise<void>;
  /** A 9:16 couldn't be used and the ad fell back to the single 4:5 image (#333). */
  onStoryFallback?: (stage: "instagram" | "upload" | "creative" | "ad", errorCode: string) => void;
  /** #419: the ad set forms sent and, per ad, the creative form it runs on, for the plan check. */
  onPlanned?: (plan: { adSets: Record<string, string>[]; creatives: Record<string, string>[] }) => void;
  /** #2974: Meta's free image animation pilot; absent is explicitly OPT_OUT. */
  animateImage?: boolean;
}): Promise<CreateCampaignResult> {
  const locations = params.variants?.length
    ? params.variants.map((variant) => variant.location ?? params.location)
    : [params.location];
  if (locations.some((location) => !hasGeo(location))) {
    throw new MetaError("Choose a resolved campaign location before creating ads.");
  }
  const excludedLocations = params.variants?.length
    ? params.variants.map((variant) => variant.excludedLocation ?? params.excludedLocation)
    : [params.excludedLocation];
  if ([...locations, ...excludedLocations].some((location) => location?.cities?.some((city) =>
    city.radius !== undefined && (!Number.isFinite(city.radius) || city.radius < (city.distance_unit === "mile" ? 10 : 17) || city.radius > (city.distance_unit === "mile" ? 50 : 80)),
  ))) throw new MetaError("Meta city targeting requires a radius of 17-80 km (10-50 miles). Review the location radius.");
  const ageRanges = params.variants?.length ? params.variants : [params];
  if (ageRanges.some((range) => {
    const min = range.ageMin ?? params.ageMin;
    const max = range.ageMax ?? params.ageMax;
    return min === undefined || max === undefined || !Number.isInteger(min) || !Number.isInteger(max) || min < 18 || max > 65 || min > max;
  })) throw new MetaError("Review an explicit age range between 18 and 65+ before creating ads.");
  if ((params.interests?.length ?? 0) > 5 || params.interests?.some((interest) => !/^\d+$/.test(interest.id))) {
    throw new MetaError("Review valid Meta audience interests before creating ads.");
  }
  const acct = ctx.creds.adAccountId;
  if (params.gender !== undefined && !["all", "men", "women"].includes(params.gender)) {
    throw new MetaError("Choose a supported gender demographic before creating ads.");
  }
  const requested = params.destination ?? "instant_form";
  const problem = destinationProblem(requested, params);
  if (problem) throw new MetaError(problem);
  if (requested === "whatsapp") {
    if (!params.whatsappNumberSource
      || await ctx.getWhatsAppNumber(params.whatsappNumber, params.boundWhatsAppNumbers ?? [], params.whatsappNumberSource) !== params.whatsappNumber) {
      throw new MetaError("The Page-linked WhatsApp number changed. Review the campaign again.");
    }
  }

  // Call ads need a phone number — fetch the page's if none was passed.
  let phone = params.phone;
  if (requested === "call" && !phone) {
    try {
      const p = await ctx.graph<{ phone?: string }>(
        `${ctx.creds.pageId}?fields=phone`,
      );
      phone = p.phone;
    } catch {
      // Ignore — fallback logic handles a missing phone.
    }
  }

  // #741: work out every ad set's out-of-area exclusions before anything is created.
  const areaExclusions = new Map<GeoTargeting | undefined, GeoTargeting | null>();
  for (const location of new Set([params.location, ...(params.variants ?? []).map((variant) => variant.location ?? params.location)])) {
    areaExclusions.set(location, await ctx.serviceAreaExclusionsFor(location));
  }

  const campaign = await ctx.graph<{ id: string }>(`${acct}/campaigns`, {
    method: "POST",
    form: {
      name: params.name,
      objective: campaignObjective(requested, params.websiteGoal),
      status: "PAUSED",
      special_ad_categories: "[]",
      is_adset_budget_sharing_enabled: "false",
    },
  });
  await params.onCheckpoint?.({ phase: "campaign", externalId: campaign.id });
  // #735: a failure before the first ad set would leave an empty PAUSED campaign sync can't import.
  // Delete it; if Meta confirms, nothing is left. If the delete fails, the original error stands
  // and the operation is reconciled as before.
  const rollBack = async (error: unknown): Promise<never> => {
    try {
      await ctx.graph(encodeURIComponent(campaign.id), { method: "DELETE" });
    } catch {
      throw error;
    }
    throw new MetaCreateRolledBackError(campaign.id, error);
  };

  // Upload each creative image once and reuse the hash across all ad sets.
  const prepared: { input: CreativeInput; imageHash: string; storyHash: string | null; videoThumbnail: string | null }[] = [];
  // Placement creatives must name the Page's Instagram account; without one, skip the 9:16 (#333).
  let instagramUserId: string | null = null;
  try {
    if (hasPlacementCreative(requested) && params.creatives.some((creative) => creative.storyImage)) {
      instagramUserId = await ctx.getPageInstagramId().catch((error: unknown) => {
        params.onStoryFallback?.("instagram", metaErrorCode(error));
        return null;
      });
      if (!instagramUserId) params.onStoryFallback?.("instagram", "none");
    }
    for (let creativeIndex = 0; creativeIndex < params.creatives.length; creativeIndex++) {
      const c = params.creatives[creativeIndex];
      if (c.videoId) {
        if (requested !== "instant_form" && requested !== "whatsapp") throw new MetaError("Video ads can't go to a website yet.");
        const video = await ctx.readAdVideo(c.videoId);
        if (video.status !== "ready" || !video.thumbnailUrl) throw new MetaError("This video isn't ready at Meta yet.");
        await params.onCheckpoint?.({ phase: "creative", externalId: c.videoId, creativeIndex });
        prepared.push({ input: c, imageHash: "", storyHash: null, videoThumbnail: video.thumbnailUrl });
        continue;
      }
      const imageHash = await ctx.uploadAdImage(c.imageUrl);
      await params.onCheckpoint?.({
        phase: "creative",
        externalId: imageHash,
        creativeIndex,
      });
      // Placement images are proven for WhatsApp and lead-form ads that name the Page's Instagram (story-validate.json, leadform-placements-validate.json).
      let storyHash: string | null = null;
      const storyImage = instagramUserId ? await c.storyImage : null;
      if (storyImage) {
        storyHash = await ctx.uploadAdImageBytes(storyImage).catch((error: unknown) => {
          params.onStoryFallback?.("upload", metaErrorCode(error));
          return null;
        });
      }
      prepared.push({
        input: c,
        imageHash,
        storyHash,
        videoThumbnail: null,
      });
    }
  } catch (error) {
    await rollBack(error);
  }

  // One ad set per variant; the default is a single ad set from the params.
  const variants: AdSetVariant[] = params.variants?.length
    ? params.variants
    : [
        {
          ageMin: params.ageMin,
          ageMax: params.ageMax,
          location: params.location,
          excludedLocation: params.excludedLocation,
        },
      ];

  // Ages are validated above, so both bounds are set here.
  const targetingFor = (v: AdSetVariant, dest: AdDestination) => JSON.stringify((leavesAudienceNetworkOut(dest) ? (t: Record<string, unknown>) => withoutAudienceNetwork(t, { noFacebookReels: params.excludeFacebookReels }) : (t: Record<string, unknown>) => t)(adSetTargeting({
    location: v.location ?? params.location,
    excludedLocation: mergeExclusions(v.excludedLocation ?? params.excludedLocation, areaExclusions.get(v.location ?? params.location) ?? null),
    ageMin: (v.ageMin ?? params.ageMin)!,
    ageMax: (v.ageMax ?? params.ageMax)!,
    gender: params.gender,
    interests: params.interests,
  })));

  const plannedAdSets: Record<string, string>[] = [];
  const plannedCreatives: Record<string, string>[] = [];
  const creativeForms = new Map<string, Record<string, string>>();
  const makeAdSet = async (dest: AdDestination, v: AdSetVariant, i: number) => {
    const dp = destinationPlan(dest, params.websiteGoal);
    const suffix =
      v.label ?? (variants.length > 1 ? `Ad set ${i + 1}` : "Ad set");
    const form = {
      name: `${params.name} — ${suffix}`,
      campaign_id: campaign.id,
      status: "PAUSED",
      daily_budget: String(Math.round(params.dailyBudgetRupees * 100)),
      billing_event: "IMPRESSIONS",
      optimization_goal: dp.optimizationGoal,
      bid_strategy: "LOWEST_COST_WITHOUT_CAP",
      destination_type: dp.destinationType,
      promoted_object: promotedObject(dest, { ...params, pageId: ctx.creds.pageId }),
      targeting: targetingFor(v, dest),
    };
    const created = await ctx.graph<{ id: string }>(`${acct}/adsets`, { method: "POST", form });
    plannedAdSets.push(form);
    return created;
  };

  const destination = requested;
  const adSetIds: string[] = [];
  const adIds: string[] = [];
  const creativeIds: string[] = [];

  for (let i = 0; i < variants.length; i++) {
    let adSet: { id: string };
    if (i === 0) {
      try {
        adSet = await makeAdSet(requested, variants[i], i);
      } catch (err) {
        if (requested === "instant_form" || requested === "website") return rollBack(err);
        return rollBack(new MetaError(
          requested === "whatsapp"
            ? "WhatsApp is not available for this Meta Page. Connect WhatsApp or choose an instant lead form."
            : "Call ads are not available for this Meta Page. Add a phone number or choose an instant lead form.",
          err instanceof MetaError ? err.status : undefined,
        ));
      }
    } else {
      adSet = await makeAdSet(destination, variants[i], i);
    }
    adSetIds.push(adSet.id);
    await params.onCheckpoint?.({ phase: "adset", externalId: adSet.id, variantIndex: i });

    for (let creativeIndex = 0; creativeIndex < prepared.length; creativeIndex++) {
      const { input: c, imageHash, storyHash, videoThumbnail } = prepared[creativeIndex];
      const placement = storyHash && instagramUserId && hasPlacementCreative(destination)
        ? placementCreativeSpec({
          pageId: ctx.creds.pageId, instagramUserId, feedHash: imageHash, storyHash, headline: c.headline, message: c.message,
          description: c.description ?? undefined, link: destination === "whatsapp" ? `https://wa.me/${params.whatsappNumber!.slice(1)}` : params.link,
          destination, whatsappNumber: params.whatsappNumber, whatsappGreeting: params.whatsappGreeting, leadFormId: params.leadFormId,
          noFacebookReels: params.excludeFacebookReels,
        })
        : null;
      const videoSpec = c.videoId && videoThumbnail && (destination === "instant_form" || destination === "whatsapp")
        ? videoStorySpec({
          pageId: ctx.creds.pageId, videoId: c.videoId, thumbnailUrl: videoThumbnail, message: c.message, headline: c.headline, description: c.description,
          ...(destination === "instant_form"
            ? { destination, leadFormId: params.leadFormId! }
            : { destination, ...(params.whatsappGreeting ? { welcomeMessage: whatsappWelcomeMessage(params.whatsappGreeting) } : {}) }),
        })
        : null;
      const singleImageForm = {
        name: c.headline.slice(0, 90) || "AdBrain creative",
        object_story_spec: JSON.stringify(videoSpec ?? {
          page_id: ctx.creds.pageId,
          link_data: {
            image_hash: imageHash,
            message: c.message,
            name: c.headline,
            ...(c.description?.trim() ? { description: c.description.trim() } : {}),
            link: destination === "whatsapp" ? `https://wa.me/${params.whatsappNumber!.slice(1)}` : params.link,
            ...(destination === "whatsapp" && params.whatsappGreeting
              ? { page_welcome_message: whatsappWelcomeMessage(params.whatsappGreeting) }
              : {}),
            call_to_action: destinationCTA(destination, {
              leadFormId: params.leadFormId,
              phone: destination === "whatsapp" ? params.whatsappNumber : phone,
              ctaLabel: c.cta,
              link: params.link,
            }),
          },
        }),
        ...(destination === "website" ? { url_tags: websiteUrlTags(campaign.id) } : {}),
        ...creativeFeaturesForm(params.animateImage === true),
      };
      const postCreative = async (form: Record<string, string>) => {
        const created = await ctx.graph<{ id: string }>(`${acct}/adcreatives`, { method: "POST", form });
        creativeForms.set(created.id, form);
        return created;
      };
      // A placement creative Meta refuses must not fail the campaign: fall back to the single image.
      const creative = placement
        ? await postCreative({
          name: singleImageForm.name,
          object_story_spec: JSON.stringify(placement.object_story_spec),
          asset_feed_spec: JSON.stringify(placement.asset_feed_spec),
          ...creativeFeaturesForm(params.animateImage === true),
        }).catch((error: unknown) => {
          params.onStoryFallback?.("creative", metaErrorCode(error));
          return postCreative(singleImageForm);
        })
        : await postCreative(singleImageForm);
      await params.onCheckpoint?.({
        phase: "creative",
        externalId: creative.id,
        variantIndex: i,
        creativeIndex,
      });

      const postAd = async (creativeId: string) => {
        const created = await ctx.graph<{ id: string }>(`${acct}/ads`, {
          method: "POST",
          form: {
            name: c.headline.slice(0, 90) || "AdBrain ad",
            adset_id: adSet.id,
            status: "PAUSED",
            creative: JSON.stringify({ creative_id: creativeId }),
          },
        });
        const runsOn = creativeForms.get(creativeId);
        if (runsOn) plannedCreatives.push(runsOn);
        creativeIds.push(creativeId);
        return created;
      };
      // If Meta still refuses the ad on a placement creative, make it with the single image instead.
      const ad = placement
        ? await postAd(creative.id).catch(async (error: unknown) => {
          if (!isMetaRefusal(error)) throw error;
          params.onStoryFallback?.("ad", metaErrorCode(error));
          const single = await postCreative(singleImageForm);
          await params.onCheckpoint?.({ phase: "creative", externalId: single.id, variantIndex: i, creativeIndex });
          return postAd(single.id);
        })
        : await postAd(creative.id);
      adIds.push(ad.id);
      await params.onCheckpoint?.({
        phase: "ad",
        externalId: ad.id,
        variantIndex: i,
        creativeIndex,
      });
    }
  }

  // An observer only: a failing plan check never fails the launch.
  try { params.onPlanned?.({ adSets: plannedAdSets, creatives: plannedCreatives }); } catch { /* ignored */ }
  return {
    campaignId: campaign.id,
    adSetId: adSetIds[0],
    adSetIds,
    adIds,
    destination,
    creativeIds,
  };
}

/**
 * Meta answered and refused the request (a 4xx with a Meta subcode, e.g. 100/1772103). Timeouts,
 * transport errors and 5xx are not refusals: the object may exist, so retrying could duplicate it.
 */
function isMetaRefusal(error: unknown): boolean {
  return error instanceof MetaError && error.status !== undefined && error.status >= 400 && error.status < 500 && error.subcode !== undefined;
}
