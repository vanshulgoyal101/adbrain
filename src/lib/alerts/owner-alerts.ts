import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * #701: owner WhatsApp alerts, opt-in side. An owner confirms their number by sending
 * "START <code>" to AdBrain's alerts number; "STOP" (or बंद) turns both alerts off.
 */
export type AlertCommand = { kind: "start"; code: string } | { kind: "stop" } | { kind: "results" };

/**
 * #3251: what an owner types is whatever their keyboard gives: Devanagari digits, a nukta or not, caps,
 * stray spaces, an emoji or a thumbs-up. Compare on a plain form: no emoji or keycap marks, Devanagari
 * digits as 0-9, nukta dropped, one space between words, lower case.
 */
function plain(text: string): string {
  return text.normalize("NFKC")
    .replace(/[\u0966-\u096F]/g, (digit) => String(digit.charCodeAt(0) - 0x0966))
    .replace(/\u093C/g, "")
    .replace(/[\p{Extended_Pictographic}\uFE0F\u20E3\u200D]/gu, " ")
    .replace(/\s+/g, " ").trim().toLowerCase();
}

const START = /^start\s+([a-f0-9]{10})\s*[.!]?$/;
const STOP = new Set(["stop", "unsubscribe", "बंद", "बन्द", "band", "ਬੰਦ"]);

/** #2908: "results" (or "नतीजे") asks for the last 7 days of enquiries as a free reply; #3251: Hinglish and report too. */
const RESULTS = new Set(["result", "results", "rizalt", "rijalt", "natije", "nateeje", "nateeja", "natija", "report", "नतीजे", "नतीजा", "रिजल्ट", "रिपोर्ट"]);

/** The word on its own, with at most a closing . ! ? (no "results please": that is not a command). */
function bare(text: string): string {
  return plain(text).replace(/\s*[.!?]+$/, "");
}

export function alertCommand(text: string): AlertCommand | null {
  const clean = plain(text);
  const start = START.exec(clean);
  if (start) return { kind: "start", code: start[1].toUpperCase() };
  const word = bare(text);
  if (STOP.has(word)) return { kind: "stop" };
  return RESULTS.has(word) ? { kind: "results" } : null;
}

/** #2908: "1" (a real enquiry) or "2" (not real), sent as a reply to a lead alert. Anything else is not an answer. */
export type ReplyChoice = "real" | "not_real";

export function replyChoice(text: string): ReplyChoice | null {
  const match = /^([12])$/.exec(bare(text));
  return match ? (match[1] === "1" ? "real" : "not_real") : null;
}

/** The wa.me link that opens WhatsApp with "START <code>" ready to send to AdBrain's number. */
export function alertStartLink(alertsNumber: string, code: string): string | null {
  const digits = alertsNumber.replace(/\D/g, "");
  return digits.length >= 8 ? `https://wa.me/${digits}?text=${encodeURIComponent(`START ${code}`)}` : null;
}

/** Meta's X-Hub-Signature-256: HMAC-SHA256 of the raw body with the app secret. */
export function validWebhookSignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!appSecret || !header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(createHmac("sha256", appSecret).update(rawBody).digest("hex"));
  const given = Buffer.from(header.slice("sha256=".length));
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Text messages in a WhatsApp Cloud API webhook body (entry → changes → value.messages), sender as +E.164. */
export function inboundTexts(body: unknown, alertsNumber: string): { from: string; text: string; replyTo?: string }[] {
  const expectedNumber = alertsNumber.replace(/\D/g, "");
  if (!expectedNumber) return [];
  const entries = (body as { object?: unknown; entry?: unknown } | null)?.object === "whatsapp_business_account"
    ? (body as { entry?: unknown }).entry : [];
  if (!Array.isArray(entries)) return [];
  return entries.flatMap((entry) => Array.isArray(entry?.changes) ? entry.changes : [])
    .filter((change) => change?.field === "messages")
    .filter((change) => typeof change?.value?.metadata?.display_phone_number === "string"
      && change.value.metadata.display_phone_number.replace(/\D/g, "") === expectedNumber)
    .flatMap((change) => Array.isArray(change?.value?.messages) ? change.value.messages : [])
    .flatMap((message) => message?.type === "text" && typeof message.from === "string" && /^\d{7,15}$/.test(message.from) && typeof message.text?.body === "string"
      ? [{ from: `+${message.from}`, text: message.text.body.slice(0, 200),
        ...(typeof message.context?.id === "string" && message.context.id.length <= 256 ? { replyTo: message.context.id } : {}) }] : []);
}
