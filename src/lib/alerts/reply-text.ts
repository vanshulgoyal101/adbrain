/** #2908: the one-line confirmation sent back inside the 24 h window after an owner answers a lead alert. */
export function replyConfirmation(result: string): string | null {
  if (result === "marked_real") return "Saved: marked as a real enquiry. Open Enquiries in AdBrain to follow up.";
  if (result === "marked_not_real") return "Saved: marked as not a real enquiry.";
  if (result === "unchanged") return "This enquiry has already moved on in AdBrain, so I left it as it is.";
  return null;
}

/** #2908: what `owner_alert_results` returns: the owner's logged enquiries of the last 7 days. */
export type WeekResults = { language: "en" | "hi"; total: number; real: number; booked: number };

export function resultsText(data: unknown): string | null {
  const row = data as Partial<WeekResults> | null;
  if (!row || (row.language !== "en" && row.language !== "hi") || ![row.total, row.real, row.booked].every((n) => Number.isInteger(n) && (n as number) >= 0)) return null;
  const { total, real, booked } = row as WeekResults;
  if (row.language === "hi") {
    return total === 0
      ? "पिछले 7 दिनों में AdBrain में कोई पूछताछ दर्ज नहीं हुई।"
      : `पिछले 7 दिनों में ${total} पूछताछ: ${real} असली, ${booked} बुक/ग्राहक। पूरा ब्योरा AdBrain में देखें।`;
  }
  return total === 0
    ? "No enquiries were logged in AdBrain in the last 7 days."
    : `Last 7 days: ${total} ${total === 1 ? "enquiry" : "enquiries"}, ${real} real, ${booked} booked or customer. Full details are in AdBrain.`;
}
