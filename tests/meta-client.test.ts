import { afterEach, describe, expect, it, vi } from "vitest";
import { friendlyMetaError, MetaClient, MetaCreateRolledBackError, MetaError } from "@/lib/meta/client";
import createTape from "./core/fixtures/meta/create.json";
import cleanupRefusals from "./core/fixtures/meta/create-cleanup-refusals.json";
import { targetingInputSchema } from "@/lib/campaign/connect-contracts";
import { decodeCampaignInsights } from "@/lib/meta/insights";

const creds = {
  adAccountId: "act_123",
  pageId: "999",
  accessToken: "tok",
};

afterEach(() => vi.restoreAllMocks());

describe("Meta lead pagination", () => {
  it("preserves base64 cursor padding while keeping the request on Graph", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ access_token: "page-token" }))
      .mockResolvedValueOnce(Response.json({ data: [], paging: { next: "https://untrusted.example", cursors: { after: "a+b/==" } } }))
      .mockResolvedValueOnce(Response.json({ data: [] }));
    await new MetaClient(creds).listLeadForms();
    expect(new URL(String(fetchMock.mock.calls[2][0])).searchParams.get("after")).toBe("a+b/==");
  });

  it("rejects malformed lead timestamps before persistence", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ access_token: "page-token" }))
      .mockResolvedValueOnce(Response.json({ data: [{ id: "lead", created_time: "not-a-date" }] }));
    await expect(new MetaClient(creds).listLeadsForFormPage("form")).rejects.toThrow("Malformed Meta lead page");
  });

  it("reads second form and lead pages through opaque cursors, never provider URLs", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ access_token: "page-token" }))
      .mockResolvedValueOnce(Response.json({ data: [{ id: "f1", name: "First", status: "ACTIVE" }], paging: { next: "https://untrusted.example/?access_token=secret", cursors: { after: "forms2" } } }))
      .mockResolvedValueOnce(Response.json({ data: [{ id: "f2", name: "Second", status: "ACTIVE" }] }))
      .mockResolvedValueOnce(Response.json({ data: [{ id: "lead1" }], paging: { next: "https://untrusted.example/", cursors: { after: "leads2" } } }))
      .mockResolvedValueOnce(Response.json({ data: [{ id: "lead2" }] }));
    const client = new MetaClient(creds);
    expect((await client.listLeadForms()).map(form => form.id)).toEqual(["f1", "f2"]);
    expect((await client.listLeadsForForm("f2")).map(lead => lead.id)).toEqual(["lead1", "lead2"]);
    expect(fetchMock.mock.calls.every(([url]) => String(url).startsWith("https://graph.facebook.com/v27.0/"))).toBe(true);
    expect(String(fetchMock.mock.calls[2][0])).toContain("after=forms2");
    expect(String(fetchMock.mock.calls[4][0])).toContain("after=leads2");
  });

  it.each([{ data: null }, { data: [], paging: { next: "https://example.com" } }])("rejects malformed or missing-cursor pages", async (page) => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ access_token: "page-token" })).mockResolvedValueOnce(Response.json(page));
    await expect(new MetaClient(creds).listLeadForms()).rejects.toThrow();
  });
});

describe("MetaClient Page-token lookup", () => {
  it("does not send a provider request after the worker deadline expires", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    await expect(new MetaClient(creds, AbortSignal.abort(new Error("Execution stopped"))).getPageAccessToken()).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("aborts an in-flight provider read when the worker stops", async () => {
    const controller = new AbortController();
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, options) => {
      controller.abort();
      expect(options?.signal?.aborted).toBe(true);
      throw new DOMException("Execution stopped", "AbortError");
    });
    await expect(new MetaClient(creds, controller.signal).searchGeoLocations("Jaipur")).rejects.toThrow("Execution stopped");
  });

  it.each([
    [{ id: "999", has_whatsapp_business_number: true, whatsapp_number: "+91 98765-43210" }, "+919876543210"],
    [{ id: "999", has_whatsapp_business_number: false, whatsapp_number: "+919876543210" }, null],
    // #2838: Meta's real answer for a Page with no linked number is the id alone (recorded Oct 23 and Dec 5).
    [{ id: "999" }, null],
  ])("requires Page-owned WhatsApp Business number evidence: %j", async (page, expected) => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ access_token: "page-token" }))
      .mockResolvedValueOnce(Response.json(page));
    expect(await new MetaClient(creds).getWhatsAppNumber(null)).toBe(expected);
    expect(fetchMock.mock.calls.every(([, init]) => init?.method === "GET")).toBe(true);
  });

  it.each([
    { id: "other", has_whatsapp_business_number: true, whatsapp_number: "+919876543210" },
    { id: "999", has_whatsapp_business_number: true, whatsapp_number: "123<script>" },
    { id: "999", has_whatsapp_business_number: true },
  ])("reports an incomplete Page answer as unreadable: %j", async (page) => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ access_token: "page-token" }))
      .mockResolvedValueOnce(Response.json(page));
    await expect(new MetaClient(creds).getWhatsAppNumber(null)).rejects.toThrow("WhatsApp Page number could not be read");
  });

  it("propagates search cancellation to the provider request", async () => {
    const controller = new AbortController();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, options) => {
      controller.abort();
      expect(options?.signal?.aborted).toBe(true);
      throw new DOMException("Cancelled", "AbortError");
    });
    await expect(new MetaClient(creds).searchGeoLocations("Jaipur", { signal: controller.signal })).rejects.toThrow("Cancelled");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("shares concurrent and subsequent lookups only within one client", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ access_token: "page-token" }));
    const client = new MetaClient(creds);
    expect(await Promise.all([client.getPageAccessToken(), client.getPageAccessToken(), client.getPageAccessToken()])).toEqual(["page-token", "page-token", "page-token"]);
    await client.getPageAccessToken();
    expect(fetchMock).toHaveBeenCalledOnce();
    await new MetaClient({ ...creds, pageId: "another-page" }).getPageAccessToken();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not cache failed token lookups", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({}))
      .mockResolvedValueOnce(Response.json({ access_token: "page-token" }));
    const client = new MetaClient(creds);
    await expect(client.getPageAccessToken()).rejects.toThrow("page access token");
    await expect(client.getPageAccessToken()).resolves.toBe("page-token");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("MetaClient.verifyCampaignActivation", () => {
  const campaign = { id: "camp_1", account_id: "123", status: "PAUSED" };
  const adSet = { id: "set_1", status: "ACTIVE", daily_budget: "25000", promoted_object: { page_id: "999" }, targeting: { geo_locations: { countries: ["IN"] } } };
  const ad = { id: "ad_1", status: "ACTIVE", adset_id: "set_1", creative: { id: "creative_1" } };
  const expected = { dailyBudgetRupees: 250, status: "paused", adSetIds: ["set_1"], adIds: ["ad_1"] };
  const mockDelivery = (campaignResponse: unknown, adSetResponse: unknown, adResponse: unknown = { data: [ad] }) => vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(new Response(JSON.stringify(campaignResponse)))
    .mockResolvedValueOnce(new Response(JSON.stringify(adSetResponse)))
    .mockResolvedValueOnce(new Response(JSON.stringify(adResponse)));

  it("verifies the total ad-set budget and bound Page using only timed GET requests", async () => {
    const fetchMock = mockDelivery(campaign, { data: [adSet, { ...adSet, id: "set_2" }] }, { data: [ad, { ...ad, id: "ad_2", adset_id: "set_2" }] });
    await new MetaClient(creds).verifyCampaignActivation("camp_1", { dailyBudgetRupees: 500, status: "paused", adSetIds: ["set_1", "set_2"], adIds: ["ad_1", "ad_2"] });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    for (const [, init] of fetchMock.mock.calls) {
      expect(init?.method).toBe("GET");
      expect(init?.signal).toBeInstanceOf(AbortSignal);
    }
  });

  it.each([
    ["all paused", [{ ...adSet, status: "PAUSED" }]],
    ["mixed", [adSet, { ...adSet, id: "set_2", status: "PAUSED" }]],
  ])("does not verify %s child delivery as ready", async (_label, adSets) => {
    mockDelivery(campaign, { data: adSets }, { data: adSets.map((adSet, index) => ({ ...ad, id: `ad_${index + 1}`, adset_id: adSet.id })) });
    await expect(new MetaClient(creds).verifyCampaignActivation("camp_1", {
      dailyBudgetRupees: adSets.length * 250, status: "paused", adSetIds: adSets.map(adSet => adSet.id), adIds: adSets.map((_adSet, index) => `ad_${index + 1}`),
    })).rejects.toBeInstanceOf(MetaError);
  });

  it("reviews paused children without treating them as active", async () => {
    mockDelivery(campaign, { data: [{ ...adSet, status: "PAUSED" }] }, { data: [{ ...ad, status: "PAUSED" }] });
    const snapshot = await new MetaClient(creds).readCampaignDelivery("camp_1", expected);
    expect(snapshot.adSets).toMatchObject([{ id: "set_1", status: "PAUSED", pageId: "999" }]);
    expect(snapshot.ads).toMatchObject([{ id: "ad_1", status: "PAUSED", adSetId: "set_1" }]);
  });

  it("rejects a paused intended ad even if its ad set is active", async () => {
    mockDelivery(campaign, { data: [adSet] }, { data: [{ ...ad, status: "PAUSED" }] });
    await expect(new MetaClient(creds).verifyCampaignActivation("camp_1", expected)).rejects.toThrow("paused");
  });

  it.each([
    ["added unrelated ad", { data: [ad, { ...ad, id: "ad_other" }] }],
    ["missing intended ad", { data: [] }],
    ["ad bound to another set", { data: [{ ...ad, adset_id: "set_other" }] }],
    ["incomplete ad page", { data: [ad], paging: { next: "https://graph.facebook.com/next" } }],
    ["ad missing creative", { data: [{ ...ad, creative: null }] }],
  ])("blocks %s before activation", async (_label, ads) => {
    mockDelivery(campaign, { data: [adSet] }, ads);
    await expect(new MetaClient(creds).verifyCampaignActivation("camp_1", expected)).rejects.toBeInstanceOf(MetaError);
  });

  it.each([
    ["foreign account", { ...campaign, account_id: "other" }, { data: [adSet] }],
    ["changed budget", campaign, { data: [{ ...adSet, daily_budget: "90000" }] }],
    ["changed Page", campaign, { data: [{ ...adSet, promoted_object: { page_id: "other" } }] }],
    ["incomplete ad sets", campaign, { data: [adSet], paging: { next: "https://graph.facebook.com/next" } }],
    ["lifetime budget", campaign, { data: [{ ...adSet, lifetime_budget: "100000" }] }],
    ["invalid budget", campaign, { data: [{ ...adSet, daily_budget: "unknown" }] }],
    ["missing targeting", campaign, { data: [{ ...adSet, targeting: null }] }],
  ])("blocks %s", async (_label, campaignResponse, adSetResponse) => {
    mockDelivery(campaignResponse, adSetResponse);
    await expect(new MetaClient(creds).verifyCampaignActivation("camp_1", expected))
      .rejects.toBeInstanceOf(MetaError);
  });
});

describe("campaign object binding", () => {
  it.each([false, true])("reads on-Facebook form leads (lead_grouped) over the all-leads aggregate, independent of action order (reverse=%s)", reverse => {
    const actions = [
      { action_type: "offsite_conversion.fb_pixel_lead", value: "99" },
      { action_type: "onsite_conversion.lead_grouped", value: "4" },
      { action_type: "lead", value: "5" },
    ];
    expect(decodeCampaignInsights({ data: [{ spend: "100.50", actions: reverse ? actions.reverse() : actions }] }, "instant_form"))
      .toMatchObject({ leads: 4, spend: 100.5, cpl: 25.125 });
  });

  it("falls back to the lead aggregate only when lead_grouped is absent, never substring matches", () => {
    expect(decodeCampaignInsights({ data: [{ actions: [{ action_type: "onsite_conversion.lead_grouped", value: "4" }] }] }, "instant_form").leads).toBe(4);
    expect(decodeCampaignInsights({ data: [{ actions: [{ action_type: "lead", value: "9" }] }] }, "instant_form").leads).toBe(9);
    expect(decodeCampaignInsights({ data: [{ actions: [{ action_type: "unrelated_lead_event", value: "99" }] }] }, "instant_form").leads).toBe(0);
  });

  it("does not reject fractional metrics for unrelated actions", () => {
    expect(decodeCampaignInsights({ data: [{ actions: [{ action_type: "unrelated", value: "1.25" }, { action_type: "lead", value: "7" }, { action_type: "onsite_conversion.lead_grouped", value: "0" }] }] }, "instant_form").leads).toBe(0);
  });

  it.each([
    {}, { data: null }, { data: [{}, {}] }, { data: [], paging: { next: "more" } },
    { data: [{ spend: "NaN" }] }, { data: [{ spend: "-1" }] }, { data: [{ spend: "" }] },
    { data: [{ impressions: "1.5" }] }, { data: [{ clicks: "9007199254740992" }] },
    { data: [{ actions: [{ action_type: "lead", value: "1.5" }] }] },
    { data: [{ date_start: "2026-09-20", date_stop: "2026-09-19" }] },
    { data: [{ actions: [{ action_type: "lead", value: "2" }, { action_type: "lead", value: "3" }] }] },
  ])("rejects malformed or ambiguous snapshots: %j", payload => {
    expect(() => decodeCampaignInsights(payload, "instant_form")).toThrow();
  });

  it("accepts explicit empty insights as no delivery", () => {
    expect(decodeCampaignInsights({ data: [] }, "whatsapp")).toMatchObject({ spend: 0, leads: 0, conversations: 0, cpl: null, costPerConversation: null });
  });

  it("rejects a malformed provider response after verified binding", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123" }))
      .mockResolvedValueOnce(Response.json({ data: [{ destination_type: "ON_AD", promoted_object: { page_id: "999" } }] }))
      .mockResolvedValueOnce(Response.json({}));
    await expect(new MetaClient(creds).getCampaignInsights("camp_1")).rejects.toThrow("incomplete or invalid");
  });

  it("counts WhatsApp conversation starts separately without summing overlapping messaging actions", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123" }))
      .mockResolvedValueOnce(Response.json({ data: [{ destination_type: "WHATSAPP", promoted_object: { page_id: "999" } }] }))
      .mockResolvedValueOnce(Response.json({ data: [{ spend: "150", actions: [
        { action_type: "onsite_conversion.messaging_conversation_started_7d", value: "3" },
        { action_type: "onsite_conversion.total_messaging_connection", value: "5" },
      ] }] }));
    expect(await new MetaClient(creds).getCampaignInsights("camp_1")).toMatchObject({ leads: 0, cpl: null, conversations: 3, costPerConversation: 50 });
  });

  it("requests an explicit Monday-to-today period for weekly spend protection", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123" }))
      .mockResolvedValueOnce(Response.json({ data: [{ promoted_object: { page_id: "999" } }] }))
      .mockResolvedValueOnce(Response.json({ data: [{ spend: "5", date_start: "2026-09-21", date_stop: "2026-09-27" }] }));
    await new MetaClient(creds).getCampaignInsights("camp_1", { weekly: true });
    expect(String(fetchMock.mock.calls[2][0])).toContain("date_preset=this_week_mon_today");
  });

  it("rejects a dated weekly report with no spend observation", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123" }))
      .mockResolvedValueOnce(Response.json({ data: [{ promoted_object: { page_id: "999" } }] }))
      .mockResolvedValueOnce(Response.json({ data: [{ date_start: "2026-09-21", date_stop: "2026-09-27" }] }));
    await expect(new MetaClient(creds).getCampaignInsights("camp_1", { weekly: true })).rejects.toThrow();
  });

  it.each(["delete", "insights"])("allows bound campaign %s after verification", async (operation) => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123" }))
      .mockResolvedValueOnce(Response.json({ data: [{ promoted_object: { page_id: "999" } }] }))
      .mockResolvedValueOnce(Response.json(operation === "delete" ? { success: true } : { data: [{ impressions: "10", clicks: "2", spend: "5" }] }));
    const client = new MetaClient(creds);
    if (operation === "delete") await client.deleteObject("camp_1");
    else expect(await client.getCampaignInsights("camp_1")).toMatchObject({ impressions: 10, clicks: 2, spend: 5 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2][1]?.method).toBe(operation === "delete" ? "DELETE" : "GET");
  });

  it.each(["pause", "delete", "insights"])("blocks %s for a forged account reference", async (operation) => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ id: "foreign", account_id: "456" }));
    const client = new MetaClient(creds);
    await expect(operation === "pause" ? client.updateCampaignStatus("foreign", "PAUSED")
      : operation === "delete" ? client.deleteObject("foreign") : client.getCampaignInsights("foreign"))
      .rejects.toThrow("connected ad account");
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][1]?.method).toBe("GET");
  });

  it.each([
    { data: [{ promoted_object: { page_id: "other" } }] },
    { data: [] },
    { data: [{ promoted_object: { page_id: "999" } }], paging: { next: "more" } },
  ])("blocks deletion when Page evidence is incomplete or foreign: %j", async (adSets) => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123" }))
      .mockResolvedValueOnce(Response.json(adSets));
    await expect(new MetaClient(creds).deleteObject("camp_1")).rejects.toThrow("Page binding");
    expect(fetchMock.mock.calls.every(([, init]) => init?.method === "GET")).toBe(true);
  });
});

describe("MetaClient on a campaign deleted in Meta (#721)", () => {
  it("says it was deleted and still refuses the write, reading only", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123" }))
      .mockResolvedValueOnce(Response.json({ data: [] }))
      .mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123", status: "DELETED", effective_status: "DELETED" }));
    await expect(new MetaClient(creds).deleteObject("camp_1")).rejects.toThrow("deleted in Meta");
    expect(fetchMock.mock.calls.every(([, init]) => init?.method === "GET")).toBe(true);
  });
});

describe("MetaClient.enforceCampaignSpendCap", () => {
  const bound = () => vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123" }))
    .mockResolvedValueOnce(Response.json({ data: [{ promoted_object: { page_id: "999" } }] }));
  it("sets and reads back a finite minor-unit cap without increasing a lower limit", async () => {
    const fetchMock = bound()
      .mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123", can_use_spend_cap: true, spend_cap: "0" }))
      .mockResolvedValueOnce(Response.json({ success: true }))
      .mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123", spend_cap: "677966" }));
    await new MetaClient(creds).enforceCampaignSpendCap("camp_1",677966);
    expect(String(fetchMock.mock.calls[3][1]?.body)).toContain("spend_cap=677966");
    expect(fetchMock.mock.calls[4][1]?.method).toBe("GET");
  });
  it("preserves an existing stricter cap", async () => {
    const fetchMock = bound()
      .mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123", can_use_spend_cap: true, spend_cap: "500000" }))
      .mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123", spend_cap: "500000" }));
    await new MetaClient(creds).enforceCampaignSpendCap("camp_1",677966);
    expect(fetchMock.mock.calls.every(([,options])=>options?.method==="GET")).toBe(true);
  });
  it("rejects unsupported caps and changed read-back without removing the limit", async () => {
    const fetchMock = bound().mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123", can_use_spend_cap: false }));
    await expect(new MetaClient(creds).enforceCampaignSpendCap("camp_1",677966)).rejects.toThrow("finite campaign spending limit");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
  it("rejects a provider read-back above the reserved media allowance", async () => {
    bound().mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123", can_use_spend_cap: true, spend_cap: "0" }))
      .mockResolvedValueOnce(Response.json({ success: true }))
      .mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123", spend_cap: "999999" }));
    await expect(new MetaClient(creds).enforceCampaignSpendCap("camp_1",677966)).rejects.toThrow("spending limit changed");
  });
});

describe("MetaClient.updateCampaignStatus", () => {
  it("does not bind campaigns containing a different Page", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ id: "set", status: "ACTIVE", daily_budget: "50000", promoted_object: { page_id: "other" } }] })));
    expect(await new MetaClient(creds).readBoundCampaign({ id: "campaign", account_id: "123", name: "Other Page", status: "PAUSED", objective: "OUTCOME_LEADS" })).toEqual({ skip: "other_page" });
  });

  it("reads a verified Page binding and ad-set budget for sync", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ id: "set", status: "ACTIVE", daily_budget: "50000", promoted_object: { page_id: "999" } }] })));
    expect(await new MetaClient(creds).readBoundCampaign({ id: "campaign", account_id: "123", name: "Our Page", status: "PAUSED", objective: "OUTCOME_LEADS" }))
      .toEqual({ dailyBudgetRupees: 500, adSetId: "set", destination: "unknown" });
    expect(fetchMock.mock.calls[0][1]?.method).toBe("GET");
  });

  it("POSTs the new status to the campaign node with the token", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ id: "camp_1", account_id: "123" }))
      .mockResolvedValueOnce(Response.json({ data: [{ promoted_object: { page_id: "999" } }] }))
      .mockResolvedValue(
        new Response(JSON.stringify({ success: true }), { status: 200 }),
      );

    const client = new MetaClient(creds);
    await client.updateCampaignStatus("camp_1", "PAUSED");

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [url, init] = fetchMock.mock.calls[2];
    expect(String(url)).toBe("https://graph.facebook.com/v27.0/camp_1");
    expect(init?.method).toBe("POST");
    const body = String(init?.body);
    expect(body).toContain("status=PAUSED");
    // #1649: the token is a Bearer header, never in the body.
    expect(body).not.toContain("access_token");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer tok");
  });

  it("resumes with ACTIVE", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ id: "camp_2", account_id: "123" }))
      .mockResolvedValueOnce(Response.json({ data: [{ promoted_object: { page_id: "999" } }] }))
      .mockResolvedValue(new Response("{}", { status: 200 }));
    await new MetaClient(creds).updateCampaignStatus("camp_2", "ACTIVE");
    expect(String(fetchMock.mock.calls[2][1]?.body)).toContain("status=ACTIVE");
  });

  it("throws a MetaError when Meta returns an error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ error: { message: "Invalid campaign" } }),
        { status: 400 },
      ),
    );
    await expect(
      new MetaClient(creds).updateCampaignStatus("bad", "PAUSED"),
    ).rejects.toBeInstanceOf(MetaError);
  });
});

describe("MetaClient.createLeadCampaign checkpoints", () => {
  it("rejects unsupported gender values in saved targeting and before provider mutation", async () => {
    expect(targetingInputSchema.safeParse({ gender: "invalid" }).success).toBe(false);
    expect(targetingInputSchema.safeParse({}).success).toBe(true);
    const fetchMock = vi.spyOn(globalThis, "fetch");
    await expect(new MetaClient(creds).createLeadCampaign({
      name: "Invalid gender", dailyBudgetRupees: 200, leadFormId: "form-1", link: "https://example.com", creatives: [],
      location: { countries: ["IN"] }, ageMin: 25, ageMax: 65, gender: "invalid" as "all",
    })).rejects.toThrow("gender demographic");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["all", "men", "women", undefined] as const)("maps gender %s across all age variants", async (gender) => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ id: "created-id" }));
    await new MetaClient(creds).createLeadCampaign({
      name: "Demographics", dailyBudgetRupees: 200, leadFormId: "form-1", link: "https://example.com", creatives: [],
      location: { countries: ["IN"] }, gender, variants: [{ ageMin: 25, ageMax: 39 }, { ageMin: 40, ageMax: 65 }],
    });
    const adsets = fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/adsets"));
    expect(adsets).toHaveLength(2);
    for (const [, init] of adsets) {
      const targeting = JSON.parse(new URLSearchParams(String(init?.body)).get("targeting")!);
      expect(targeting.genders).toEqual(gender === "men" ? [1] : gender === "women" ? [2] : undefined);
    }
  });

  // #735: a failure before the first ad set deletes the empty PAUSED campaign; after one, nothing is deleted.
  it.each([
    ["the first ad set is refused", "/adsets", true],
    ["an ad creative is refused after the ad set exists", "/adcreatives", false],
  ])("when %s, deletes the campaign: %s", async (_case, refusedEdge, deletes) => {
    const campaignId = (createTape[0].body as { id: string }).id;
    const refusal = cleanupRefusals.find((exchange) => exchange.path.endsWith("/adimages"))!;
    const calls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      calls.push(`${init?.method ?? "GET"} ${url.pathname.replace(/^\/v[\d.]+\//, "")}`);
      if (url.pathname.endsWith(refusedEdge)) return Response.json(refusal.body, { status: refusal.status });
      if (init?.method === "DELETE") return Response.json({ success: true });
      if (url.pathname.endsWith("/campaigns")) return Response.json({ id: campaignId });
      if (url.pathname.endsWith("/adimages")) return Response.json({ images: { bytes: { hash: "hash-1" } } });
      return Response.json({ id: `created-${calls.length}` });
    });
    const create = new MetaClient(creds).createLeadCampaign({
      name: "Rollback", dailyBudgetRupees: 200, leadFormId: "form-1", link: "https://example.com",
      creatives: [{ imageUrl: "https://example.com/ad.png", headline: "Offer", message: "Book" }],
      location: { countries: ["IN"] }, ageMin: 25, ageMax: 60,
    });
    if (deletes) {
      await expect(create).rejects.toBeInstanceOf(MetaCreateRolledBackError);
      expect(calls.filter((call) => call.startsWith("DELETE"))).toEqual([`DELETE ${campaignId}`]);
    } else {
      await expect(create).rejects.not.toBeInstanceOf(MetaCreateRolledBackError);
      expect(calls.some((call) => call.startsWith("DELETE"))).toBe(false);
    }
  });

  it("creates WhatsApp ads paused with the verified recipient and no form", async () => {
    const client = new MetaClient(creds);
    vi.spyOn(client, "getWhatsAppNumber").mockResolvedValue("+919876543210");
    vi.spyOn(client, "uploadAdImage").mockResolvedValue("image-hash");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ id: "created-id" }));
    await client.createLeadCampaign({ name: "WhatsApp", dailyBudgetRupees: 200, destination: "whatsapp", whatsappNumber: "+919876543210", whatsappNumberSource: "page", link: "https://example.com", creatives: [{ imageUrl: "https://example.com/ad.png", headline: "Offer", message: "Contact us" }], location: { countries: ["IN"] }, ageMin: 25, ageMax: 60 });
    const forms = fetchMock.mock.calls.map(([, init]) => new URLSearchParams(String(init?.body)));
    expect(forms[0].get("objective")).toBe("OUTCOME_ENGAGEMENT");
    expect(forms[1].get("destination_type")).toBe("WHATSAPP");
    expect(forms[1].get("optimization_goal")).toBe("CONVERSATIONS");
    expect(JSON.parse(forms[1].get("promoted_object")!)).toEqual({ page_id: "999", whatsapp_phone_number: "+919876543210" });
    const story = JSON.parse(forms[2].get("object_story_spec")!);
    expect(story.link_data.link).toBe("https://wa.me/919876543210");
    expect(story.link_data.call_to_action.value).not.toHaveProperty("lead_gen_form_id");
    expect(story.link_data).not.toHaveProperty("page_welcome_message");
    expect([forms[0], forms[1], forms[3]].every(form => form.get("status") === "PAUSED")).toBe(true);
  });

  it("sends the WhatsApp greeting as Meta's documented autofill page_welcome_message (#209)", async () => {
    const client = new MetaClient(creds);
    vi.spyOn(client, "getWhatsAppNumber").mockResolvedValue("+919876543210");
    vi.spyOn(client, "uploadAdImage").mockResolvedValue("image-hash");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ id: "created-id" }));
    const whatsappGreeting = { autofill: "Namaste! Mujhe jaankari chahiye.", greeting: "Namaste! Swagat hai." };
    await client.createLeadCampaign({ name: "WhatsApp", dailyBudgetRupees: 200, destination: "whatsapp", whatsappNumber: "+919876543210", whatsappNumberSource: "page", whatsappGreeting, link: "https://example.com", creatives: [{ imageUrl: "https://example.com/ad.png", headline: "Offer", message: "Contact us" }], location: { countries: ["IN"] }, ageMin: 25, ageMax: 60 });
    const story = JSON.parse(new URLSearchParams(String(fetchMock.mock.calls[2][1]?.body)).get("object_story_spec")!);
    // Shape from Meta's Click-to-WhatsApp guide, "Adding autofill message with a greeting message".
    expect(JSON.parse(story.link_data.page_welcome_message)).toEqual({
      type: "VISUAL_EDITOR", version: 2, landing_screen_type: "welcome_message", media_type: "text",
      text_format: { customer_action_type: "autofill_message", message: { autofill_message: { content: whatsappGreeting.autofill }, text: whatsappGreeting.greeting } },
    });
  });

  it.each([undefined, "+919876543211"])("blocks missing or changed WhatsApp recipient before mutation: %s", async (whatsappNumber) => {
    const client = new MetaClient(creds);
    vi.spyOn(client, "getWhatsAppNumber").mockResolvedValue("+919876543210");
    const fetchMock = vi.spyOn(globalThis, "fetch");
    await expect(client.createLeadCampaign({ name: "WhatsApp", dailyBudgetRupees: 200, destination: "whatsapp", whatsappNumber, link: "https://example.com", creatives: [], location: { countries: ["IN"] }, ageMin: 25, ageMax: 60 })).rejects.toThrow(/WhatsApp/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["missing", "unreadable"])("blocks a %s WhatsApp linkage at execution before mutation", async (outcome) => {
    const client = new MetaClient(creds);
    const lookup = vi.spyOn(client, "getWhatsAppNumber");
    if (outcome === "missing") lookup.mockResolvedValue(null);
    else lookup.mockRejectedValue(new MetaError("WhatsApp linkage unavailable"));
    const fetchMock = vi.spyOn(globalThis, "fetch");
    await expect(client.createLeadCampaign({ name: "WhatsApp", dailyBudgetRupees: 200, destination: "whatsapp", whatsappNumber: "+919876543210", link: "https://example.com", creatives: [], location: { countries: ["IN"] }, ageMin: 25, ageMax: 60 })).rejects.toThrow(/WhatsApp/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    { location: { cities: [{ key: "city-1", radius: 5, distance_unit: "kilometer" }] }, ageMin: 25, ageMax: 55 },
    { location: { countries: ["IN"] }, ageMin: 55, ageMax: 25 },
    { location: { countries: ["IN"] } },
    { location: { countries: ["IN"] }, ageMin: 25, ageMax: 55, variants: [{ ageMin: 30, ageMax: 20 }] },
  ])("rejects invalid radii and age ranges before mutations: %j", async (targeting) => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    await expect(new MetaClient(creds).createLeadCampaign({ name: "Invalid targeting", dailyBudgetRupees: 200, leadFormId: "form-1", link: "https://example.com", creatives: [], ...targeting })).rejects.toBeInstanceOf(MetaError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("preserves interests and excluded geography across both age variants", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      // #741's service-area read: Meta knows no fake place, so no exclusions are added.
      .mockResolvedValueOnce(Response.json({ data: { cities: {}, regions: {} } }))
      .mockResolvedValueOnce(Response.json({ id: "campaign-1" }))
      .mockResolvedValueOnce(Response.json({ id: "adset-1" }))
      .mockResolvedValueOnce(Response.json({ id: "adset-2" }));
    const interests = [{ id: "12345", name: "Solar energy" }];
    await new MetaClient(creds).createLeadCampaign({
      name: "Audience bands", dailyBudgetRupees: 200, leadFormId: "form-1", link: "https://example.com", creatives: [],
      location: { regions: [{ key: "region-1" }] }, excludedLocation: { cities: [{ key: "city-2", radius: 20, distance_unit: "kilometer" }] }, interests,
      variants: [{ ageMin: 25, ageMax: 39 }, { ageMin: 40, ageMax: 65 }],
    });
    const calls = fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/adsets"));
    expect(calls).toHaveLength(2);
    const payloads = calls.map(([, init]) => JSON.parse(new URLSearchParams(String(init?.body)).get("targeting")!));
    // #334: Advantage+ audience; each band becomes an age suggestion, the hard limits stay 25–65.
    expect(payloads.map((payload) => [payload.age_min, payload.age_max, payload.age_range])).toEqual([[25, 65, [25, 39]], [25, 65, [40, 65]]]);
    for (const payload of payloads) expect(payload).toMatchObject({ flexible_spec: [{ interests }], excluded_geo_locations: { cities: [{ key: "city-2", radius: 20 }] }, targeting_automation: { advantage_audience: 1 } });
  });
  it("does not add a radius to city-only locations in any ad set", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ id: "created-id" }));
    await new MetaClient(creds).createLeadCampaign({
      name: "City coverage", dailyBudgetRupees: 200, leadFormId: "form-1", link: "https://example.com", creatives: [],
      location: { cities: [{ key: "city-1" }] }, excludedLocation: { cities: [{ key: "city-2" }] },
      variants: [{ ageMin: 25, ageMax: 39 }, { ageMin: 40, ageMax: 65 }],
    });
    const adsets = fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/adsets"));
    expect(adsets).toHaveLength(2);
    for (const [, init] of adsets) {
      const targeting = JSON.parse(new URLSearchParams(String(init?.body)).get("targeting")!);
      expect(targeting.geo_locations.cities).toEqual([{ key: "city-1" }]);
      expect(targeting.excluded_geo_locations.cities).toEqual([{ key: "city-2" }]);
    }
  });
  it("rejects missing geography before any provider mutation", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    await expect(new MetaClient(creds).createLeadCampaign({
      name: "Missing audience", dailyBudgetRupees: 200, leadFormId: "form-1",
      link: "https://example.com", creatives: [],
    })).rejects.toThrow("resolved campaign location");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports each external mutation as soon as it returns", async () => {
    const responses = [
      new Response(JSON.stringify({ data: { cities: {} } }), { status: 200 }),
      new Response(JSON.stringify({ id: "campaign-1" }), { status: 200 }),
      new Response(new Uint8Array([1, 2, 3]), { status: 200 }),
      new Response(JSON.stringify({ images: { uploaded: { hash: "image-hash-1" } } }), { status: 200 }),
      new Response(JSON.stringify({ id: "adset-1" }), { status: 200 }),
      new Response(JSON.stringify({ id: "creative-1" }), { status: 200 }),
      new Response(JSON.stringify({ id: "ad-1" }), { status: 200 }),
    ];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      const response = responses.shift();
      if (!response) throw new Error("unexpected fetch");
      return response;
    });
    const checkpoints: string[] = [];

    const result = await new MetaClient(creds).createLeadCampaign({
      name: "Checkpoint test",
      dailyBudgetRupees: 200,
      leadFormId: "form-1",
      link: "https://example.com",
      location: { cities: [{ key: "city-1", radius: 25, distance_unit: "kilometer" }] },
      ageMin: 28,
      ageMax: 58,
      interests: [{ id: "12345", name: "Solar energy" }],
      creatives: [{ imageUrl: "https://example.com/image.png", headline: "Headline", message: "Message", description: "Discuss your rooftop plans." }],
      onCheckpoint: (checkpoint) => {
        checkpoints.push(`${checkpoint.phase}:${checkpoint.externalId}`);
      },
    });

    expect(result).toMatchObject({ campaignId: "campaign-1", adSetId: "adset-1", adIds: ["ad-1"] });
    const creativeCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/adcreatives"));
    const story = JSON.parse(new URLSearchParams(String(creativeCall?.[1]?.body)).get("object_story_spec")!);
    expect(story.link_data.description).toBe("Discuss your rooftop plans.");
    const adsetCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/adsets"));
    const payload = new URLSearchParams(String(adsetCall?.[1]?.body));
    expect(JSON.parse(payload.get("targeting")!)).toEqual({
      geo_locations: { cities: [{ key: "city-1", radius: 25, distance_unit: "kilometer" }], location_types: ["home", "recent"] },
      age_min: 25, age_max: 65, age_range: [28, 58],
      flexible_spec: [{ interests: [{ id: "12345", name: "Solar energy" }] }],
      targeting_automation: { advantage_audience: 1 },
      publisher_platforms: ["facebook", "instagram", "messenger"],
    });
    expect(checkpoints).toEqual([
      "campaign:campaign-1",
      "creative:image-hash-1",
      "adset:adset-1",
      "creative:creative-1",
      "ad:ad-1",
    ]);
  });
});

describe("friendlyMetaError", () => {
  it("resolves only exact provider-backed interests, not invented or loosely related matches", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ data: [{ id: "12345", name: "Solar energy" }] }))
      .mockResolvedValueOnce(Response.json({ data: [{ id: "54321", name: "Unrelated" }] }))
      .mockResolvedValueOnce(Response.json({ data: [{ id: "12345", current_status: "NORMAL" }] }));
    await expect(new MetaClient(creds).resolveAudienceInterests(["Solar energy", "Home improvements"]))
      .resolves.toEqual({ interests: [{ id: "12345", name: "Solar energy" }], unresolved: ["Home improvements"] });
    expect(fetchMock.mock.calls.every(([, init]) => init?.method === "GET")).toBe(true);
  });
  it.each(["DEPRECATING", "NON-DELIVERABLE", "UNKNOWN"])("blocks a catalog interest with status %s", async (current_status) => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ data: [{ id: "12345", name: "Solar energy" }] }))
      .mockResolvedValueOnce(Response.json({ data: [{ id: "12345", current_status }] }));
    await expect(new MetaClient(creds).resolveAudienceInterests(["Solar energy"]))
      .resolves.toEqual({ interests: [], unresolved: ["Solar energy"] });
  });
  it("hides localized CTA validation text", () => {
    expect(
      friendlyMetaError(
        new MetaError("इस CTA प्रकार के लिए अमान्य मान फ़ील्ड lead_gen_form_id: BOOK_NOW."),
      ),
    ).toContain("Meta rejected the ad call-to-action");
  });

  it("gives reconnect guidance for token and permission failures", () => {
    expect(friendlyMetaError(new MetaError("Invalid OAuth access token"))).toContain(
      "Reconnect the ad account",
    );
  });

  it("uses a safe fallback for unknown provider errors", () => {
    expect(friendlyMetaError(new Error("opaque provider detail"), "Try again later.")).toBe(
      "Try again later.",
    );
  });

  it.each(["bid_strategy is incompatible with daily_budget", "Invalid bidding strategy"])("distinguishes bidding configuration from budget amounts: %s", (message) => {
    expect(friendlyMetaError(new MetaError(message))).toContain("Meta rejected the bidding strategy.");
  });

  it("distinguishes billing events from budget amounts", () => {
    expect(friendlyMetaError(new MetaError("billing_event is invalid for this daily_budget"))).toContain("Meta rejected the billing event");
  });

  it("retains budget guidance for budget validation failures", () => {
    expect(friendlyMetaError(new MetaError("daily_budget is below the minimum"))).toBe(
      "Meta rejected the budget settings. Check the daily budget and try again.",
    );
  });
});

describe("MetaClient input boundaries", () => {
  it.each(["http://localhost./image.png", "http://[::ffff:7f00:1]/image.png"])(
    "rejects private media without fetching or uploading: %s", async (url) => {
      const fetchMock = vi.spyOn(globalThis, "fetch");
      await expect(new MetaClient(creds).uploadAdImage(url)).rejects.toBeInstanceOf(MetaError);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("rejects oversized media before uploading to Meta", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("image", {
      headers: { "content-length": "999999999" },
    }));
    await expect(new MetaClient(creds).uploadAdImage("https://example.com/image.png")).rejects.toThrow("too large");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("rejects malformed creative image URLs before fetch", async () => {
    const client = new MetaClient(creds);
    await expect(client.uploadAdImage("not-a-url")).rejects.toMatchObject({
      name: "MetaError",
      message: "Creative image URL is invalid.",
    });
  });
});
