import type { campaignsTranslator } from "@/i18n/words";
import type { DraftInput } from "@/lib/campaign/connect-contracts";
import { formatDate } from "@/lib/format";
import type { CampaignResult } from "@/lib/types";

/** When a list last finished syncing, kept in this browser; 0 when never or unreadable. */
export function readSyncTime(key: string): number {
  try { return Number(localStorage.getItem(key)); } catch { return 0; }
}

export function saveSyncTime(key: string, completedAt: number) {
  try { localStorage.setItem(key, String(completedAt)); } catch { return; }
}

/** #1004: the lead form this owner last prepared a Review with, preselected while the Page still has it. */
export function readLeadFormMemory(key: string): string {
  try { return localStorage.getItem(key) ?? ""; } catch { return ""; }
}

export function saveLeadFormMemory(key: string, formId: string | null | undefined) {
  if (!formId) return;
  try { localStorage.setItem(key, formId); } catch { return; }
}

/** Keep the chosen lead form while the Page still has it; else the last one used (#1004); with exactly one form, choose it (#667). */
export function keptLeadForm(current: string, forms: { id: string }[], lastUsed = ""): string {
  if (forms.some(form => form.id === current)) return current;
  if (lastUsed && forms.some(form => form.id === lastUsed)) return lastUsed;
  return forms.length === 1 ? forms[0].id : "";
}

/** What a finished results refresh tells the owner (#671): new numbers, or none since the last fetch. */
export function refreshNotice(previous: CampaignResult | undefined, next: CampaignResult | undefined, t: ReturnType<typeof campaignsTranslator>): string {
  const keys = ["impressions", "clicks", "leads", "spend", "conversations", "whatsapp_opens", "landing_page_views", "link_clicks"] as const;
  if (!next) return t("notices.checkedNone");
  if (!previous || keys.some(key => (previous[key] ?? null) !== (next[key] ?? null))) return t("notices.updatedNow");
  return t("notices.checkedSince", { since: formatDate(previous.fetched_at) });
}

export type AudiencePlanInput = Pick<DraftInput, "goal" | "creativeIds" | "targeting" | "destination">;

/**
 * What the audience plan depends on (#366): the owner's goal, the ads, the targeting and the destination.
 * The goal is the Campaign goal field only; a campaign name or budget typed later doesn't re-plan (#504).
 */
export function audiencePlanKey(input: AudiencePlanInput): string {
  return JSON.stringify([input.goal, [...input.creativeIds].sort(), input.targeting, input.destination]);
}
