import { leadName } from "@/components/enquiry-erasure";
import { type enquiriesTranslator, enquiryAge, type Words } from "@/i18n/words";
import { formatDate } from "@/lib/format";
import type { Lead } from "@/lib/types";
import type { WorkflowStatus } from "@/lib/leads/filters";
import { contactedLabel, whatsappReplyLink, type ReplyLanguage } from "@/lib/leads/first-reply";
import { replyChoices } from "@/lib/leads/reply-choices";
import { isMetaTestLead } from "@/lib/leads/test-lead";

export interface RowInfoInput {
  first: string | null;
  current: WorkflowStatus;
  whenLabel: (createdTime: string | null) => string;
  t: ReturnType<typeof enquiriesTranslator>;
  words?: Words<"enquiries">;
  businessName: string;
  offer: string | null;
  vertical: string | null;
  language: ReplyLanguage;
  ownPhotos: boolean;
  /** #3297: how many times this person asked within 7 days (newest row of the group). */
  askedCount?: number;
  /** #3712: the ad's campaign, named where Meta's form name would be a code owners never chose. */
  campaignName?: string | null;
}

export function leadRowInfo(l: Lead, { first, current, whenLabel, t, words, businessName, offer, vertical, language, ownPhotos, askedCount, campaignName }: RowInfoInput) {
  const contactMinutes = first ? (Date.parse(first) - Date.parse(l.created_time ?? l.created_at)) / 60_000 : NaN;
  // #1260: one state word per row: New → Contacted in {m} → Customer.
  // #1819: Meta's test lead isn't someone waiting (the counts leave it out), so it says what it is.
  const state = isMetaTestLead(l) ? "test" : current === "customer" ? "customer" : current === "closed" ? "closed" : first ? "contacted" : current === "new" ? "new" : "other";
  const stateLabel = state === "test" ? t("state.test") : state === "new" ? t("status.new") : state === "contacted" ? contactedLabel(contactMinutes, words) : state === "closed" ? t("status.closed") : t(`status.${current}`);
  // #1819: no WhatsApp/Call line and no Became a customer, so ⋯ sits on the name row instead of alone on a line.
  const noActions = state === "test" || state === "customer" || (state === "new" && !l.phone);
  const city = isMetaTestLead(l) ? null : l.city;
  const meta = [askedCount && askedCount > 1 ? t("lead.askedAgain", { count: askedCount }) : null, l.created_time ? whenLabel(l.created_time) : null, l.source === "whatsapp_manual" ? t("lead.whatsappChat") : campaignName || l.form_name || null, city].filter(Boolean).join(" · ");
  const choices = replyChoices({ leadName: leadName(l), businessName, offer, vertical, language, contacted: Boolean(first), ownPhotos });
  const replyText = choices.texts[0] ?? "";
  const whatsapp = isMetaTestLead(l) || !replyText ? null : whatsappReplyLink(l.phone, replyText);
  return { first, contactMinutes, current, state, stateLabel, meta, name: leadName(l) ?? t("lead.this"), choices, replyText, whatsapp, noActions };
}

/**
 * A deterministic absolute date on the server and first client render (same string on both sides = no hydration
 * mismatch), then the friendlier relative "2h ago" once mounted on the client.
 */
export function enquiryWhenLabel(t: ReturnType<typeof enquiriesTranslator>, createdTime: string | null, mounted: boolean, now: Date): string {
  if (!createdTime) return "—";
  if (mounted) return enquiryAge(t, createdTime, now) || formatDate(createdTime);
  return formatDate(createdTime) || "—";
}
