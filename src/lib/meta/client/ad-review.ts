export type AdReviewState = "in_review" | "approved" | "rejected" | "issues" | "unknown";
/** #1305: Meta's policy key (e.g. "Personal Attributes") with its message; null policy for `issues_info`. */
export type AdReviewFeedback = { policy: string | null; message: string };
export type AdReview = { adId: string; state: AdReviewState; effectiveStatus: string | null; reasons: string[]; feedback: AdReviewFeedback[] };

/** Meta's review outcome for one ad, from `effective_status`, `ad_review_feedback` and `issues_info`. */
export function adReviewState(ad: { id: string; effective_status?: string; ad_review_feedback?: unknown; issues_info?: unknown }): AdReview {
  const status = ad.effective_status ?? null;
  // `{ global: { "Personal Attributes": "…" }, placement_specific: {…} }`: the inner keys are the policies (#1305).
  const feedback: AdReviewFeedback[] = ad.ad_review_feedback && typeof ad.ad_review_feedback === "object"
    ? Object.values(ad.ad_review_feedback as Record<string, unknown>).flatMap((group): AdReviewFeedback[] =>
      group && typeof group === "object"
        ? Object.entries(group as Record<string, unknown>).map(([policy, message]) => ({ policy: policy.trim() || null, message: typeof message === "string" ? message.trim() : "" }))
        : [{ policy: null, message: typeof group === "string" ? group.trim() : "" }])
      .filter((item) => item.message)
    : [];
  const issues: AdReviewFeedback[] = Array.isArray(ad.issues_info)
    ? ad.issues_info.map(issue => (issue as { error_message?: unknown }).error_message)
      .filter((reason): reason is string => typeof reason === "string" && reason.trim() !== "")
      .map((message) => ({ policy: null, message: message.trim() }))
    : [];
  const state: AdReviewState = status === "DISAPPROVED" ? "rejected"
    : status === "WITH_ISSUES" ? "issues"
    : status === "IN_PROCESS" || status === "PENDING_REVIEW" ? "in_review"
    : status && ["ACTIVE", "PAUSED", "CAMPAIGN_PAUSED", "ADSET_PAUSED", "PREAPPROVED"].includes(status) ? "approved"
    : "unknown";
  const all = [...feedback, ...issues];
  return { adId: ad.id, state, effectiveStatus: status, reasons: all.map((item) => item.message), feedback: all };
}
