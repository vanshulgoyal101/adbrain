import { writeFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import cad from "./fixtures/planner/groq-currency-cad.json";
import usd from "./fixtures/planner/groq-currency-usd.json";
import { PLANNER_PROMPT_VERSION } from "@/lib/campaign/planner";

// #3510: a plan for a CAD and a USD ad account through the real route and real runPlanner, replaying Groq's real reply to
// this exact prompt (recorded free, no Meta call). Only the LLM transport, auth, rate limit and data reads are stubbed.
const mocks = vi.hoisted(() => ({ currency: "CAD", complete: vi.fn(), meta: vi.fn(), inserted: vi.fn(), prompts: [] as unknown[] }));

const business = {
  id: "816aaafb-7ebc-4ad7-bbda-001beff172f8", name: "Cedar Ridge Chiropractic", vertical: "chiropractic clinic",
  description: "Chiropractic care in the Toronto area.", target_audience: null,
  locations: ["Toronto, Ontario", "Mississauga", "Brampton"], offers: ["CA$49 new-patient exam"], website: "https://cedarridgechiro.com",
};
const creativeId = "e3d165a9-bbf8-47f7-8c61-e69dbb8ee3d1";
// #2688: website plans are internal-only, so this is a confirmed team account.
const teamUser = { id: "user-1", email: "team@adbrain.vanshul.com", email_confirmed_at: "2026-10-01T00:00:00Z" };

vi.mock("@/lib/llm", async (importOriginal) => ({ ...await importOriginal<typeof import("@/lib/llm")>(), complete: mocks.complete }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: teamUser } }) },
    from: () => ({
      select: () => ({ eq: () => ({ eq: () => ({ gt: async () => ({ data: [], error: null }) }) }) }),
      insert: (row: Record<string, unknown>) => (mocks.inserted(row), {
        select: () => ({ single: async () => ({ data: { id: "d123d123-d123-4123-8123-d123d123d123", ...row }, error: null }) }),
      }),
    }),
  }),
}));
vi.mock("@/lib/security/rate-limit", () => ({ rateLimitResponse: async () => null }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/llm/persist", () => ({ configuredMonthlyTokenLimit: () => 1_000_000, monthlyTokenUsage: async () => 0, persistLLMUsage: vi.fn() }));
vi.mock("@/lib/supabase/queries", () => ({
  getPrimaryBusiness: async () => business,
  getApprovedCreatives: async () => [{ id: creativeId, angle: "value", headline: "Your Spine, Back in Line", image_url: "https://example.com/ad.png",
    primary_text: "A CA$49 new-patient exam. Book on our website.", cta: "Book Now" }],
  getActiveInstructionsText: async () => "",
  getPerformanceContext: async () => "",
}));
vi.mock("@/lib/meta/connection-access", () => ({
  ConnectionAccessError: class ConnectionAccessError extends Error { code = "UNAVAILABLE"; },
  requireOwnedBusiness: async () => ({ businessId: business.id, userId: "user-1" }),
  getConnectionStatus: async () => ({ selected: { currency: mocks.currency } }),
  withMetaConnection: mocks.meta,
}));

const goal = "Get more people to book a new-patient exam on our website";
const answers = [{ questionId: "budget", topic: "budget", question: "What daily budget would you like to start with?", answer: "Not sure, you suggest one" }];
type Recorded = { promptVersion: string; model: string; turns: { messages: unknown; text: string }[] };
async function plan() {
  const { POST } = await import("@/app/api/campaigns/plan/route");
  const response = await POST(new Request("http://localhost/api/campaigns/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ goal, destination: "website", answers }) }));
  return { status: response.status, body: await response.json() };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.prompts.length = 0;
  const meta = new Proxy({}, { get: (_target, name: string) => {
    if (name !== "resolveAudienceInterests") throw new Error(`unexpected Meta read: ${name}`);
    return async (names: string[]) => ({ interests: names.map((interestName, index) => ({ id: `600${index}`, name: interestName })), unresolved: [] });
  } });
  mocks.meta.mockImplementation(async (_actor: unknown, _options: unknown, run: (client: unknown, connection: unknown) => unknown) => run(meta, {}));
});

// One recorded business serves both: the ad account decides the currency, not the Brand.
describe.each([["CAD", cad], ["USD", usd]] as [string, Recorded][])("core: a %s ad account's plan with Groq's real reply (#3510)", (currency, recorded) => {
  it(`states ${currency} and its floor in the prompt, and suggests at least 10 ${currency} a day`, async () => {
    mocks.currency = currency;
    mocks.complete.mockImplementation(async (messages: unknown) => {
      mocks.prompts.push(structuredClone(messages));
      return { text: recorded.turns[0].text, provider: "groq", model: recorded.model, usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 } };
    });
    const { status, body: result } = await plan();
    if (process.env.CAPTURE_PLANNER_PROMPT) writeFileSync(`${process.env.CAPTURE_PLANNER_PROMPT}-${currency}.json`, JSON.stringify(mocks.prompts[0]));
    expect(recorded.promptVersion).toBe(PLANNER_PROMPT_VERSION);
    expect(mocks.prompts[0], `planner prompt changed: re-record tests/core/fixtures/planner/groq-currency-${currency.toLowerCase()}.json`).toEqual(recorded.turns[0].messages);
    const prompt = JSON.stringify(mocks.prompts[0]);
    expect(prompt).toContain(`CURRENCY: ${currency}.`);
    expect(prompt).not.toMatch(/₹|INR/);
    expect(status).toBe(200);
    expect(result.ready).toBe(true);
    expect(result.draft.input.dailyBudgetRupees).toBeGreaterThanOrEqual(10);
  });
});
