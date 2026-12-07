import { marketFor } from "@/domain/market";

export type LeadFormSpecInput = { name: string; country: unknown; privacyUrl: string; businessName: string };

const CONSENT_TEXT = {
  CASL: (business: string) => `I agree to be contacted by ${business} by phone, text or email about my enquiry. I can withdraw consent at any time.`,
  TCPA: (business: string) => `I agree to be contacted by ${business} by phone or text message, including by automated means, about my enquiry. Consent is not a condition of purchase. Message and data rates may apply.`,
} as const;

/**
 * #3511: the Graph body for POST /{page}/leadgen_forms. Markets with a consent law get an unticked, required
 * checkbox (Meta's `custom_disclaimer.checkboxes`), so a lead is only stored after the person opts in. India gets no checkbox.
 * TODO(#3511): not called yet; the adapter write and its recorded Meta response need QA + CTO sign-off.
 */
export function leadFormSpec(input: LeadFormSpecInput): Record<string, unknown> {
  const market = marketFor(input.country);
  const law = market.compliance.consentLaw;
  const base = {
    name: input.name,
    locale: market.locale.replace("-", "_"),
    questions: [{ type: "FULL_NAME" }, { type: "PHONE" }],
    privacy_policy: { url: input.privacyUrl, link_text: "Privacy policy" },
    follow_up_action_url: input.privacyUrl,
  };
  if (!market.leadDefaults.consentCheckbox || law === "DPDP") return base;
  return {
    ...base,
    custom_disclaimer: {
      title: "Permission to contact you",
      body: { text: CONSENT_TEXT[law](input.businessName) },
      checkboxes: [{ key: "contact_consent", text: CONSENT_TEXT[law](input.businessName), is_required: true }],
    },
  };
}
