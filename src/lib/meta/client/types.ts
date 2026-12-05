import type { AdDestination } from "../destinations";
export interface MetaCredentials {
  adAccountId: string;
  pageId: string;
  accessToken: string;
}

export interface LeadForm {
  id: string;
  name: string;
  status: string;
}

/** A raw instant-form lead as returned by the Graph API. */
export interface MetaLead {
  id: string;
  created_time: string;
  field_data: { name: string; values: string[] }[];
  /** The ad's campaign; absent for leads Meta didn't get from an ad (e.g. organic or test leads). */
  campaign_id?: string;
}

export interface CreativeInput {
  imageUrl: string;
  headline: string;
  message: string;
  description?: string | null;
  cta?: string | null;
  /** #781: an owner's video, already uploaded to this ad account (#749). `imageUrl` is only its poster and is not sent. */
  videoId?: string | null;
  /**
   * The same ad at 9:16 for Stories and Reels (#333); without it every placement gets the 4:5 image.
   * May still be rendering: it is awaited only when its upload is due, so the render overlaps Meta's calls.
   */
  storyImage?: Uint8Array | null | Promise<Uint8Array | null>;
}

/** A resolved Meta geo-targeting spec (subset of the targeting `geo_locations`). */
export interface GeoTargeting {
  countries?: string[];
  regions?: { key: string }[];
  cities?: { key: string; radius?: number; distance_unit?: string }[];
}

export interface AudienceInterest {
  id: string;
  name: string;
}

/** One result from Meta's adgeolocation search. */
export interface GeoSearchResult {
  key: string;
  name: string;
  type: string; // "city" | "region" | "country" | "zip" | ...
  country_code?: string;
  country_name?: string;
  region?: string;
}

/**
 * A place the user picked from search (already carries a Meta key), optionally
 * with a per-city radius. Used to build targeting without re-searching.
 */
export interface GeoItem {
  key: string;
  name: string;
  type: string;
  radiusKm?: number;
}

/** A city/region name resolved to a Meta geo key. */
export interface MatchedGeo {
  name: string;
  type: string;
  key: string;
  label: string;
}

/** #1045: one ad's status as Meta reads it back; `changed` is false when it already had that status (no write). */
export type AdStatus = { id: string; status: string | null; effectiveStatus: string | null; changed: boolean };

export interface ResolvedGeo {
  targeting: GeoTargeting;
  matched: MatchedGeo[];
  unresolved: string[];
}

export interface CreateCampaignResult {
  campaignId: string;
  adSetId: string;
  adSetIds: string[];
  adIds: string[];
  destination: AdDestination;
  /** #672: the creative each ad runs on, in ad order (the single-image one after a placement fallback). */
  creativeIds?: string[];
}

export type CampaignMutationCheckpoint = {
  phase: "campaign" | "adset" | "creative" | "ad";
  externalId: string;
  variantIndex?: number;
  creativeIndex?: number;
};

export interface MetaCampaignSummary {
  id: string;
  name: string;
  status: string;
  objective: string;
  daily_budget?: string;
  effective_status?: string;
  created_time?: string;
}


export type PausedCampaignTree = {
  confirmed: boolean;
  objects: Array<{ id: string; level: "campaign" | "adset" | "ad"; status: string; effectiveStatus: string | null }>;
};

export type CappedAdSet = { adSetId: string; adIds: string[]; lifetimeBudgetPaise: number; endTime: string };
export type AccountFunding = { spendCapPaise: number; amountSpentPaise: number; roomPaise: number; prepay: boolean };
export type CappedActivation = {
  campaign: { id: string; status: "ACTIVE"; effectiveStatus: string | null };
  adSet: { id: string; status: "ACTIVE"; effectiveStatus: string | null; lifetimeBudgetPaise: number; budgetRemainingPaise: number; endTime: string };
  ads: Array<{ id: string; status: "ACTIVE"; effectiveStatus: string | null }>;
};

