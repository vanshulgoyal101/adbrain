import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser } }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/security/rate-limit", () => ({ rateLimitResponse: async () => null }));
vi.mock("@/i18n/request-locale", () => ({ ownerError: async (key: string) => key }));

import { creativeGenerationStatus } from "@/lib/creative/generation-status";
import { interviewValidationRules } from "@/lib/creative/interview-validation";

const request = (query: string) => new Request(`http://localhost/api/creatives/generate?${query}`);

describe("creativeGenerationStatus (#3042)", () => {
  beforeEach(() => getUser.mockReset());

  it("refuses a signed-out reader", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    expect((await creativeGenerationStatus(request("businessId=b"))).status).toBe(401);
  });

  it("refuses a missing business, a non-uuid generation or an out-of-range count", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u" } } });
    expect((await creativeGenerationStatus(request("generationId=7b2e8d0a-5f3c-4a39-9a64-0d1c2f6f9a11"))).status).toBe(400);
    expect((await creativeGenerationStatus(request("businessId=b&generationId=nope"))).status).toBe(400);
    expect((await creativeGenerationStatus(request("businessId=b&generationId=7b2e8d0a-5f3c-4a39-9a64-0d1c2f6f9a11&expectedCount=7"))).status).toBe(400);
  });
});

describe("interviewValidationRules (#3042)", () => {
  it("names rules for logs, never the user's text", () => {
    expect(interviewValidationRules([
      "Options must be distinct, not spelling or punctuation variants.",
      "Unsupported commercial term [free]: free. Omit it.",
      "question.options: too long",
      "something else",
    ])).toEqual(["duplicate-options", "unsupported-commercial-claim:free", "schema:question.options", "other"]);
  });
});
