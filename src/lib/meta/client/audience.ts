import { FACEBOOK_POSITIONS_WITHOUT_REELS, WHATSAPP_PUBLISHER_PLATFORMS } from "@/lib/meta/placements";
import { EXCLUDABLE_CITIES, INDIA_REGION_KEYS } from "../service-area";
import { storedLocales } from "@/lib/meta-shared/locales";
import { buildGeoLocations } from "../geo";
import type { GeoTargeting } from "../client";

/** #773: what an owner may change on a launched ad set's audience (the same inputs as launch). */
export type AudienceChanges = {
  location?: GeoTargeting;
  excludedLocation?: GeoTargeting;
  age?: { min: number; max: number };
  gender?: "all" | "men" | "women";
  /** Meta ad locale keys; an empty list removes the language limit. */
  languages?: number[];
};
export type AudienceEdit = { mode: "patch" | "rebuild"; validated: boolean; adSetId: string; adIds: string[]; retiredAdSetId: string | null };
/** Interests (or other detailed targeting) make Meta refuse an in-place targeting update (100/1359202). */
function hasInterests(targeting: Record<string, unknown>): boolean {
  const flexible = targeting.flexible_spec;
  return (Array.isArray(targeting.interests) && targeting.interests.length > 0)
    || (Array.isArray(flexible) && flexible.some(spec => spec && typeof spec === "object" && Object.keys(spec).length > 0));
}

/**
 * #912: Meta refuses an in-place targeting update (100/1359202) on an ad set with interests, and on every
 * WhatsApp (click-to-WhatsApp, Advantage+ audience) ad set even without them; those are rebuilt.
 */
export function needsRebuild(adSet: { targeting?: unknown; destination_type?: string | null }): boolean {
  const targeting = adSet.targeting && typeof adSet.targeting === "object" ? adSet.targeting as Record<string, unknown> : {};
  return hasInterests(targeting) || adSet.destination_type === "WHATSAPP";
}

const AUTO_EXCLUDED_REGIONS = new Set<string>(INDIA_REGION_KEYS);
const AUTO_EXCLUDED_CITIES = new Set(EXCLUDABLE_CITIES.map(city => city.key));

/**
 * #773: exclusions only grow. The ad set's existing exclusions are kept and the new ones added by key
 * (per type). The one exception: when the area itself changes, an exclusion AdBrain's own service-area
 * rule added earlier (a state or city of #741's list) that the new area no longer excludes is dropped,
 * because it may cover the new area. The owner's own exclusions are never removed.
 */
function grownExclusions(existing: unknown, added: GeoTargeting, areaChanged: boolean): Record<string, unknown> | undefined {
  const old = existing && typeof existing === "object" && !Array.isArray(existing) ? existing as Record<string, unknown> : {};
  const fresh = buildGeoLocations(added, []);
  const out: Record<string, unknown> = { ...old };
  for (const type of ["regions", "cities"] as const) {
    const auto = type === "regions" ? AUTO_EXCLUDED_REGIONS : AUTO_EXCLUDED_CITIES;
    const additions = Array.isArray(fresh[type]) ? fresh[type] as Array<{ key: string }> : [];
    const additionKeys = new Set(additions.map(item => item.key));
    const kept = (Array.isArray(old[type]) ? old[type] as Array<{ key: string }> : [])
      .filter(item => !areaChanged || !auto.has(String(item.key)) || additionKeys.has(item.key));
    const merged = [...kept, ...additions.filter(item => !kept.some(have => have.key === item.key))];
    if (merged.length) out[type] = merged; else delete out[type];
  }
  const countries = [...new Set([
    ...Array.isArray(old.countries) ? old.countries as string[] : [],
    ...Array.isArray(fresh.countries) ? fresh.countries as string[] : [],
  ])];
  if (countries.length) out.countries = countries; else delete out.countries;
  return Object.keys(out).length ? out : undefined;
}

/**
 * #773: the source targeting with the owner's changes, built by launch's rules: area and exclusions hard;
 * with Advantage+ audience on, a hard age_min up to 25, age_max 65 and the owner's range as `age_range`.
 */
export function editedTargeting(source: Record<string, unknown>, changes: AudienceChanges): Record<string, unknown> {
  const next: Record<string, unknown> = { ...source };
  if (changes.location) next.geo_locations = { ...buildGeoLocations(changes.location, []), location_types: ["home", "recent"] };
  if (changes.excludedLocation) {
    const grown = grownExclusions(source.excluded_geo_locations, changes.excludedLocation, Boolean(changes.location));
    if (grown) next.excluded_geo_locations = grown; else delete next.excluded_geo_locations;
  }
  if (changes.age) {
    const advantage = (source.targeting_automation as { advantage_audience?: number } | undefined)?.advantage_audience === 1;
    const { min, max } = changes.age;
    if (advantage) {
      const hardMin = Math.min(min, ADVANTAGE_AUDIENCE_MAX_HARD_AGE_MIN);
      Object.assign(next, { age_min: hardMin, age_max: 65 });
      if (min !== hardMin || max !== 65) next.age_range = [min, max]; else delete next.age_range;
    } else {
      Object.assign(next, { age_min: min, age_max: max });
      delete next.age_range;
    }
  }
  if (changes.gender) {
    if (changes.gender === "all") delete next.genders; else next.genders = [changes.gender === "men" ? 1 : 2];
  }
  if (changes.languages) {
    if (changes.languages.length) next.locales = [...changes.languages]; else delete next.locales;
  }
  return next;
}

/** A place (city, region or country) that is both in `geo_locations` and in `excluded_geo_locations`. */
export function excludesIncludedPlace(targeting: Record<string, unknown>): boolean {
  const geo = (value: unknown) => (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const keys = (spec: Record<string, unknown>, type: string) => new Set((Array.isArray(spec[type]) ? spec[type] as unknown[] : [])
    .map(item => typeof item === "string" ? item : String((item as { key?: unknown }).key)));
  const included = geo(targeting.geo_locations);
  const excluded = geo(targeting.excluded_geo_locations);
  return ["cities", "regions", "countries"].some(type => {
    const out = keys(excluded, type);
    return [...keys(included, type)].some(key => out.has(key));
  });
}

const numbers = (value: unknown): number[] => Array.isArray(value) ? value.map(Number).filter(Number.isInteger) : [];

/** Meta echoed the changed audience back (it may add defaults, so only what changed is compared). */
export function sameAudience(targeting: Record<string, unknown> | undefined, sent: Record<string, unknown>, changes: AudienceChanges): boolean {
  if (!targeting) return false;
  const norm = (value: unknown): string => JSON.stringify(value ?? null);
  return (!changes.location || targeting.geo_locations !== undefined)
    && (!changes.excludedLocation || sent.excluded_geo_locations === undefined || targeting.excluded_geo_locations !== undefined)
    && (!changes.age || ["age_min", "age_max", "age_range"].every(key => norm(targeting[key]) === norm(sent[key])))
    && (!changes.gender || norm(targeting.genders) === norm(sent.genders))
    && (!changes.languages || norm(storedLocales(numbers(targeting.locales))) === norm(storedLocales(numbers(sent.locales))));
}

/** #906/#680: a WhatsApp or lead-form ad set's targeting names its platforms without Audience Network. */
export function withoutAudienceNetwork(targeting: Record<string, unknown>, options: { noFacebookReels?: boolean } = {}): Record<string, unknown> {
  const platforms = Array.isArray(targeting.publisher_platforms) ? (targeting.publisher_platforms as unknown[]).filter(item => item !== "audience_network") : [];
  const { audience_network_positions: _dropped, ...rest } = targeting;
  void _dropped;
  return {
    ...rest,
    publisher_platforms: platforms.length ? platforms : [...WHATSAPP_PUBLISHER_PLATFORMS],
    // #2273: Facebook Reels left out; every other position stays automatic.
    ...(options.noFacebookReels ? { facebook_positions: [...FACEBOOK_POSITIONS_WITHOUT_REELS] } : {}),
  };
}

/** Meta rejects a hard minimum age above this with Advantage+ audience on (subcode 1870188). */
export const ADVANTAGE_AUDIENCE_MAX_HARD_AGE_MIN = 25;
