import type { SetupReads } from "@/lib/meta-shared/setup-checklist";
import { MetaError } from "../errors";
import { parseLeadPage, formPageSchema, leadPageSchema, type MetaLeadPage } from "../lead-pages";
import { normalizeWhatsAppNumber, readBusinessWhatsAppNumbers } from "../whatsapp-numbers";
import type { LeadForm, MetaLead } from "../client";

/** What the setup, WhatsApp-number and lead reads need from a MetaClient; the client builds one per call. */
export interface SetupReadContext {
  readonly creds: { adAccountId: string; pageId: string };
  graph<T>(path: string, opts?: { token?: string; retryTimeout?: boolean; method?: string; form?: Record<string, string> }): Promise<T>;
  getPageAccessToken(): Promise<string>;
}

/**
 * The Instagram account that speaks for the Page: its linked business account, else the
 * Page-backed one. Placement creatives must name it, or Meta refuses the ad (#333).
 */
export async function getPageInstagramId(ctx: SetupReadContext): Promise<string | null> {
  const token = await ctx.getPageAccessToken();
  const page = await ctx.graph<{ instagram_business_account?: { id?: string }; page_backed_instagram_accounts?: { data?: { id?: string }[] } }>(
    `${ctx.creds.pageId}?fields=instagram_business_account,page_backed_instagram_accounts`,
    { token },
  );
  return page.instagram_business_account?.id ?? page.page_backed_instagram_accounts?.data?.[0]?.id ?? null;
}

/**
 * #1016: the read-only reads behind Settings' setup checklist: the ad account's portfolio, currency,
 * status and payment method; whether this login lists the Page; whether ads have a WhatsApp number.
 */
export async function setupReads(ctx: SetupReadContext): Promise<SetupReads> {
  const [account, pages, whatsapp] = await Promise.all([
    ctx.graph<{ account_status?: number; currency?: string; business?: { id?: string; name?: string }; funding_source_details?: { id?: string } | null }>(
      `${ctx.creds.adAccountId}?fields=account_status,currency,business{id,name},funding_source_details`,
    ),
    ctx.graph<{ data?: { id?: string }[] }>("me/accounts?fields=id&limit=200"),
    whatsappNumbers(ctx),
  ]);
  return {
    portfolio: account.business?.id ? { id: account.business.id, name: account.business.name ?? null } : null,
    accountActive: account.account_status === 1,
    accountStatus: account.account_status ?? null,
    currency: account.currency ?? null,
    paymentMethod: Boolean(account.funding_source_details?.id),
    pageListed: Boolean(pages.data?.some((page) => page.id === ctx.creds.pageId)),
    whatsapp: Boolean(whatsapp.page || whatsapp.business.length),
  };
}

export async function whatsappNumbers(ctx: SetupReadContext): Promise<{ page: string | null; business: string[]; businessUnavailable?: true; pageUnavailable?: true; pageReadError?: unknown }> {
  const [pageResult, businessResult] = await Promise.allSettled([
    pageWhatsAppNumber(ctx), businessWhatsAppNumbers(ctx),
  ]);
  if (businessResult.status === "rejected") throw businessResult.reason;
  const page = pageResult.status === "fulfilled" ? pageResult.value : null;
  const business = businessResult.value;
  if (business instanceof MetaError) {
    if (!page) throw business;
    return { page, business: [], businessUnavailable: true };
  }
  if (pageResult.status === "rejected") {
    if (!business.length) throw pageResult.reason;
    return { page: null, business, pageUnavailable: true, pageReadError: pageResult.reason };
  }
  return { page, business: business.filter((number) => number !== page) };
}

export async function pageWhatsAppNumber(ctx: SetupReadContext): Promise<string | null> {
  const token = await ctx.getPageAccessToken();
  const page = await ctx.graph<{ id?: string; has_whatsapp_business_number?: boolean; whatsapp_number?: string }>(
    `${ctx.creds.pageId}?fields=id,has_whatsapp_business_number,whatsapp_number`,
    { token },
  );
  const number = typeof page?.whatsapp_number === "string" ? normalizeWhatsAppNumber(page.whatsapp_number) : null;
  if (!page || page.id !== ctx.creds.pageId) throw new MetaError("WhatsApp Page number could not be read.");
  // Meta answers with the id alone when the Page has no linked number (#2838, #235).
  if (page.has_whatsapp_business_number === undefined && page.whatsapp_number === undefined) return null;
  if (typeof page.has_whatsapp_business_number !== "boolean"
    || (page.has_whatsapp_business_number && !number)) {
    throw new MetaError("WhatsApp Page number could not be read.");
  }
  return page.has_whatsapp_business_number ? number : null;
}

/**
 * #3374: the transport doesn't repeat a timed-out GET outside a job (a 60 s route could be killed mid-write), but these
 * are reads only. A read that starts within the first 20 s of the lookup may repeat once after a timeout, so the route
 * stays under about 50 s. A second timeout still fails: a failed read is never turned into an empty list (#2841).
 */
const TIMEOUT_RETRY_ONLY_BEFORE_MS = 20_000;
function retryTimedOutReads(graph: SetupReadContext["graph"]): SetupReadContext["graph"] {
  const started = Date.now();
  return <T>(path: string, opts?: { token?: string; retryTimeout?: boolean }) =>
    graph<T>(path, { ...opts, retryTimeout: Date.now() - started < TIMEOUT_RETRY_ONLY_BEFORE_MS });
}

export async function businessWhatsAppNumbers(context: SetupReadContext): Promise<string[] | MetaError> {
  const ctx = { ...context, graph: retryTimedOutReads(context.graph.bind(context)) };
  const account = await ctx.graph<{ id?: string; business?: { id?: string } | null }>(`${ctx.creds.adAccountId}?fields=id,business{id}`);
  if (!account || (account.id !== ctx.creds.adAccountId && `act_${account.id}` !== ctx.creds.adAccountId)) {
    throw new MetaError("WhatsApp ad account could not be read.");
  }
  if (account.business === undefined) return new MetaError("WhatsApp business could not be read.");
  if (account.business === null) return [];
  const businessId = account.business?.id;
  if (typeof businessId !== "string" || !/^\d{1,64}$/.test(businessId)) throw new MetaError("WhatsApp business could not be read.");
  return readBusinessWhatsAppNumbers(businessId, (path) => ctx.graph<unknown>(path)).catch((error: unknown) => {
    // #615: a verified Page number can still be used when the WABA edge denies access.
    if (error instanceof MetaError && error.status === 403 && (error.code === 200 || error.code === 10)) return error;
    throw error;
  });
}

/** One active lead form on the connected Page, or null if it is archived, elsewhere or unreadable. */
export async function readActiveLeadForm(ctx: SetupReadContext, formId: string): Promise<LeadForm | null> {
  if (!/^\d+$/.test(formId)) return null;
  const pageToken = await ctx.getPageAccessToken();
  let form: { id?: string; name?: string; status?: string; page?: { id?: string } };
  try {
    form = await ctx.graph(`${formId}?fields=id,name,status,page`, { token: pageToken });
  } catch (error) {
    if (error instanceof MetaError && error.code === 100) return null;
    throw error;
  }
  return form.id === formId && form.page?.id === ctx.creds.pageId && form.status === "ACTIVE"
    ? { id: form.id, name: form.name ?? "", status: form.status } : null;
}

export async function listLeadFormsPage(ctx: SetupReadContext, opts: { after?: string | null } = {}): Promise<MetaLeadPage<LeadForm>> {
  const pageToken = await ctx.getPageAccessToken();
  const params = new URLSearchParams({ fields: "id,name,status", limit: "200" });
  if (opts.after) params.set("after", opts.after);
  const data = await ctx.graph<unknown>(
    `${encodeURIComponent(ctx.creds.pageId)}/leadgen_forms?${params}`,
    { token: pageToken },
  );
  return parseLeadPage(data, formPageSchema, opts.after);
}

export async function listLeadsForFormPage(ctx: SetupReadContext, formId: string, opts: { limit?: number; after?: string | null } = {}): Promise<MetaLeadPage<MetaLead>> {
  const pageToken = await ctx.getPageAccessToken();
  const params = new URLSearchParams({ fields: "id,created_time,field_data,campaign_id", limit: String(Math.min(200, Math.max(1, opts.limit ?? 200))) });
  if (opts.after) params.set("after", opts.after);
  const data = await ctx.graph<unknown>(
    `${encodeURIComponent(formId)}/leads?${params}`,
    { token: pageToken },
  );
  return parseLeadPage(data, leadPageSchema, opts.after);
}
