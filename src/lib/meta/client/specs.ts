import { FACEBOOK_FEED_POSITIONS } from "@/lib/meta/placements";
import { buildGeoLocations, hasGeo } from "../geo";
import { ADVANTAGE_AUDIENCE_MAX_HARD_AGE_MIN } from "./audience";
import { destinationCTA, type AdDestination } from "../destinations";
import { whatsappWelcomeMessage, type WhatsAppOpening } from "./whatsapp-opening";
import type { AudienceInterest, GeoTargeting } from "../client";

/** #334: every ad set runs with Advantage+ audience (area and age_min hard). The learning ledger records it (#588). */
const ADVANTAGE_AUDIENCE = true;

/**
 * Ad set targeting with Advantage+ audience on (#334). Area and exclusions stay hard
 * limits; Meta may go beyond the owner's age range, gender and interests, which it
 * treats as suggestions. Meta only accepts a hard age_min up to 25 and no hard
 * age_max below 65 (subcode 1870189), so the owner's range is sent as `age_range`.
 */
export function adSetTargeting(params: {
  location: GeoTargeting | undefined;
  excludedLocation?: GeoTargeting;
  ageMin: number;
  ageMax: number;
  gender?: "all" | "men" | "women";
  interests?: AudienceInterest[];
}): Record<string, unknown> {
  const hardMin = Math.min(params.ageMin, ADVANTAGE_AUDIENCE_MAX_HARD_AGE_MIN);
  return {
    geo_locations: { ...buildGeoLocations(params.location, []), location_types: ["home", "recent"] },
    ...(hasGeo(params.excludedLocation) ? { excluded_geo_locations: buildGeoLocations(params.excludedLocation, []) } : {}),
    age_min: hardMin,
    age_max: 65,
    ...(params.ageMin !== hardMin || params.ageMax !== 65 ? { age_range: [params.ageMin, params.ageMax] } : {}),
    ...(params.gender === "men" ? { genders: [1] } : params.gender === "women" ? { genders: [2] } : {}),
    ...(params.interests?.length ? { flexible_spec: [{ interests: params.interests }] } : {}),
    targeting_automation: { advantage_audience: ADVANTAGE_AUDIENCE ? 1 : 0 },
  };
}

const STORY_PLACEMENTS = {
  publisher_platforms: ["facebook", "instagram", "messenger"],
  facebook_positions: ["story", "facebook_reels"],
  instagram_positions: ["story", "reels", "profile_reels"],
  messenger_positions: ["story"],
};
// Placement creatives go to WhatsApp and lead-form ads, whose ad sets leave Audience Network out (#906, #680).
const FEED_PLACEMENTS = {
  publisher_platforms: ["facebook", "instagram", "messenger"],
  facebook_positions: FACEBOOK_FEED_POSITIONS,
  instagram_positions: ["stream", "explore", "explore_home", "profile_feed", "ig_search"],
  messenger_positions: ["messenger_home", "sponsored_messages"],
};

/**
 * A creative with a 4:5 feed image and a 9:16 image that Meta uses for Stories and Reels (#333).
 * Placement asset customisation needs asset_feed_spec; object_story_spec then carries only the Page.
 */
export function placementCreativeSpec(p: {
  pageId: string;
  instagramUserId: string;
  feedHash: string;
  storyHash: string;
  headline: string;
  message: string;
  description?: string;
  link: string;
  destination: AdDestination;
  whatsappNumber?: string;
  whatsappGreeting?: WhatsAppOpening;
  leadFormId?: string;
  /** #2273: the ad set leaves Facebook Reels out, so no rule may name it. */
  noFacebookReels?: boolean;
}) {
  const cta = destinationCTA(p.destination, { leadFormId: p.leadFormId, phone: p.whatsappNumber });
  const story = p.noFacebookReels ? { ...STORY_PLACEMENTS, facebook_positions: ["story"] } : STORY_PLACEMENTS;
  return {
    object_story_spec: { page_id: p.pageId, instagram_user_id: p.instagramUserId },
    asset_feed_spec: {
      images: [
        { hash: p.feedHash, adlabels: [{ name: "adbrain_feed" }] },
        { hash: p.storyHash, adlabels: [{ name: "adbrain_story" }] },
      ],
      bodies: [{ text: p.message }],
      titles: [{ text: p.headline }],
      ...(p.description?.trim() ? { descriptions: [{ text: p.description.trim() }] } : {}),
      link_urls: [{ website_url: p.link }],
      call_to_action_types: [cta.type],
      // #680: a lead ad names its form here; with only the type Meta refuses (3390001).
      ...(p.destination === "instant_form" && p.leadFormId ? { call_to_actions: [{ type: cta.type, value: { lead_gen_form_id: p.leadFormId } }] } : {}),
      ...(p.destination === "whatsapp" && p.whatsappGreeting ? { additional_data: { page_welcome_message: whatsappWelcomeMessage(p.whatsappGreeting) } } : {}),
      ad_formats: ["SINGLE_IMAGE"],
      optimization_type: "PLACEMENT",
      // Every placement must match exactly one rule, by explicit position, or Meta can't show it there.
      asset_customization_rules: [
        { customization_spec: story, image_label: { name: "adbrain_story" }, priority: 1 },
        { customization_spec: FEED_PLACEMENTS, image_label: { name: "adbrain_feed" }, priority: 2 },
      ],
    },
  };
}
