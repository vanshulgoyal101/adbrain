/**
 * Shared validators for brand-form inputs. Pure so the client can show inline
 * errors and the server action can reject the same values — the browser's
 * native validation is a convenience, not a guarantee.
 */

import { OFFER_AS_REQUEST_MESSAGE, offerReadsAsRequest } from "@/lib/brand/offer-text";
import { phoneProblem } from "@/lib/brand/phone";

/** Deliberately permissive: one @, no spaces, a dot-separated domain. */
const EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export function isValidEmail(raw: string): boolean {
  const value = raw.trim();
  return value.length > 0 && value.length <= 254 && EMAIL_RE.test(value);
}

/** Accept only absolute http(s) URLs — anything else can't be fetched or shown. */
export function isValidHttpUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value) return false;
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

/** #3379: the shared owner-phone rule (src/lib/brand/phone.ts). */
export const isValidPhone = (raw: string): boolean => phoneProblem(raw) === null;

/**
 * The website as a full link: owners type it bare ("solaride.in", "www.solaride.in/solar"), Meta
 * and the preflight need "https://…" (#470). Null for empty input, garbage and non-web schemes.
 */
export function normalizeWebsite(raw: string | null | undefined): string | null {
  const value = (raw ?? "").trim();
  if (!value || /\s/.test(value)) return null;
  if (/^https?:\/\//i.test(value)) return isOpenableSite(value) ? value : null;
  // "javascript:", "mailto:" or "ftp://" are not websites; "vanshul.com:8080" is a port.
  if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(value)) return null;
  const url = `https://${value}`;
  return isOpenableSite(url) ? url : null;
}

/** A public web link with no embedded credentials (#3465: they would be saved and sent to Meta). */
function isOpenableSite(url: string): boolean {
  if (!isValidHttpUrl(url)) return false;
  const parsed = new URL(url);
  return !parsed.username && !parsed.password && isPublicSiteHost(parsed.hostname);
}

/**
 * A name a customer can open: dotted, a real (any-script) TLD, not localhost, an internal name or
 * an IP. The client can't import the server-side ssrf module, so this mirrors its named-host rules.
 */
function isPublicSiteHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.+$/, "");
  if (host.includes(":") || /^[\d.]+$/.test(host)) return false;
  if (host.split(".").some((label) => label.startsWith("-") || label.endsWith("-"))) return false;
  if (host === "localhost" || /\.(local|localhost|internal)$/.test(host)) return false;
  return /\.[^\s.\d][^\s.]*$/u.test(host);
}

/** A domain as well as a full URL is a valid website; it is stored normalised. */
export function isValidWebsite(raw: string): boolean {
  return normalizeWebsite(raw) !== null;
}

export interface FieldIssue {
  field: string;
  message: string;
}

/**
 * Validate the optional contact/link fields. Empty is always allowed — these
 * only fire when the user actually typed something.
 */
export function validateBrandFields(values: {
  email?: string | null;
  website?: string | null;
  logo_url?: string | null;
  phone?: string | null;
  offers?: string | readonly string[] | null;
}): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const offers = typeof values.offers === "string" ? values.offers.split("\n") : values.offers ?? [];
  if (offers.some(offerReadsAsRequest)) issues.push({ field: "offers", message: OFFER_AS_REQUEST_MESSAGE });
  const email = (values.email ?? "").trim();
  if (email && !isValidEmail(email)) {
    issues.push({ field: "email", message: "Enter a valid email address." });
  }
  const website = (values.website ?? "").trim();
  if (website && !isValidWebsite(website)) {
    issues.push({
      field: "website",
      message: "Enter a valid website, like yourbusiness.com",
    });
  }
  const logo = (values.logo_url ?? "").trim();
  if (logo && !isValidHttpUrl(logo)) {
    issues.push({
      field: "logo_url",
      message: "Enter a full logo URL starting with https://",
    });
  }
  const phone = (values.phone ?? "").trim();
  if (phone && !isValidPhone(phone)) {
    issues.push({ field: "phone", message: "Enter a valid phone number." });
  }
  return issues;
}
