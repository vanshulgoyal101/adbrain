import { translator } from "@/i18n/locale";

/**
 * #2908: the one-line confirmation sent back inside the 24 h window after an owner answers a lead alert. #3308: in the owner's
 * language, and it names the status the way every other screen does (a 1 is Qualified, a 2 is Not interested).
 */
export function replyConfirmation(result: string, language: "en" | "hi" = "en"): string | null {
  const t = translator(language, "alerts");
  const status = translator(language, "enquiries");
  if (result === "marked_real") return t("replyReal", { status: status("status.qualified") });
  if (result === "marked_not_real") return t("replyNotReal", { status: status("status.closed") });
  if (result === "unchanged") return t("replyUnchanged");
  return null;
}

/** #2908: what `owner_alert_results` returns: the owner's logged enquiries of the last 7 days. */
export type WeekResults = { language: "en" | "hi"; total: number; real: number; booked: number; spend?: number; chats?: number; real_all?: number };

const rupees = (amount: number) => `₹${Math.round(amount).toLocaleString("en-IN")}`;

/** #2967: "Ads so far: ₹1,200 spent, 9 chats, 2 real enquiries (₹600 each)"; empty until the ads have spent something. */
function adsLine(row: WeekResults): string {
  const { spend, chats, real_all: real } = row;
  if (![spend, chats, real].every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0) || !(spend! > 0)) return "";
  const t = translator(row.language, "alerts");
  const each = real! > 0 ? ` (${rupees(spend! / real!)} ${t("adsEach")})` : "";
  return " " + t("adsLine", { spend: rupees(spend!), chats: String(chats), chatCount: chats!, real: String(real), realCount: real!, each });
}

export function resultsText(data: unknown): string | null {
  const row = data as Partial<WeekResults> | null;
  if (!row || (row.language !== "en" && row.language !== "hi") || ![row.total, row.real, row.booked].every((n) => Number.isInteger(n) && (n as number) >= 0)) return null;
  const { total, real, booked } = row as WeekResults;
  const ads = adsLine(row as WeekResults);
  const t = translator(row.language, "alerts");
  return (total === 0 ? t("weekNone") : t("weekSome", { total: String(total), totalCount: total, real: String(real), booked: String(booked) })) + ads + (total === 0 ? "" : " " + t("fullDetails"));
}

/** #3251: the one short reply to a message that is not a command, so the owner is never left in silence. */
export function helpText(language: "en" | "hi"): string {
  return translator(language, "alerts")("help");
}

/** The language `owner_alert_results` reports for a verified owner; null for a number that is not one. */
export function ownerLanguage(data: unknown): "en" | "hi" | null {
  const language = (data as { language?: unknown } | null)?.language;
  return language === "en" || language === "hi" ? language : null;
}
