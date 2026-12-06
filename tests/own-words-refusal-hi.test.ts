import { beforeEach, describe, expect, it, vi } from "vitest";

const locale = vi.hoisted(() => ({ value: "hi" }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: locale.value }) }),
  headers: async () => new Headers(),
}));

import { ownWordsCopyError } from "@/lib/creative/own-words-validation";

const item = (headline: string) => ({ headline, primary_text: "", description: "" });

describe("own-words refusals in the owner's language (#3396)", () => {
  beforeEach(() => { locale.value = "hi"; });

  it("says a banned health promise in Hindi and keeps the English message for logs", async () => {
    const error = ownWordsCopyError([item("We cure back pain")], [], "clinic")!;
    expect(error.message).toContain("Reword it.");
    const hindi = await error.ownerMessage();
    expect(hindi).toContain("cure");
    expect(hindi).not.toMatch(/Reword|Meta rejects/);
    expect(hindi).toContain("विज्ञापन 1");
  });

  it("says a policy refusal and its fix in Hindi", async () => {
    const error = ownWordsCopyError([item("The best plumber in town")], [], null)!;
    const hindi = await error.ownerMessage();
    expect(hindi).not.toMatch(/Remove the|Meta often rejects/);
    expect(hindi).toContain("हटाएँ");
  });

  it("is the same English as before when the owner reads English", async () => {
    locale.value = "en";
    const error = ownWordsCopyError([item("The best plumber in town")], [], null)!;
    expect(await error.ownerMessage()).toBe(error.message);
  });

  it("says an uncited price in Hindi", async () => {
    const error = ownWordsCopyError([item("Only ₹499 today")], ["We repair taps"], null)!;
    expect(error.refusal.kind).toBe("claim");
    expect(await error.ownerMessage()).toContain("आपके ब्रांड में नहीं");
  });
});
