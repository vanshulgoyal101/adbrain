import type { Lead } from "@/lib/types";

/** One CSV cell, quoted. A leading = + - @ (or tab/CR) is made text so a spreadsheet never runs it as a formula (#3324). */
export function csvCell(value: string | null | undefined): string {
  const text = (value ?? "").replace(/\r?\n|\r/g, " ");
  const safe = /^[=+\-@\t]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** The business's local time as `2026-08-20 15:30` (IST by default), the same wherever the server runs (#3511). */
export function istStamp(iso: string | null | undefined, timeZone = "Asia/Kolkata"): string {
  const time = iso ? new Date(iso) : null;
  if (!time || Number.isNaN(time.getTime())) return "";
  const part = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(time).map((item) => [item.type, item.value]));
  return `${part.year}-${part.month}-${part.day} ${part.hour}:${part.minute}`;
}

export type LeadCsvLabels = { name: string; phone: string; campaign: string; status: string; received: string };

/** Excel-safe CSV (BOM so Devanagari opens right, CRLF lines): name, phone, campaign, status word, received (business timezone). */
export function leadsCsv(
  leads: Pick<Lead, "full_name" | "phone" | "campaign_id" | "workflow_status" | "created_time" | "created_at">[],
  labels: LeadCsvLabels,
  campaignName: (id: string | null) => string,
  statusWord: (status: string) => string,
  timeZone?: string,
): string {
  const rows = leads.map((lead) => [
    lead.full_name, lead.phone, campaignName(lead.campaign_id), statusWord(lead.workflow_status ?? "new"), istStamp(lead.created_time ?? lead.created_at, timeZone),
  ]);
  const head = [labels.name, labels.phone, labels.campaign, labels.status, labels.received];
  return `\uFEFF${[head, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
