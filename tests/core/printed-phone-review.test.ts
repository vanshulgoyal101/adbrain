import { describe, expect, it } from "vitest";
import { printedPhoneProblem } from "@/lib/creative/printed-phone";
import { prepareCampaignReview, type PreflightLoaders } from "@/lib/campaign/preflight-service";
import type { DraftRecord } from "@/lib/campaign/draft-store";

const us = { phone: "+1 512 555 0142", country: "US" };
const ad = (printedPhone: string | null, approved = true) => ({ approved, printedPhone });

describe("a picture's printed phone follows the business (#3541)", () => {
  it("blocks an approved +91 picture for a US business", () => {
    expect(printedPhoneProblem([ad("+91 70097 64842")], us)).toMatchObject({ blocking: true });
  });
  it("lets a matching +1 picture and an unapproved or phone-less one through", () => {
    expect(printedPhoneProblem([ad("+1 512 555 0142"), ad(null), ad("+91 70097 64842", false)], us)).toBeNull();
    expect(printedPhoneProblem([ad("(512) 555-0142")], us)).toBeNull();
  });
  it("warns, not blocks, when the country matches but the number changed", () => {
    expect(printedPhoneProblem([ad("+1 512 555 9999")], us)).toMatchObject({ blocking: false });
  });
  it("blocks a WhatsApp ad printing another country's number, but ignores the Brand phone", () => {
    expect(printedPhoneProblem([ad("+91 70097 64842")], us, true)).toMatchObject({ blocking: true });
    expect(printedPhoneProblem([ad("+1 512 555 9999")], us, true)).toBeNull();
  });
  it("keeps India's +91 pictures unchanged", () => {
    expect(printedPhoneProblem([ad("+91 98765 44842")], { phone: "98765 44842", country: "IN" })).toBeNull();
    expect(printedPhoneProblem([ad("+91 98765 44842")], { phone: "98765 44842", country: null })).toBeNull();
  });
});

const businessId = "b123b123-b123-4123-8123-b123b123b123";
const draft: DraftRecord = {
  id: "d123d123-d123-4123-8123-d123d123d123", businessId, ownerId: "u123u123-u123-4123-8123-u123u123u123", version: 2,
  input: { businessId, name: "Leads", goal: "Leads", mode: "manual", creativeIds: ["c123c123-c123-4123-8123-c123c123c123"], dailyBudgetRupees: 500, leadFormId: "form-1",
    targeting: { age: { mode: "manual", min: 18, max: 65 }, audience: { interestNames: ["Dental"], rationale: "Test." } }, abTest: false },
  expiresAt: "2026-09-14T10:00:00.000Z", createdAt: "2026-09-07T10:00:00.000Z", updatedAt: "2026-09-07T10:00:00.000Z",
};
const loaders = (printedPhone: string): PreflightLoaders => ({
  findDraft: async () => draft,
  isMediaPilot: () => false,
  findCreatives: async () => [{ id: draft.input.creativeIds[0], businessId, approved: true, imageUrl: "https://example.com/ad.png", headline: "Dental care", printedPhone }],
  findForm: async () => ({ id: "form-1", businessId, active: true }),
  getConnection: async () => ({ generation: 4, selected: { metaBusinessId: null, adAccountId: "act_1", accountName: "A", pageId: "p", pageName: "P", currency: "USD", timezoneName: "America/Chicago" }, canCreatePaused: true }),
  resolveGeo: async () => ({ resolvedAreaLabel: "Austin", unresolvedNames: [], explicitlyNationwide: false, audienceInterests: [{ id: "1", name: "Dental" }] }),
  findBusinessPhone: async () => us,
  hash: () => "a".repeat(64),
});

const input = { actor: { businessId, userId: draft.ownerId }, draftId: draft.id, requestedDraftVersion: draft.version, now: "2026-09-08T10:00:00.000Z", locale: "en" as const };

describe("Review and Launch refuse a wrong-country picture (#3541)", () => {
  it("returns a blocker for an approved +91 picture", async () => {
    const result = await prepareCampaignReview(loaders("+91 70097 64842"), input);
    expect(result.kind).toBe("review");
    if (result.kind === "review") expect(result.review.blockers.map((b) => b.message).join(" ")).toContain("+91 70097 64842");
  });
  it("passes the same ad with the business's own phone", async () => {
    const result = await prepareCampaignReview(loaders("+1 512 555 0142"), input);
    if (result.kind === "review") expect(result.review.blockers.map((b) => b.message).join(" ")).not.toContain("another country");
  });
});
