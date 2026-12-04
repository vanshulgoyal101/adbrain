/** #2908: the one-line confirmation sent back inside the 24 h window after an owner answers a lead alert. */
export function replyConfirmation(result: string): string | null {
  if (result === "marked_real") return "Saved: marked as a real enquiry. Open Enquiries in AdBrain to follow up.";
  if (result === "marked_not_real") return "Saved: marked as not a real enquiry.";
  if (result === "unchanged") return "This enquiry has already moved on in AdBrain, so I left it as it is.";
  return null;
}

/** #2908: what `owner_alert_results` returns: the owner's logged enquiries of the last 7 days. */
export type WeekResults = { language: "en" | "hi"; total: number; real: number; booked: number; spend?: number; chats?: number; real_all?: number };

const rupees = (amount: number) => `₹${Math.round(amount).toLocaleString("en-IN")}`;

/** #2967: "Ads so far: ₹1,200 spent, 9 chats, 2 real enquiries (₹600 each)"; empty until the ads have spent something. */
function adsLine(row: WeekResults): string {
  const { spend, chats, real_all: real } = row;
  if (![spend, chats, real].every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0) || !(spend! > 0)) return "";
  const each = real! > 0 ? ` (${rupees(spend! / real!)} ${row.language === "hi" ? "प्रति असली" : "each"})` : "";
  return row.language === "hi"
    ? ` अब तक विज्ञापन: ${rupees(spend!)} खर्च, ${chats} चैट, ${real} असली पूछताछ${each}।`
    : ` Ads so far: ${rupees(spend!)} spent, ${chats} ${chats === 1 ? "chat" : "chats"}, ${real} real ${real === 1 ? "enquiry" : "enquiries"}${each}.`;
}

export function resultsText(data: unknown): string | null {
  const row = data as Partial<WeekResults> | null;
  if (!row || (row.language !== "en" && row.language !== "hi") || ![row.total, row.real, row.booked].every((n) => Number.isInteger(n) && (n as number) >= 0)) return null;
  const { total, real, booked } = row as WeekResults;
  const ads = adsLine(row as WeekResults);
  if (row.language === "hi") {
    return (total === 0
      ? "पिछले 7 दिनों में AdBrain में कोई पूछताछ दर्ज नहीं हुई।"
      : `पिछले 7 दिनों में ${total} पूछताछ: ${real} असली, ${booked} बुक/ग्राहक।`) + ads + (total === 0 ? "" : " पूरा ब्योरा AdBrain में देखें।");
  }
  return (total === 0
    ? "No enquiries were logged in AdBrain in the last 7 days."
    : `Last 7 days: ${total} ${total === 1 ? "enquiry" : "enquiries"}, ${real} real, ${booked} booked or customer.`) + ads + (total === 0 ? "" : " Full details are in AdBrain.");
}
