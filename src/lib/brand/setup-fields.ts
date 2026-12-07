import { brandDestination, type BrandDestination } from "@/lib/brand/usable";
import { PHONE_MESSAGES, phoneProblem } from "@/lib/brand/phone";
import { OFFER_AS_REQUEST_MESSAGE, offerReadsAsRequest } from "@/lib/brand/offer-text";
import { DEFAULT_MARKET_COUNTRY, isMarketCountry, type MarketCountry } from "@/domain/market";
import { normalizeWebsite } from "@/lib/brand/validation";

/**
 * #1269 (#1251 WS1 step 1): the five things a first-timer gives, exactly what `brandUsable` (#1136) needs.
 * Pure, so the step and its save action check the same rules. Words: the CPO's #1251 strings.
 */
export type SetupBusinessFields = {
  name: string;
  /** "What you sell": stored as the business's category (`vertical`). */
  vertical: string;
  /** One place per line; commas are content ("Malviya Nagar, Jaipur"), as on the full Brand form. */
  locations: string;
  offer: string;
  phone: string;
  usp?: string;
  /** #2646: absent from an older open tab, so the save leaves the saved choice alone. */
  destination?: BrandDestination;
  /** #2646: the link a website business sends people to; required only for that destination. */
  website?: string;
  /** #3513: the business's market; the save sets its timezone from `marketFor`. Absent from an older open tab, so the save leaves it alone. */
  country?: MarketCountry;
};

/** #3513: the country a new business starts with: the visitor's (Vercel's country header) when it is a market we serve, else India. */
export function defaultSetupCountry(header: string | null | undefined): MarketCountry {
  const country = header?.trim().toUpperCase();
  return isMarketCountry(country) ? country : DEFAULT_MARKET_COUNTRY;
}

export type SetupField = keyof SetupBusinessFields;
/** The five boxes step 1 always shows, in order. */
export type SetupTextField = "name" | "vertical" | "locations" | "offer" | "phone";

/** #1966: the fill-in-the-blanks lines for "Why do customers pick you?" (`setup.business.proof.chips`), by segment. */
export const PROOF_CHIPS = {
  solar: ["solarTeam", "solarHomes"],
  ielts: ["ieltsSize", "ieltsMock", "ieltsEvening"],
  interiors: ["interiorsDesign", "interiorsWorkshop", "interiorsKitchens"],
} as const;
export const SETUP_FIELDS: SetupTextField[] = ["name", "vertical", "locations", "offer", "phone"];

export const SETUP_FIELD_LIMITS: Record<SetupTextField | "website", number> = { name: 120, vertical: 120, locations: 600, offer: 200, phone: 20, website: 500 };

export function setupLocations(value: string): string[] {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

export function setupFieldErrors(fields: SetupBusinessFields): Partial<Record<SetupField, string>> {
  const errors: Partial<Record<SetupField, string>> = {};
  if (!fields.name.trim()) errors.name = "Add your business name.";
  if (!fields.vertical.trim()) errors.vertical = "Say what you sell, in a few words.";
  if (!setupLocations(fields.locations).length) errors.locations = "Add at least one city or area.";
  if (!fields.offer.trim()) errors.offer = "Add one offer, like a free visit or a first-time price.";
  else if (offerReadsAsRequest(fields.offer)) errors.offer = OFFER_AS_REQUEST_MESSAGE;
  const website = fields.destination === "website";
  // #2646: a website business may leave the phone blank, but a typed one must still be a real number (#3379: any country).
  const problem = phoneProblem(fields.phone);
  if (problem && (!website || fields.phone.trim())) errors.phone = PHONE_MESSAGES[problem];
  if (website && !normalizeWebsite(fields.website)) errors.website = "Add the website or page people should go to.";
  if (/[{}]/.test(fields.usp ?? "")) errors.usp = "Fill in each blank, using only what is true for your business.";
  return errors;
}

export function setupFieldsFrom(business: {
  name?: string | null; vertical?: string | null; locations?: readonly string[] | null;
  offers?: readonly string[] | null; phone?: string | null;
  usps?: readonly string[] | null; website?: string | null; default_destination?: string | null;
  country?: string | null;
} | null): SetupBusinessFields {
  return {
    name: business?.name ?? "",
    // The column's default, not something the owner said.
    vertical: business?.vertical && business.vertical !== "local business" ? business.vertical : "",
    locations: (business?.locations ?? []).join("\n"),
    offer: business?.offers?.[0] ?? "",
    phone: business?.phone ?? "",
    usp: business?.usps?.[0] ?? "",
    destination: brandDestination(business ?? {}),
    website: business?.website ?? "",
    ...(isMarketCountry(business?.country) ? { country: business.country } : {}),
  };
}
