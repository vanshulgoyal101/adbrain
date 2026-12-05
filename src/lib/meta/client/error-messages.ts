export type GraphErrorBody = { message?: string; error_user_msg?: string; error_user_title?: string; code?: number; error_subcode?: number; fbtrace_id?: string };

const META_SUBCODE_MESSAGES: Record<number, (userMessage: string) => string> = {
  2446307: userMessage =>
    `Meta's minimum campaign spending limit for this currency is ${userMessage.match(/₹\s?[\d,]+(?:\.\d+)?/)?.[0] ?? "higher than this amount"}.`,
  1885257: () => "Meta does not allow changing a daily budget ad set to a lifetime budget.",
  // #774: recorded in tests/core/fixtures/meta/edit-budget-refused.json (the text arrives in the token user's locale).
  1885272: userMessage =>
    `That budget is below Meta's minimum${userMessage.match(/₹\s?[\d,]+(?:\.\d+)?/) ? ` of ${userMessage.match(/₹\s?[\d,]+(?:\.\d+)?/)![0]} a day` : ""}. Choose a higher budget.`,
};

/** English text for a Graph error; error_user_msg follows the token user's locale (#185). */
export function metaErrorMessage(error: GraphErrorBody | undefined, status: number): string {
  const userMessage = error?.error_user_msg ?? "";
  const mapped = error?.error_subcode ? META_SUBCODE_MESSAGES[error.error_subcode]?.(userMessage) : undefined;
  if (mapped) return mapped;
  if (userMessage && /^[\p{Script=Latin}\p{N}\p{P}\p{S}\s]+$/u.test(userMessage)) return userMessage;
  return error?.message || `Meta HTTP ${status}`;
}

/** The switch failed after the old ad set was paused and it couldn't be turned back on: reconcile in Meta. */

/** Convert raw Graph API text into stable customer-facing copy. */
export function friendlyMetaError(
  error: unknown,
  fallback = "Meta could not complete that request.",
): string {
  const message = error instanceof Error ? error.message : "";
  const normalized = message.toLowerCase();
  if (/lead_gen_form_id|call_to_action|invalid.*cta|cta.*invalid/.test(normalized)) {
    return "Meta rejected the ad call-to-action for this lead form. Please choose another approved creative or lead form and try again.";
  }
  if (/permission|permissions|not authorized|oauth|access token|token.*expired|session/.test(normalized)) {
    return "Your Meta connection needs attention. Reconnect the ad account in Settings and try again.";
  }
  if (/targeting|geo|location|age_min|age_max|audience/.test(normalized)) {
    return "Meta rejected the audience settings. Review the locations and age range, then try again.";
  }
  if (/minimum campaign spending limit/.test(normalized)) {
    return `${message} The campaign stays paused.`;
  }
  if (/below meta's minimum/.test(normalized)) return message;
  if (/bid_strategy|bid strategy|bidding strategy/.test(normalized)) {
    return "Meta rejected the bidding strategy. Changing the daily budget alone may not fix this; the campaign bidding configuration needs review.";
  }
  if (/billing_event|billing event/.test(normalized)) {
    return "Meta rejected the billing event for this campaign. The billing and optimization settings need review before trying again.";
  }
  if (/budget|daily_budget/.test(normalized)) {
    return "Meta rejected the budget settings. Check the daily budget and try again.";
  }
  if (/image|creative|adcreative|ad image/.test(normalized)) {
    return "Meta could not use this creative. Choose another approved ad or regenerate it, then try again.";
  }
  return fallback;
}

