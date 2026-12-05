/**
 * #1292 (#1285 WS4.3, CPO's exact words): short lines at the moments an owner trusts AdBrain with
 * their Page, their money and their customers. Copy only: no money logic. (The Activate line lives in `campaigns.activation.trustLine`, en + hi.)
 */

/** On Home and in the alert, for the newest enquiry nobody has answered. `time` is already formatted. */
export function firstEnquiryLine(name: string | null | undefined, time: string): string {
  return `${name?.trim() || "Someone"} tapped your ad at ${time}. Reply now; people often go with the first business that answers.`;
}
