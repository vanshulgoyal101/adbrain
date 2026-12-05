import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { alertCommand, replyChoice } from "@/lib/alerts/owner-alerts";
import { helpText } from "@/lib/alerts/reply-text";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

const env = vi.hoisted(() => ({ META_APP_SECRET: "app-secret", WHATSAPP_WEBHOOK_VERIFY_TOKEN: "v", ALERTS_WHATSAPP: "+91 98000 00000" }));
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/env", () => ({ getEnv: () => env }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));

// #3251: what owners really type, in both languages.
describe("owner command parser (#3251)", () => {
  it.each([
    ["1", "real"], ["2", "not_real"], [" 1 ", "real"], ["2.", "not_real"], ["१", "real"], ["२", "not_real"],
    ["  १  ", "real"], ["1️⃣", "real"], ["2️⃣", "not_real"], ["1 👍", "real"], ["२!", "not_real"],
    ["3", null], ["12", null], ["haan", null], ["१२", null], ["", null],
  ])("reply %j → %s", (text, expected) => expect(replyChoice(text)).toBe(expected));

  it.each([
    ["results", "results"], ["RESULTS", "results"], ["  Results!  ", "results"], ["result", "results"], ["report", "results"], ["Report 📊", "results"],
    ["नतीजे", "results"], ["नतीजा", "results"], ["नतीज़े", "results"], ["रिपोर्ट", "results"], ["रिज़ल्ट", "results"], ["रिजल्ट", "results"],
    ["rizalt", "results"], ["Natije", "results"], ["nateeje", "results"], ["नतीजे  ?", "results"],
    ["stop", "stop"], ["STOP.", "stop"], ["बंद", "stop"], ["बन्द", "stop"], ["band", "stop"], ["  stop  🙏", "stop"],
    ["results please", null], ["नतीजे बताओ", null], ["hello", null], ["नमस्ते", null], ["stop sending", null],
  ])("command %j → %s", (text, kind) => expect(alertCommand(text)?.kind ?? null).toBe(kind));

  it("START takes the code in any case and spacing, and nothing else", () => {
    expect(alertCommand("start  a1b2c3d4e5")).toEqual({ kind: "start", code: "A1B2C3D4E5" });
    expect(alertCommand(" START A1B2C3D4E5 ✅")).toEqual({ kind: "start", code: "A1B2C3D4E5" });
    expect(alertCommand("start a1b2")).toBeNull();
  });
});

describe("help reply to anything else (#3251)", () => {
  const delivery = (text: string) => ({
    object: "whatsapp_business_account",
    entry: [{ id: "W", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { display_phone_number: "919800000000", phone_number_id: "P" },
      messages: [{ from: "919811112222", id: "wamid.in", type: "text", text: { body: text } }] } }] }],
  });
  const post = (body: unknown) => {
    const raw = JSON.stringify(body);
    return new Request("http://localhost/api/whatsapp/webhook", { method: "POST", body: raw, headers: { "x-hub-signature-256": `sha256=${createHmac("sha256", env.META_APP_SECRET).update(raw).digest("hex")}` } });
  };
  const sent = vi.fn();
  beforeEach(() => {
    rpc.mockReset();
    sent.mockReset().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.unstubAllEnvs();
    vi.stubEnv("OWNER_ALERTS_ENABLED", "true");
    vi.stubEnv("ALERTS_WHATSAPP_PHONE_ID", "123456");
    vi.stubEnv("ALERTS_WHATSAPP_TOKEN", "tok");
    vi.stubGlobal("fetch", sent);
  });

  it.each([["en", en.alerts.help], ["hi", hi.alerts.help]] as const)("a verified %s owner gets one help line, in their language", async (language, text) => {
    rpc.mockResolvedValueOnce({ data: { language, total: 0, real: 0, booked: 0 }, error: null });
    const { POST } = await import("@/app/api/whatsapp/webhook/route");
    expect((await POST(post(delivery("kya haal hai")))).status).toBe(200);
    expect(sent).toHaveBeenCalledOnce();
    expect(JSON.parse(String(sent.mock.calls[0][1].body)).text.body).toBe(text);
    expect(helpText(language)).toBe(text);
  });

  it("help names the words that work, in each language", () => {
    expect(en.alerts.help).toMatch(/RESULTS/);
    expect(en.alerts.help).toMatch(/STOP/);
    expect(hi.alerts.help).toContain("नतीजे");
    expect(hi.alerts.help).toContain("बंद");
  });

  it("a number that is not a verified owner gets silence, and a failed lookup does not retry the delivery", async () => {
    const { POST } = await import("@/app/api/whatsapp/webhook/route");
    rpc.mockResolvedValueOnce({ data: null, error: null });
    expect((await POST(post(delivery("hello")))).status).toBe(200);
    rpc.mockResolvedValueOnce({ data: null, error: { code: "57014" } });
    expect((await POST(post(delivery("hello")))).status).toBe(200);
    expect(sent).not.toHaveBeenCalled();
  });

  it("a command still goes to its own action, never to help", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    const { POST } = await import("@/app/api/whatsapp/webhook/route");
    await POST(post(delivery("१२")));
    await POST(post(delivery("बंद")));
    expect(rpc).toHaveBeenCalledWith("owner_alert_stop", { p_phone: "+919811112222" });
  });
});
