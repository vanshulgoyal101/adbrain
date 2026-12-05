import type { Business } from "@/lib/types";

export const LANGUAGE_SUGGESTIONS = [
  "English",
  "Hindi",
  "Hinglish",
  "Marathi",
  "Gujarati",
  "Tamil",
  "Telugu",
  "Kannada",
  "Bengali",
  "Punjabi",
  "Malayalam",
];

export interface FieldsState {
  name: string;
  vertical: string;
  website: string;
  description: string;
  brand_voice: string;
  primary_color: string;
  secondary_color: string;
  font: string;
  target_audience: string;
  languages: string;
  locations: string;
  usps: string;
  offers: string;
  logo_url: string;
  phone: string;
  email: string;
  address: string;
}

export function fromBusiness(b: Business | null): FieldsState {
  return {
    name: b?.name ?? "",
    vertical: b?.vertical ?? "",
    website: b?.website ?? "",
    description: b?.description ?? "",
    brand_voice: b?.brand_voice ?? "",
    primary_color: b?.primary_color ?? "",
    secondary_color: b?.secondary_color ?? "",
    font: b?.font ?? "",
    target_audience: b?.target_audience ?? "",
    languages: (b?.languages ?? []).join("\n"),
    locations: (b?.locations ?? []).join("\n"),
    usps: (b?.usps ?? []).join("\n"),
    offers: (b?.offers ?? []).join("\n"),
    logo_url: b?.logo_url ?? "",
    phone: b?.phone ?? "",
    email: b?.email ?? "",
    address: b?.address ?? "",
  };
}

const AUTOFILL_LABELS: Partial<Record<keyof FieldsState, string>> = {
  name: "name",
  description: "description",
  vertical: "category",
  brand_voice: "voice",
  target_audience: "audience",
  usps: "selling points",
  offers: "offers",
  languages: "languages",
  locations: "service areas (check them)",
  phone: "phone number",
};
// Facts Create may only state when the Brand has them; a website rarely gives all of them.
const KEY_FACTS: [keyof FieldsState, string][] = [
  ["offers", "offers or prices"],
  ["locations", "service areas"],
  ["phone", "phone number"],
  ["target_audience", "audience"],
];

/** Plain words for what autofill filled and which key facts the owner still has to add. */
export function autofillSummary(extracted: Partial<FieldsState>, before: FieldsState, pasted = false): string {
  const filled = (Object.keys(AUTOFILL_LABELS) as (keyof FieldsState)[])
    .filter((key) => extracted[key]?.trim())
    .map((key) => AUTOFILL_LABELS[key]!);
  const missing = KEY_FACTS.filter(([key]) => !(extracted[key] ?? before[key]).trim()).map(([, label]) => label);
  const from = pasted ? "your text" : "your website";
  const found = filled.length ? `Filled from ${from}: ${filled.join(", ")}.` : `${pasted ? "Your text" : "Your website"} didn't give us any Brand details.`;
  return missing.length
    ? `${found} Still missing: ${missing.join(", ")}. Add them below; ads only state facts your Brand has.`
    : `${found} Check the fields below, then save.`;
}

export function firstLine(value: string): string {
  return value
    .split("\n")
    .map((part) => part.trim())
    .find(Boolean) ?? "";
}
