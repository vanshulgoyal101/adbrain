import type { Lead } from "@/lib/types";
import { whatsappDigits } from "@/lib/leads/first-reply";

const WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const timeOf = (lead: Lead) => Date.parse(lead.created_time ?? lead.created_at);

/**
 * #3297: display only. Enquiries from the same number (any format) within 7 days of the newest one collapse
 * into that newest row, which carries how many times the person asked. Stored rows are untouched.
 */
export function groupAskedAgain(leads: Lead[]): { leads: Lead[]; askedCount: Record<string, number> } {
  const newestFirst = [...leads].sort((a, b) => timeOf(b) - timeOf(a));
  const anchors = new Map<string, { id: string; time: number }[]>();
  const hidden = new Set<string>();
  const askedCount: Record<string, number> = {};
  for (const lead of newestFirst) {
    const number = whatsappDigits(lead.phone);
    const time = timeOf(lead);
    const anchor = number ? anchors.get(number)?.find((a) => a.time - time <= WINDOW_MS) : undefined;
    if (anchor) {
      hidden.add(lead.id);
      askedCount[anchor.id] = (askedCount[anchor.id] ?? 1) + 1;
    } else if (number) {
      anchors.set(number, [...(anchors.get(number) ?? []), { id: lead.id, time }]);
    }
  }
  return { leads: leads.filter((lead) => !hidden.has(lead.id)), askedCount };
}
