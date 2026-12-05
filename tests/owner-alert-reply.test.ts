import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { alertCommand, inboundTexts, replyChoice } from "@/lib/alerts/owner-alerts";
import { replyConfirmation, resultsText } from "@/lib/alerts/reply-text";
import { sendText } from "@/lib/alerts/sender";

const env = vi.hoisted(() => ({ META_APP_SECRET: "app-secret", WHATSAPP_WEBHOOK_VERIFY_TOKEN: "v", ALERTS_WHATSAPP: "+91 98000 00000" }));
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/env", () => ({ getEnv: () => env }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));

const delivery = (messages: unknown[]) => ({
  object: "whatsapp_business_account",
  entry: [{ id: "WABA", changes: [{ field: "messages", value: {
    messaging_product: "whatsapp", metadata: { display_phone_number: "919800000000", phone_number_id: "PID" }, messages,
  } }] }],
});
const reply = (body: string, context?: unknown) => ({ from: "919811112222", id: "wamid.in", type: "text", text: { body }, ...(context ? { context } : {}) });
const post = (body: unknown) => {
  const raw = JSON.stringify(body);
  const signature = `sha256=${createHmac("sha256", env.META_APP_SECRET).update(raw).digest("hex")}`;
  return new Request("http://localhost/api/whatsapp/webhook", { method: "POST", body: raw, headers: { "x-hub-signature-256": signature } });
};

beforeEach(() => {
  rpc.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("owner replies to a lead alert (#2908)", () => {
  it("reads only a bare 1 or 2 as an answer", () => {
    expect(replyChoice(" 1 ")).toBe("real");
    expect(replyChoice("2.")).toBe("not_real");
    for (const text of ["12", "yes", "1 call me", "0", ""]) expect(replyChoice(text)).toBeNull();
  });

  it("carries the quoted alert's message id", () => {
    const body = delivery([reply("1", { from: "919800000000", id: "wamid.alert" }), reply("1")]);
    expect(inboundTexts(body, env.ALERTS_WHATSAPP)).toEqual([
      { from: "+919811112222", text: "1", replyTo: "wamid.alert" },
      { from: "+919811112222", text: "1" },
    ]);
  });

  it("marks the quoted lead through the service function and confirms in the open window", async () => {
    vi.stubEnv("OWNER_ALERTS_ENABLED", "true");
    vi.stubEnv("ALERTS_WHATSAPP_PHONE_ID", "123456");
    vi.stubEnv("ALERTS_WHATSAPP_TOKEN", "tok");
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    rpc.mockResolvedValue({ data: "marked_real", error: null });
    const { POST } = await import("@/app/api/whatsapp/webhook/route");
    expect((await POST(post(delivery([reply("1", { id: "wamid.alert" })])))).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("owner_alert_reply", { p_phone: "+919811112222", p_reply_to: "wamid.alert", p_choice: "real" });
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(sent).toMatchObject({ type: "text", to: "919811112222", context: { message_id: "wamid.alert" } });
    expect(sent.text.body).toBe(replyConfirmation("marked_real"));
  });

  it("#3308: confirms in the owner's saved language", async () => {
    vi.stubEnv("OWNER_ALERTS_ENABLED", "true");
    vi.stubEnv("ALERTS_WHATSAPP_PHONE_ID", "123456");
    vi.stubEnv("ALERTS_WHATSAPP_TOKEN", "tok");
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    rpc.mockResolvedValueOnce({ data: "marked_not_real", error: null }).mockResolvedValueOnce({ data: { language: "hi" }, error: null });
    const { POST } = await import("@/app/api/whatsapp/webhook/route");
    expect((await POST(post(delivery([reply("2", { id: "wamid.alert" })])))).status).toBe(200);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).text.body).toBe(replyConfirmation("marked_not_real", "hi"));
  });

  it("does nothing for a 1 that quotes no alert, and sends nothing for an ignored reply", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    rpc.mockResolvedValue({ data: "ignored", error: null });
    const { POST } = await import("@/app/api/whatsapp/webhook/route");
    expect((await POST(post(delivery([reply("1")])))).status).toBe(200);
    expect((await POST(post(delivery([reply("2", { id: "wamid.other" })])))).status).toBe(200);
    // The bare 1 only looks the sender up for the help reply (#3251); "ignored" names no language, so nothing is sent.
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["owner_alert_results", "owner_alert_reply"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks Meta to retry when the answer can't be recorded", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "57014" } });
    const { POST } = await import("@/app/api/whatsapp/webhook/route");
    expect((await POST(post(delivery([reply("1", { id: "wamid.alert" })])))).status).toBe(503);
  });

  it("a failed confirmation text does not fail the delivery", async () => {
    vi.stubEnv("OWNER_ALERTS_ENABLED", "true");
    vi.stubEnv("ALERTS_WHATSAPP_PHONE_ID", "123456");
    vi.stubEnv("ALERTS_WHATSAPP_TOKEN", "tok");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    rpc.mockResolvedValue({ data: "marked_not_real", error: null });
    const { POST } = await import("@/app/api/whatsapp/webhook/route");
    expect((await POST(post(delivery([reply("2", { id: "wamid.alert" })])))).status).toBe(200);
  });

  it("sendText throws on a refused send", async () => {
    const refused = vi.fn().mockResolvedValue(new Response("{}", { status: 400 }));
    await expect(sendText({ phoneNumberId: "1", token: "t" }, { to: "+911", text: "hi" }, refused)).rejects.toThrow();
  });

  it("#2908: 'results' replies with the last 7 days from stored enquiries, no reply to an unknown number", async () => {
    expect(alertCommand(" Results! ")).toEqual({ kind: "results" });
    expect(alertCommand("नतीजे")).toEqual({ kind: "results" });
    expect(alertCommand("results please")).toBeNull();
    vi.stubEnv("OWNER_ALERTS_ENABLED", "true");
    vi.stubEnv("ALERTS_WHATSAPP_PHONE_ID", "123456");
    vi.stubEnv("ALERTS_WHATSAPP_TOKEN", "tok");
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    rpc.mockResolvedValueOnce({ data: { language: "en", total: 5, real: 3, booked: 1 }, error: null });
    const { POST } = await import("@/app/api/whatsapp/webhook/route");
    expect((await POST(post(delivery([reply("results")])))).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("owner_alert_results", { p_phone: "+919811112222" });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).text.body).toBe("Last 7 days: 5 enquiries, 3 real, 1 booked or customer. Full details are in AdBrain.");
    rpc.mockResolvedValueOnce({ data: null, error: null });
    expect((await POST(post(delivery([reply("results")])))).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    rpc.mockResolvedValueOnce({ data: null, error: { code: "57014" } });
    expect((await POST(post(delivery([reply("results")])))).status).toBe(503);
  });

  it("words the week in Hindi and refuses malformed counts", () => {
    expect(resultsText({ language: "hi", total: 0, real: 0, booked: 0 })).toContain("कोई पूछताछ");
    expect(resultsText({ language: "en", total: 1, real: 0, booked: 0 })).toContain("1 enquiry,");
    expect(resultsText({ language: "en", total: -1, real: 0, booked: 0 })).toBeNull();
    expect(resultsText(null)).toBeNull();
  });

  it("adds spend, chats, real enquiries and cost per real once the ads have spent (#2967)", () => {
    const week = { language: "en", total: 3, real: 1, booked: 0 } as const;
    expect(resultsText({ ...week, spend: 1200, chats: 9, real_all: 2 })).toBe("Last 7 days: 3 enquiries, 1 real, 0 booked or customer. Ads so far: ₹1,200 spent, 9 chats, 2 real enquiries (₹600 each). Full details are in AdBrain.");
    expect(resultsText({ ...week, spend: 80, chats: 1, real_all: 0 })).toContain("Ads so far: ₹80 spent, 1 chat, 0 real enquiries.");
    expect(resultsText({ language: "hi", total: 0, real: 0, booked: 0, spend: 500, chats: 2, real_all: 1 })).toContain("अब तक विज्ञापन: ₹500 खर्च, 2 चैट, 1 असली पूछताछ (₹500 प्रति असली)।");
    expect(resultsText({ ...week, spend: 0, chats: 0, real_all: 0 })).not.toContain("Ads so far");
    expect(resultsText({ ...week, spend: -5, chats: 1, real_all: 1 })).not.toContain("Ads so far");
    expect(resultsText(week)).toBe("Last 7 days: 3 enquiries, 1 real, 0 booked or customer. Full details are in AdBrain.");
  });

  it("owner_alert_results never picks a tenant when one phone is verified for several businesses", () => {
    const sql = readFileSync("db/migrations/20261205_owner_alert_reply.sql", "utf8");
    const fn = sql.slice(sql.indexOf("function public.owner_alert_results"));
    expect(fn).toMatch(/count\(\*\) as matches/);
    expect(fn).toMatch(/if prefs\.matches <> 1 then return null/);
    expect(fn).not.toMatch(/limit 1/);
  });
});
