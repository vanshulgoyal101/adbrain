import { marketFor } from "@/domain/market";
import { normalizeWebsite } from "@/lib/brand/validation";

/** #2646: where the Brand sends customers by default. The composer can still change it per campaign. */
export type BrandDestination = "whatsapp" | "website";

/** A missing value (rows saved before #2656) or anything unexpected means WhatsApp, the original default. */
export function brandDestination(brand: { default_destination?: string | null }): BrandDestination {
  return brand.default_destination === "website" ? "website" : "whatsapp";
}

/**
 * #3511: the composer's first destination. India keeps the Brand's choice (WhatsApp unless a website);
 * Canada and the US start on an Instant Form, since the column's 'whatsapp' is only its default and WhatsApp reaches fewer of their customers.
 */
export function composerDestination(brand: { default_destination?: string | null; country?: string | null }): "whatsapp" | "website" | "instant_form" {
  const own = brandDestination(brand);
  return own === "whatsapp" ? marketFor(brand.country).leadDefaults.destination : own;
}

/**
 * #1136: a Brand Prepare can use: a name, a category, a service area, an offer and a way to reach the business:
 * a phone/WhatsApp number, or for a website business (#2646) a working link.
 * The scoreboard times sign-up → this point from the `brandUsable` flag on `business.create`/`business.update`.
 */
export function brandUsable(brand: {
  name?: string | null; vertical?: string | null; phone?: string | null;
  locations?: readonly string[] | null; offers?: readonly string[] | null;
  website?: string | null; default_destination?: string | null;
}): boolean {
  const filled = (value?: string | null) => Boolean(value?.trim());
  const reachable = brandDestination(brand) === "website" ? normalizeWebsite(brand.website) !== null : filled(brand.phone);
  return filled(brand.name) && filled(brand.vertical) && reachable
    && Boolean(brand.locations?.some(filled)) && Boolean(brand.offers?.some(filled));
}
