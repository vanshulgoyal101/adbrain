import { expandPlaceAliases } from "../geo-aliases";
import { clampRadiusKm, geoLabel, pickBestGeoMatch } from "../geo";
import { serviceAreaExclusions, TargetingExclusionsMissingError, type IncludedPlace } from "../service-area";
import type { GeoSearchResult, GeoTargeting, MatchedGeo, ResolvedGeo } from "../client";

/** What the place-name reads need from a MetaClient; the client builds one per call. */
export interface GeoContext {
  graph<T>(path: string, opts?: { signal?: AbortSignal }): Promise<T>;
  searchGeoLocations(query: string): Promise<GeoSearchResult[]>;
}

/** Search Meta's location database for a place name. */
export async function searchGeoLocations(ctx: GeoContext, 
  query: string,
  opts: { types?: string[]; limit?: number; signal?: AbortSignal } = {},
): Promise<GeoSearchResult[]> {
  const types = opts.types ?? ["city", "region", "country"];
  const params = new URLSearchParams({
    type: "adgeolocation",
    q: query,
    location_types: JSON.stringify(types),
    limit: String(opts.limit ?? 10),
  });
  const data = await ctx.graph<{ data: GeoSearchResult[] }>(
    `search?${params.toString()}`,
    { signal: opts.signal },
  );
  return data.data ?? [];
}

/**
 * #741: the out-of-area exclusions for an ad set's included places. Reads each place's region and
 * country from Meta by key; null for a country-wide or non-Indian area. Refuses (rather than
 * launching without exclusions) when Meta can't describe an Indian place.
 */
export async function serviceAreaExclusionsFor(ctx: GeoContext, location: GeoTargeting | undefined): Promise<GeoTargeting | null> {
  if (!location || location.countries?.length) return null;
  const cities = location.cities ?? [];
  const regions = location.regions ?? [];
  if (!cities.length && !regions.length) return null;
  const params = new URLSearchParams({ type: "adgeolocationmeta", locale: "en_US" });
  if (cities.length) params.set("cities", JSON.stringify(cities.map((city) => city.key)));
  if (regions.length) params.set("regions", JSON.stringify(regions.map((region) => region.key)));
  type Meta = { key: string; region_id?: number | string; country_code?: string };
  const data = await ctx.graph<{ data?: { cities?: Record<string, Meta>; regions?: Record<string, Meta> } }>(`search?${params}`)
    .catch(() => { throw new TargetingExclusionsMissingError("Meta couldn't confirm the service area's states, so the out-of-area exclusions can't be set. Try again."); });
  const radiusKm = (city: NonNullable<GeoTargeting["cities"]>[number]) =>
    city.radius === undefined ? 0 : city.distance_unit === "mile" ? city.radius * 1.609 : city.radius;
  const places: IncludedPlace[] = [
    ...cities.map((city): IncludedPlace => {
      const meta = data.data?.cities?.[city.key];
      return { key: city.key, type: "city", regionKey: meta?.region_id === undefined ? null : String(meta.region_id), countryCode: meta?.country_code ?? null, radiusKm: radiusKm(city) };
    }),
    ...regions.map((region): IncludedPlace => {
      const meta = data.data?.regions?.[region.key];
      return { key: region.key, type: "region", regionKey: region.key, countryCode: meta?.country_code ?? null };
    }),
  ];
  const exclusions = serviceAreaExclusions(places);
  if (!exclusions && places.some((place) => place.countryCode === "IN")) throw new TargetingExclusionsMissingError();
  return exclusions;
}

/**
 * Resolve human place names (e.g. "Jaipur", "Rajasthan") into a Meta geo
 * targeting spec. Cities get a search radius; regions/countries are exact.
 * Names that don't resolve are reported in `unresolved` and skipped.
 */
export async function resolveGeoTargeting(ctx: GeoContext, 
  names: string[],
  opts: { radiusKm?: number; preferCountry?: string; cityScope?: "city_only" | "radius" } = {},
): Promise<ResolvedGeo> {
  const radius = clampRadiusKm(opts.radiusKm ?? 25);
  const preferCountry = opts.preferCountry ?? "";
  const cities: NonNullable<GeoTargeting["cities"]> = [];
  const regions: NonNullable<GeoTargeting["regions"]> = [];
  const countries: string[] = [];
  const matched: MatchedGeo[] = [];
  const unresolved: string[] = [];
  const seen = new Set<string>();
  // #271: independent searches run together; results are applied in the given order.
  const searches = await Promise.all(expandPlaceAliases(names).map(async raw => {
    const name = (raw ?? "").trim();
    if (!name) return null;
    return { name, results: await ctx.searchGeoLocations(name).catch(() => null) };
  }));

  for (const search of searches) {
    if (!search) continue;
    const { name, results } = search;
    if (!results) {
      unresolved.push(name);
      continue;
    }
    const best = pickBestGeoMatch(results, name, preferCountry);
    if (!best) {
      unresolved.push(name);
      continue;
    }
    const dedupe = `${best.type}:${best.key}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);

    if (best.type === "city") {
      cities.push({ key: best.key, ...(opts.cityScope === "city_only" ? {} : { radius, distance_unit: "kilometer" }) });
    } else if (best.type === "region") {
      regions.push({ key: best.key });
    } else if (best.type === "country" && best.country_code) {
      countries.push(best.country_code);
    } else {
      unresolved.push(name);
      continue;
    }
    matched.push({
      name,
      type: best.type,
      key: best.key,
      label: geoLabel(best),
    });
  }

  const targeting: GeoTargeting = {};
  if (cities.length) targeting.cities = cities;
  if (regions.length) targeting.regions = regions;
  if (countries.length) targeting.countries = countries;
  return { targeting, matched, unresolved };
}
