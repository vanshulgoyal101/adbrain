import { beforeEach, describe, expect, it, vi } from "vitest";
import { AllLLMProvidersFailedError, LLMError, NoLLMKeysError } from "@/lib/llm/types";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  rateLimitResponse: vi.fn(),
  getPrimaryBusiness: vi.fn(),
  getApprovedCreatives: vi.fn(),
  getActiveInstructionsText: vi.fn(),
  getPerformanceContext: vi.fn(),
  runPlanner: vi.fn(),
  requireOwnedBusiness: vi.fn(),
  withMetaConnection: vi.fn(),
  createLeadCampaign: vi.fn(),
  tokenLimit: vi.fn(), usage: vi.fn(), persist: vi.fn(),
  friendlyMetaError: vi.fn(),
  inserted: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: mocks.getUser },
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            gt: async () => ({ data: [], error: null }),
          }),
        }),
      }),
      insert: (row: unknown) => (mocks.inserted(row), {
        select: () => ({
          single: async () => ({
            data: {
              id: "d123d123-d123-4123-8123-d123d123d123",
              business_id: business.id,
              owner_id: "user-1",
              version: 1,
              input: {
                businessId: business.id,
                name: "Guided leads",
                goal: "Generate qualified leads",
                mode: "guided",
                creativeIds: [creativeId],
                dailyBudgetRupees: 500,
                leadFormId: "form-1",
                targeting: { location: { mode: "manual", included: [{ key: "jaipur", name: "Jaipur", type: "city" }], excluded: [] }, age: { mode: "manual", min: 25, max: 55 } },
                abTest: false,
              },
              expires_at: "2099-09-14T10:00:00.000Z",
              created_at: "2026-09-07T10:00:00.000Z",
              updated_at: "2026-09-07T10:00:00.000Z",
            },
            error: null,
          }),
        }),
      }),
    }),
  }),
}));
vi.mock("@/lib/security/rate-limit", () => ({ rateLimitResponse: mocks.rateLimitResponse }));
vi.mock("@/lib/llm/persist", () => ({ configuredMonthlyTokenLimit: mocks.tokenLimit, monthlyTokenUsage: mocks.usage, persistLLMUsage: mocks.persist }));
vi.mock("@/lib/supabase/queries", () => ({
  getPrimaryBusiness: mocks.getPrimaryBusiness,
  getApprovedCreatives: mocks.getApprovedCreatives,
  getActiveInstructionsText: mocks.getActiveInstructionsText,
  getPerformanceContext: mocks.getPerformanceContext,
}));
vi.mock("@/lib/campaign/planner", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/campaign/planner")>(),
  formatAnswers: (answers: unknown[]) => JSON.stringify(answers),
  runPlanner: mocks.runPlanner,
  PLANNER_PROMPT_VERSION: "campaign-planner-v2",
}));
vi.mock("@/lib/meta/connection-access", () => ({
  ConnectionAccessError: class ConnectionAccessError extends Error {
    code = "UNAVAILABLE";
  },
  requireOwnedBusiness: mocks.requireOwnedBusiness,
  withMetaConnection: mocks.withMetaConnection,
}));
vi.mock("@/lib/meta/client", () => ({
  friendlyMetaError: mocks.friendlyMetaError,
}));

const business = {
  id: "b123b123-b123-4123-8123-b123b123b123",
  name: "Test Business",
  vertical: "local business",
  description: null,
  target_audience: null,
  locations: ["Jaipur"],
  offers: [],
  website: null,
};
const creativeId = "c123c123-c123-4123-8123-c123c123c123";

function post(): Request {
  return new Request("http://localhost/api/campaigns/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ goal: "Generate qualified leads" }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.friendlyMetaError.mockImplementation((_error: unknown, fallback: string) => fallback);
  mocks.tokenLimit.mockReturnValue(1000);
  mocks.usage.mockResolvedValue(0);
  mocks.getUser.mockResolvedValue({ data: { user: { id: "user-1" } } });
  mocks.rateLimitResponse.mockResolvedValue(null);
  mocks.getPrimaryBusiness.mockResolvedValue(business);
  mocks.getApprovedCreatives.mockResolvedValue([{
    id: creativeId,
    angle: "local",
    headline: "Local help",
    image_url: "https://example.com/ad.png",
    primary_text: "Message",
    cta: "Learn More",
  }]);
  mocks.getActiveInstructionsText.mockResolvedValue("");
  mocks.getPerformanceContext.mockResolvedValue("");
  mocks.requireOwnedBusiness.mockResolvedValue({ businessId: business.id, userId: "user-1" });
  mocks.withMetaConnection.mockImplementation(async (_context, _options, execute) =>
    execute({ listLeadForms: vi.fn().mockResolvedValue([{ id: "form-1", name: "Leads" }]) }),
  );
  mocks.runPlanner.mockResolvedValue({
    ready: true,
    plan: {
      name: "Guided leads",
      daily_budget_rupees: 500,
      lead_form_id: "form-1",
      creative_ids: [creativeId],
      age_min: 25,
      age_max: 55,
      locations: ["Jaipur"],
      excluded_locations: [],
      interests: ["Home improvement"],
      destination: "instant_form",
      special_ad_category: "none",
      rationale: "Use the approved local creative.",
    },
  });
});

describe("guided planner route", () => {
  it("passes stable answered and deferred topics to the planner without dropping metadata", async () => {
    const answers = [
      { questionId: "location", topic: "location", question: "Where?", answer: "Hisar, 20 km", disposition: "answered" },
      { questionId: "exclusions", topic: "exclusions", question: "Exclude?", answer: "", disposition: "deferred" },
    ];
    const { POST } = await import("@/app/api/campaigns/plan/route");
    expect((await POST(new Request("http://localhost/api/campaigns/plan", { method: "POST", body: JSON.stringify({ goal: "Solar leads", answers }) }))).status).toBe(200);
    expect(mocks.runPlanner).toHaveBeenCalledWith(expect.objectContaining({ answerHistory: answers }), expect.any(Object));
  });
  it("returns a non-mutating editor handoff instead of another question cycle", async () => {
    const handoff = { reason: "no_progress", message: "Your answers are saved. Continue in the editor." };
    mocks.runPlanner.mockResolvedValueOnce({ ready: false, questions: [], handoff });
    const { POST } = await import("@/app/api/campaigns/plan/route");
    expect(await (await POST(post())).json()).toEqual({ ready: false, questions: [], handoff });
    expect(mocks.createLeadCampaign).not.toHaveBeenCalled();
  });
  it("persists each correction attempt separately without adding prompt content", async () => {
    mocks.runPlanner.mockImplementationOnce(async (_input, options) => {
      const completion = { provider: "test", model: "test", usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 } };
      await options.onCompletion(completion, false, 1);
      await options.onCompletion(completion, true, 2);
      return { ready: false, questions: [{ id: "budget", topic: "budget", type: "text", question: "Daily budget?" }] };
    });
    const { POST } = await import("@/app/api/campaigns/plan/route");
    expect((await POST(post())).status).toBe(200);
    expect(mocks.persist.mock.calls.map(([events]) => ({ attempt: events[0].attempt, status: events[0].status })))
      .toEqual([{ attempt: 1, status: "error" }, { attempt: 2, status: "success" }]);
    expect(mocks.persist.mock.calls[0][0][0].maxTokens).toBe(3000);
  });

  it.each(["city_only", "radius"])("preserves owner city scope %s in an AI recommendation", async (cityScope) => {
    const audienceDraft = {
      businessId: business.id, name: "Leads", goal: "Leads", mode: "manual", creativeIds: [creativeId],
      dailyBudgetRupees: 500, leadFormId: null, abTest: false,
      targeting: { location: { mode: "ai", cityScope, radiusKm: 35 } },
    };
    const { POST } = await import("@/app/api/campaigns/plan/route");
    const response = await POST(new Request("http://localhost/api/campaigns/plan", { method: "POST", body: JSON.stringify({ goal: "Leads", audienceDraft }) }));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.targeting.location.cityScope).toBe(cityScope);
    if (cityScope === "city_only") expect(body.targeting.location).not.toHaveProperty("radiusKm");
    else expect(body.targeting.location.radiusKm).toBe(35);
  });

  it.each([{ used: null, status: 503 }, { used: 1000, status: 429 }])("blocks planning when usage is $used", async ({ used, status }) => {
    mocks.usage.mockResolvedValue(used);
    const { POST } = await import("@/app/api/campaigns/plan/route");
    expect((await POST(post())).status).toBe(status);
    expect(mocks.runPlanner).not.toHaveBeenCalled();
  });

  it("records why each provider failed before the fallback answered (#378)", async () => {
    mocks.runPlanner.mockImplementationOnce(async (_input, options) => {
      await options.onProviderFailures([{ provider: "groq", model: "qwen", status: "error", failure: "HTTP_429", latencyMs: 900,
        providerRequestId: "req_1", providerFinalStatus: "unknown" }], 1);
      return { ready: false, questions: [{ id: "budget", topic: "budget", type: "text", question: "Daily budget?" }] };
    });
    const { POST } = await import("@/app/api/campaigns/plan/route");
    expect((await POST(post())).status).toBe(200);
    expect(mocks.persist).toHaveBeenCalledExactlyOnceWith([{
      businessId: business.id, userId: expect.any(String), requestId: expect.any(String), route: "campaigns.plan",
      provider: "groq", model: "qwen", usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
      // #1200: a Groq attempt is logged with Groq's own 1,000-token cap.
      promptVersion: expect.any(String), latencyMs: 900, attempt: 1, maxTokens: 1000, temperature: 0.2,
      status: "error", failure: "HTTP_429", errorCode: "LLM_HTTP_429", providerRequestId: "req_1", providerFinalStatus: "unknown", rateLimit: undefined,
      metadata: { audienceOnly: false },
    }]);
  });

  it("records usage even for invalid planner output without storing prompt text", async () => {
    mocks.runPlanner.mockImplementationOnce(async (_input, options) => {
      await options.onCompletion({ provider: "test", model: "test", usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 } }, false);
      throw new Error("invalid response");
    });
    const { POST } = await import("@/app/api/campaigns/plan/route");
    expect((await POST(post())).status).toBe(502);
    expect(mocks.persist).toHaveBeenCalledWith([expect.objectContaining({ businessId: business.id, route: "campaigns.plan", status: "error", errorCode: "PLANNER_VALIDATION", metadata: { audienceOnly: false } })]);
  });

  it("does not report planner provider failures as Meta budget rejections", async () => {
    mocks.runPlanner.mockRejectedValueOnce(new Error("provider budget exhausted"));
    const { POST } = await import("@/app/api/campaigns/plan/route");
    const response = await POST(post());
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "Could not prepare the campaign plan." });
    expect(mocks.friendlyMetaError).not.toHaveBeenCalled();
  });

  it("falls back to owner choices and default targeting when the audience planner fails", async () => {
    const audienceDraft = {
      businessId: business.id, name: "Leads", goal: "Leads", mode: "manual", creativeIds: [creativeId],
      dailyBudgetRupees: 500, leadFormId: null, abTest: false,
      targeting: { gender: "women", location: { mode: "ai", cityScope: "city_only", radiusKm: 35 }, age: { mode: "ai" } },
    };
    const { POST } = await import("@/app/api/campaigns/plan/route");
    const request = () => new Request("http://localhost/api/campaigns/plan", { method: "POST", body: JSON.stringify({ goal: "Leads", audienceDraft }) });
    mocks.runPlanner.mockRejectedValueOnce(new DOMException("timeout", "TimeoutError"));
    const response = await POST(request());
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.fallback).toBe(true);
    expect(body.targeting).toMatchObject({ gender: "women", location: { mode: "ai", cityScope: "city_only" }, age: { mode: "manual", min: 25, max: 55 }, audience: { interestNames: [] } });
    expect(body.targeting.location).not.toHaveProperty("radiusKm");

    mocks.runPlanner.mockRejectedValueOnce(new DOMException("gone", "AbortError"));
    expect((await POST(request())).status).toBe(502);
  });

  it("records a safe failure stage without exposing the error to the client", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    try {
      const { POST } = await import("@/app/api/campaigns/plan/route");
      mocks.getPerformanceContext.mockRejectedValueOnce(new Error("private performance detail"));
      expect(await (await POST(post())).json()).toEqual({ error: "Could not prepare the campaign plan." });
      expect(info).toHaveBeenCalledWith(expect.stringContaining('"errorCode":"PLAN_PERFORMANCE_OTHER"'));
      expect(info.mock.calls.some(([entry]) => String(entry).includes("private performance detail"))).toBe(false);
      expect(mocks.runPlanner).not.toHaveBeenCalled();

      info.mockClear();
      mocks.runPlanner.mockRejectedValueOnce(new Error("private provider detail"));
      expect(await (await POST(post())).json()).toEqual({ error: "Could not prepare the campaign plan." });
      expect(info).toHaveBeenCalledWith(expect.stringContaining('"errorCode":"PLAN_MODEL_OTHER"'));
      expect(info.mock.calls.some(([entry]) => String(entry).includes("private provider detail"))).toBe(false);

      info.mockClear();
      mocks.runPlanner.mockRejectedValueOnce(new LLMError("private provider detail", { provider: "test", status: 429, retryable: true }));
      const providerResponse = await POST(post());
      expect(providerResponse.status).toBe(502);
      expect(await providerResponse.json()).toEqual({ error: "Could not prepare the campaign plan." });
      expect(info).toHaveBeenCalledWith(expect.stringContaining('"errorCode":"PLAN_MODEL_RATE_LIMIT"'));
      expect(info.mock.calls.some(([entry]) => String(entry).includes("private provider detail"))).toBe(false);

      info.mockClear();
      mocks.runPlanner.mockRejectedValueOnce(new NoLLMKeysError());
      expect((await POST(post())).status).toBe(502);
      expect(info).toHaveBeenCalledWith(expect.stringContaining('"errorCode":"PLAN_MODEL_NO_KEYS"'));

      info.mockClear();
      mocks.runPlanner.mockRejectedValueOnce(new AllLLMProvidersFailedError("PROVIDER_SERVER", 2));
      expect((await POST(post())).status).toBe(502);
      expect(info).toHaveBeenCalledWith(expect.stringContaining('"errorCode":"PLAN_MODEL_EXHAUSTED_PROVIDER_SERVER"'));

      info.mockClear();
      mocks.runPlanner.mockRejectedValueOnce(new DOMException("private timeout detail", "TimeoutError"));
      expect((await POST(post())).status).toBe(502);
      expect(info).toHaveBeenCalledWith(expect.stringContaining('"errorCode":"PLAN_MODEL_TIMEOUT"'));
      expect(info.mock.calls.some(([entry]) => String(entry).includes("private timeout detail"))).toBe(false);

      info.mockClear();
      mocks.persist.mockRejectedValueOnce(new Error("private usage detail"));
      mocks.runPlanner.mockImplementationOnce(async (_input, options) => {
        await options.onCompletion({ provider: "test", model: "test", usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 } }, true);
      });
      expect((await POST(post())).status).toBe(502);
      expect(info).toHaveBeenCalledWith(expect.stringContaining('"errorCode":"PLAN_USAGE_OTHER"'));
      expect(info.mock.calls.some(([entry]) => String(entry).includes("private usage detail"))).toBe(false);
    } finally {
      info.mockRestore();
    }
  });

  it("recommends targeting without saving a duplicate draft or writing to Meta, retaining manual choices", async () => {
    const audienceDraft = {
      businessId: business.id, name: "Owner name", goal: "Qualified leads", mode: "manual",
      creativeIds: [creativeId], dailyBudgetRupees: 700, leadFormId: "owner-form", abTest: false,
      targeting: { age: { mode: "manual", min: 30, max: 60 }, location: { mode: "manual", included: [{ key: "city-1", name: "Jaipur", type: "city" }], radiusKm: 25 } },
    };
    const { POST } = await import("@/app/api/campaigns/plan/route");
    const response = await POST(new Request("http://localhost/api/campaigns/plan", { method: "POST", body: JSON.stringify({ goal: audienceDraft.goal, audienceDraft }) }));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.draft).toBeUndefined();
    expect(body.targeting.age).toEqual(audienceDraft.targeting.age);
    expect(body.targeting.location).toEqual(audienceDraft.targeting.location);
    expect(body.targeting.audience.rationale).toBe("Use the approved local creative.");
    // Only the read-only interest lookup; no lead forms or campaign writes.
    expect(mocks.withMetaConnection).toHaveBeenCalledTimes(1);
    expect(mocks.createLeadCampaign).not.toHaveBeenCalled();
  });

  it("rejects audience planning for another business before the model is called", async () => {
    const { POST } = await import("@/app/api/campaigns/plan/route");
    const response = await POST(new Request("http://localhost/api/campaigns/plan", { method: "POST", body: JSON.stringify({
      goal: "Leads", audienceDraft: { businessId: creativeId, name: "Leads", goal: "Leads", mode: "manual", creativeIds: [creativeId], dailyBudgetRupees: 500, leadFormId: null, targeting: {}, abTest: false },
    }) }));
    expect(response.status).toBe(403);
    expect(mocks.runPlanner).not.toHaveBeenCalled();
  });

  it("replaces old AI location suggestions while preserving manual age and exclusions", async () => {
    const audienceDraft = {
      businessId: business.id, name: "Owner name", goal: "Qualified leads", mode: "manual",
      creativeIds: [creativeId], dailyBudgetRupees: 700, leadFormId: "owner-form", abTest: false,
      targeting: { gender: "women", age: { mode: "manual", min: 30, max: 60 }, location: { mode: "ai", includedNames: ["Delhi"], excludedNames: ["Ajmer"], radiusKm: 25 } },
    };
    const { POST } = await import("@/app/api/campaigns/plan/route");
    const response = await POST(new Request("http://localhost/api/campaigns/plan", { method: "POST", body: JSON.stringify({ goal: audienceDraft.goal, audienceDraft }) }));
    const body = await response.json();
    expect(body.targeting.location.includedNames).toEqual(["Jaipur"]);
    expect(body.targeting.location.excludedNames).toEqual(["Ajmer"]);
    expect(body.targeting.age).toEqual(audienceDraft.targeting.age);
    expect(body.targeting.gender).toBe("women");
  });

  it("retains explicitly typed place names including commas", async () => {
    const audienceDraft = {
      businessId: business.id, name: "Owner name", goal: "Qualified leads", mode: "manual",
      creativeIds: [creativeId], dailyBudgetRupees: 700, leadFormId: "owner-form", abTest: false,
      targeting: { age: { mode: "ai" }, location: { mode: "manual", includedNames: ["Austin, Texas"], radiusKm: 35 } },
    };
    const { POST } = await import("@/app/api/campaigns/plan/route");
    const response = await POST(new Request("http://localhost/api/campaigns/plan", { method: "POST", body: JSON.stringify({ goal: audienceDraft.goal, audienceDraft }) }));
    expect((await response.json()).targeting.location).toEqual(audienceDraft.targeting.location);
  });
  it("plans and saves a draft while Meta is unavailable", async () => {
    mocks.withMetaConnection.mockRejectedValueOnce(new Error("Meta not connected"));
    const proposed = await mocks.runPlanner();
    mocks.runPlanner.mockResolvedValueOnce({ ...proposed, plan: { ...proposed.plan, lead_form_id: null } });
    const { POST } = await import("@/app/api/campaigns/plan/route");
    const response = await POST(post());
    expect(response.status).toBe(200);
    expect((await response.json()).ready).toBe(true);
    expect(mocks.runPlanner).toHaveBeenLastCalledWith(expect.objectContaining({ leadForms: [] }), expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(mocks.createLeadCampaign).not.toHaveBeenCalled();
  });

  // #2688: website ads stay internal-only until they open (#2595), whatever the composer showed.
  it("refuses a website plan from an outside account before the model or Meta is called", async () => {
    const { POST } = await import("@/app/api/campaigns/plan/route");
    const response = await POST(new Request("http://localhost/api/campaigns/plan", { method: "POST", body: JSON.stringify({ goal: "Get visits", destination: "website" }) }));
    expect(response.status).toBe(403);
    expect((await response.json()).error).toBe("Website ads aren't open yet. Choose WhatsApp chat or a lead form.");
    expect(mocks.runPlanner).not.toHaveBeenCalled();
    expect(mocks.withMetaConnection).not.toHaveBeenCalled();
  });

  it("lets a confirmed team account plan a website ad", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "user-1", email: "team@adbrain.vanshul.com", email_confirmed_at: "2026-10-01T00:00:00Z" } } });
    const { POST } = await import("@/app/api/campaigns/plan/route");
    const response = await POST(new Request("http://localhost/api/campaigns/plan", { method: "POST", body: JSON.stringify({ goal: "Get visits", destination: "website" }) }));
    expect(response.status).toBe(200);
    expect(mocks.runPlanner).toHaveBeenCalled();
  });

  it("rejects malformed planner input before provider calls", async () => {
    const { POST } = await import("@/app/api/campaigns/plan/route");
    const response = await POST(new Request("http://localhost/api/campaigns/plan", { method: "POST", body: JSON.stringify({ goal: 42 }) }));
    expect(response.status).toBe(400);
    expect(mocks.runPlanner).not.toHaveBeenCalled();
  });

  it("returns a validated proposal without making a Meta mutation", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    mocks.withMetaConnection.mockImplementation(async (_context, _options, execute) => execute({
      listLeadForms: vi.fn().mockResolvedValue([{ id: "form-1", name: "Leads" }]),
      resolveAudienceInterests: vi.fn(async (names: string[]) => ({ interests: [{ id: "6003306084421", name: names[0] }], unresolved: names.slice(1) })),
    }));
    const { POST } = await import("@/app/api/campaigns/plan/route");
    const response = await POST(post());
    const body = await response.json();
    // #686: a saved guided draft counts as a successful plan.
    const plans = info.mock.calls.map(([entry]) => String(entry)).filter((entry) => entry.includes('"name":"campaign.plan"'));
    info.mockRestore();
    expect(plans.map((entry) => JSON.parse(entry).outcome)).toEqual(["success"]);

    expect(response.status).toBe(200);
    expect(body.ready).toBe(true);
    expect(body.draft).toMatchObject({
      input: {
        businessId: business.id,
        mode: "guided",
        creativeIds: [creativeId],
        leadFormId: "form-1",
      },
    });
    expect(mocks.createLeadCampaign).not.toHaveBeenCalled();
  });

  it("saves the chosen WhatsApp number on a guided WhatsApp draft so preflight checks it", async () => {
    const proposed = await mocks.runPlanner();
    mocks.runPlanner.mockResolvedValueOnce({ ...proposed, plan: { ...proposed.plan, destination: "whatsapp", lead_form_id: null } });
    const { POST } = await import("@/app/api/campaigns/plan/route");
    const response = await POST(new Request("http://localhost/api/campaigns/plan", { method: "POST", body: JSON.stringify({ goal: "Get chats", destination: "whatsapp", whatsappNumber: "+91 ••••• 4842" }) }));
    expect(response.status).toBe(200);
    expect(mocks.inserted).toHaveBeenCalledWith(expect.objectContaining({ input: expect.objectContaining({ destination: "whatsapp", whatsappNumber: "+91 ••••• 4842" }) }));
  });

  it("preserves the reviewed WhatsApp identity and a restored full number in a guided draft", async () => {
    const proposed = await mocks.runPlanner();
    mocks.runPlanner.mockResolvedValueOnce({ ...proposed, plan: { ...proposed.plan, destination: "whatsapp", lead_form_id: null } });
    const { POST } = await import("@/app/api/campaigns/plan/route");
    const choice = { whatsappNumber: "+919876544842", whatsappNumberSource: "business", whatsappNumberChoiceId: "a".repeat(64) };
    const response = await POST(new Request("http://localhost/api/campaigns/plan", {
      method: "POST", body: JSON.stringify({ goal: "Get chats", destination: "whatsapp", ...choice }),
    }));
    expect(response.status).toBe(200);
    expect(mocks.inserted).toHaveBeenCalledWith(expect.objectContaining({ input: expect.objectContaining(choice) }));
  });

  it("ignores a WhatsApp number on an instant-form plan and accepts a restored full number", async () => {
    const { POST } = await import("@/app/api/campaigns/plan/route");
    await POST(new Request("http://localhost/api/campaigns/plan", { method: "POST", body: JSON.stringify({ goal: "Get leads", destination: "instant_form", whatsappNumber: "+91 ••••• 4842" }) }));
    expect(mocks.inserted).toHaveBeenCalledWith(expect.objectContaining({ input: expect.not.objectContaining({ whatsappNumber: expect.anything() }) }));
    const full = await POST(new Request("http://localhost/api/campaigns/plan", { method: "POST", body: JSON.stringify({ goal: "Get chats", destination: "whatsapp", whatsappNumber: "+919876544842" }) }));
    expect(full.status).toBe(200);
    expect(mocks.inserted).toHaveBeenLastCalledWith(expect.objectContaining({ input: expect.objectContaining({ whatsappNumber: "+919876544842" }) }));
  });

  it("draft-only smoke fence never reaches the planner provider or usage ledger", async () => {
    const { POST } = await import("@/app/api/campaigns/plan/route");
    const headers = { "x-adbrain-smoke-fence": "draft-only" };
    const audienceDraft = {
      businessId: business.id, name: "Leads", goal: "Leads", mode: "manual", creativeIds: [creativeId],
      dailyBudgetRupees: 500, leadFormId: null, abTest: false,
      targeting: { location: { mode: "ai", cityScope: "city_only" } },
    };
    const withDraft = await POST(new Request("http://localhost/api/campaigns/plan", { method: "POST", headers, body: JSON.stringify({ goal: "Leads", audienceDraft }) }));
    expect(withDraft.status).toBe(200);
    expect(await withDraft.json()).toMatchObject({ fallback: true, smokeFenced: true });
    const full = await POST(new Request("http://localhost/api/campaigns/plan", { method: "POST", headers, body: JSON.stringify({ goal: "Leads" }) }));
    expect(full.status).toBe(409);
    expect((await full.json()).error.code).toBe("SMOKE_FENCE");
    expect(mocks.runPlanner).not.toHaveBeenCalled();
    expect(mocks.persist).not.toHaveBeenCalled();
  });
});
