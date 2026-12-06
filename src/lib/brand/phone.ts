import { COUNTRIES } from "@/lib/brand/countries";

/**
 * #3379: the one rule for the owner's own phone/WhatsApp number (parse, validate, normalise, display, wa.me form).
 * `+` and a country code, 8 to 15 digits (E.164), or a bare Indian mobile: 10 digits starting 6-9, with an
 * optional 91 or 0 in front. Anything the app pre-fills, imports from Meta or has saved must pass it.
 */
export type PhoneProblem = "empty" | "format" | "india" | "length";

export type OwnerPhone = { ok: true; digits: string; e164: string; display: string } | { ok: false; problem: PhoneProblem };

const DEVANAGARI = "०१२३४५६७८९";
const DIALS = [...new Set(COUNTRIES.map((country) => country.dial))].sort((a, b) => b.length - a.length);

export function ownerPhone(raw: string | null | undefined): OwnerPhone {
  // NFKC folds full-width digits; "(+91) 98765" keeps its plus once the brackets around it are dropped.
  const text = (raw ?? "").normalize("NFKC").trim().replace(/[०-९]/g, (digit) => String(DEVANAGARI.indexOf(digit))).replace(/^\(\s*(\+)/, "$1").replace(/^(\+\d+)\)/, "$1");
  if (!text) return { ok: false, problem: "empty" };
  if (!/^\+?[\d\s().-]*$/.test(text)) return { ok: false, problem: "format" };
  let digits = text.replace(/\D/g, "");
  let international = text.startsWith("+");
  if (!international && digits.startsWith("00")) {
    digits = digits.slice(2);
    international = true;
  }
  if (!international) {
    if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
    if (digits.length === 10) return /^[6-9]/.test(digits) ? ok(`91${digits}`) : { ok: false, problem: "india" };
    return { ok: false, problem: "length" };
  }
  if (!/^[1-9]\d{7,14}$/.test(digits)) return { ok: false, problem: "length" };
  if (digits.startsWith("91") && !/^91[6-9]\d{9}$/.test(digits)) return { ok: false, problem: "india" };
  return ok(digits);
}

function ok(digits: string): OwnerPhone {
  const dial = DIALS.find((code) => digits.startsWith(code));
  const national = dial ? digits.slice(dial.length) : "";
  const display = dial === "91" ? `+91 ${national.slice(0, 5)} ${national.slice(5)}` : dial ? `+${dial} ${national}` : `+${digits}`;
  return { ok: true, digits, e164: `+${digits}`, display };
}

export const phoneProblem = (raw: string | null | undefined): PhoneProblem | null => {
  const phone = ownerPhone(raw);
  return phone.ok ? null : phone.problem;
};

/** Country code and number, digits only: what `https://wa.me/<digits>` wants. */
export const phoneDigits = (raw: string | null | undefined): string | null => {
  const phone = ownerPhone(raw);
  return phone.ok ? phone.digits : null;
};

/** "+91 98765 43210", "+1 1255501366"; null when the number is not usable. */
export const phoneDisplay = (raw: string | null | undefined): string | null => {
  const phone = ownerPhone(raw);
  return phone.ok ? phone.display : null;
};

/** Plain English, naming the rule that failed; messages/ carries the owner-language versions under `setup.business.errors.phone`. */
export const PHONE_MESSAGES: Record<PhoneProblem, string> = {
  empty: "Enter your WhatsApp number.",
  format: "Use digits only. For another country, start with + and the country code (like +1…).",
  india: "Indian mobiles start with 6-9. For another country, start with + and the country code (like +1…).",
  length: "That number's length isn't right. Use 10 digits for India, or + and the country code (like +1…) for another country.",
};
