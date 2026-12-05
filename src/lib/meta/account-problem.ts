import { adAccountState, billingUrl, type AdAccountAction } from "@/lib/meta/account-status";

/**
 * #3318 (#1226): what is wrong between the owner and Meta, as one sentence and one next action, in the owner's two
 * languages. Built only from shapes AdBrain already stores or recorded (`account_status`, `spend_cap` and `amount_spent`
 * as in tests/core/fixtures/meta/account-funding.json, ad review states); never Meta's own text, which arrives in the
 * token user's locale. No Meta call.
 */
export type MetaProblemKind = "account_disabled" | "account_closed" | "payment_failed" | "spend_limit" | "account_checking" | "account_not_active" | "ad_rejected";
export type MetaProblemAction = AdAccountAction | { kind: "open_campaign"; label: string; labelHi: string };
export type MetaProblem = { kind: MetaProblemKind; en: string; hi: string; action: MetaProblemAction | null };

export type MetaProblemInput = {
  /** Meta's `account_status`; null or undefined when not read (no problem is claimed). */
  accountStatus?: number | null;
  adAccountId?: string;
  /** In paise, as stored from Meta (`spend_cap` 0 or missing means no limit). */
  spendCapPaise?: number | null;
  amountSpentPaise?: number | null;
  /** Ad review states of the campaign being shown. */
  adStates?: ReadonlyArray<"rejected" | "issues" | "approved" | "pending" | string>;
};

const STATUS_KIND: Record<number, MetaProblemKind> = { 2: "account_disabled", 3: "payment_failed", 8: "payment_failed", 9: "payment_failed", 7: "account_checking", 100: "account_closed", 101: "account_closed" };

/** Every problem found, the one that stops all ads first; empty when nothing is wrong or nothing was read. */
export function metaProblems(input: MetaProblemInput): MetaProblem[] {
  const found: MetaProblem[] = [];
  const state = input.accountStatus == null ? null : adAccountState(input.accountStatus, input.adAccountId);
  if (state && input.accountStatus != null) found.push({ kind: STATUS_KIND[input.accountStatus] ?? "account_not_active", en: state.en, hi: state.hi, action: state.action });
  const cap = input.spendCapPaise ?? 0;
  if (cap > 0 && (input.amountSpentPaise ?? 0) >= cap) {
    found.push({
      kind: "spend_limit",
      en: "Your Meta ad account has reached its spending limit, so ads have stopped. Raise or remove the limit in Meta and they can run again.",
      hi: "आपका Meta विज्ञापन खाता अपनी खर्च सीमा तक पहुँच गया है, इसलिए विज्ञापन रुक गए हैं। Meta में सीमा बढ़ाएँ या हटाएँ, फिर विज्ञापन दोबारा चल सकेंगे।",
      action: { kind: "open_meta", url: billingUrl(input.adAccountId), label: "Change the limit in Meta", labelHi: "Meta में सीमा बदलें" },
    });
  }
  const rejected = (input.adStates ?? []).filter((adState) => adState === "rejected").length;
  if (rejected > 0) {
    found.push({
      kind: "ad_rejected",
      en: rejected === 1 ? "Meta didn't approve 1 of your ads, so it isn't running. Fix it and send it again." : `Meta didn't approve ${rejected} of your ads, so they aren't running. Fix them and send them again.`,
      hi: rejected === 1 ? "Meta ने आपका 1 विज्ञापन मंज़ूर नहीं किया, इसलिए वह नहीं चल रहा। उसे ठीक करके दोबारा भेजें।" : `Meta ने आपके ${rejected} विज्ञापन मंज़ूर नहीं किए, इसलिए वे नहीं चल रहे। उन्हें ठीक करके दोबारा भेजें।`,
      action: { kind: "open_campaign", label: "Fix the ad", labelHi: "विज्ञापन ठीक करें" },
    });
  }
  return found;
}
