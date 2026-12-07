import { MetaError } from "../errors";
import type { SetupReadContext } from "./setup-reads";

export type LeadFormValidation = { ok: true } | { ok: false; status?: number; code?: number; subcode?: number };

/**
 * #3511: ask Meta whether it would accept this lead form (`validate_only`); nothing is created.
 * Needs the Page token with leads_retrieval/pages_manage_ads. The real create stays unwritten until QA + CTO accept
 * the recorded Meta answers for the CA and US payloads.
 */
export async function validateLeadForm(ctx: SetupReadContext, spec: Record<string, unknown>): Promise<LeadFormValidation> {
  const token = await ctx.getPageAccessToken();
  const form: Record<string, string> = { execution_options: JSON.stringify(["validate_only"]) };
  for (const [key, value] of Object.entries(spec)) form[key] = typeof value === "string" ? value : JSON.stringify(value);
  try {
    await ctx.graph(`${encodeURIComponent(ctx.creds.pageId)}/leadgen_forms`, { method: "POST", form, token });
    return { ok: true };
  } catch (error) {
    if (error instanceof MetaError) return { ok: false, status: error.status, code: error.code, subcode: error.subcode };
    throw error;
  }
}
