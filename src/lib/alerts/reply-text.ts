/** #2908: the one-line confirmation sent back inside the 24 h window after an owner answers a lead alert. */
export function replyConfirmation(result: string): string | null {
  if (result === "marked_real") return "Saved: marked as a real enquiry. Open Enquiries in AdBrain to follow up.";
  if (result === "marked_not_real") return "Saved: marked as not a real enquiry.";
  if (result === "unchanged") return "This enquiry has already moved on in AdBrain, so I left it as it is.";
  return null;
}
