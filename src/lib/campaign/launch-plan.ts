import { META_GST_RATE_BPS } from "@/lib/meta/gst";

export type LaunchPlanDestination = "whatsapp" | "website" | "form" | "other";

/** #3303: the four facts above the Launch confirm, read from the plan already on the page; nothing here is sent anywhere. */
export type LaunchPlan = {
  perDay: number;
  /** Rupees over the whole run including GST; null when the run has no end date. */
  totalWithGst: number | null;
  days: number | null;
  destination: LaunchPlanDestination;
  /** Place names the ad is shown in; empty when the plan doesn't name any. */
  places: string[];
  age: { min: number; max: number } | null;
};

type Place = { name?: unknown };
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const names = (value: unknown): string[] => (Array.isArray(value) ? (value as Place[]).flatMap((place) => (isRecord(place) && typeof place.name === "string" ? [place.name] : [])) : []);
const COUNTRIES: Record<string, string> = { IN: "India" };

function destinationOf(type: string | null): LaunchPlanDestination {
  return type === "WHATSAPP" ? "whatsapp" : type === "WEBSITE" ? "website" : type === "ON_AD" ? "form" : "other";
}

/** `age_range` carries the owner's range when Meta's hard limits differ; otherwise the plain min and max. */
function ageOf(targeting: Record<string, unknown>): LaunchPlan["age"] {
  const range = targeting.age_range;
  const [min, max] = Array.isArray(range) ? range : [targeting.age_min, targeting.age_max];
  return typeof min === "number" && typeof max === "number" ? { min, max } : null;
}

/** `days` is the chosen run length for a capped run, null when the campaign keeps its own Meta schedule. */
export function launchPlan({ dailyBudget, days, destinationType, targeting }: { dailyBudget: number; days: number | null; destinationType: string | null; targeting: unknown }): LaunchPlan {
  const plan = isRecord(targeting) ? targeting : {};
  const geo = isRecord(plan.geo_locations) ? plan.geo_locations : {};
  const countries = Array.isArray(geo.countries) ? (geo.countries as unknown[]).flatMap((code) => (typeof code === "string" ? [COUNTRIES[code] ?? code] : [])) : [];
  return {
    perDay: dailyBudget,
    totalWithGst: days === null ? null : Math.round(dailyBudget * days * (10000 + META_GST_RATE_BPS)) / 10000,
    days,
    destination: destinationOf(destinationType),
    places: [...names(geo.cities), ...names(geo.regions), ...countries],
    age: ageOf(plan),
  };
}
