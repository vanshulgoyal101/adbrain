import { readFileSync } from "node:fs";
import en from "../messages/en.json";
import { describe, expect, it } from "vitest";
import { GO_LIVE_WHATSAPP_CHOOSE } from "@/lib/campaign/setup-go-live-flow";

describe("core smoke: Go live's WhatsApp number choice (#2838)", () => {
  it("accepts exactly the app's choose message as a hold, so a reworded stop fails the smoke instead of passing", () => {
    const script = readFileSync("scripts/smoke-core.mjs", "utf8");
    expect(script).toContain(`const GO_LIVE_WHATSAPP_CHOOSE = ${JSON.stringify(GO_LIVE_WHATSAPP_CHOOSE)};`);
  });

  it("is the English words shown above the inline picker (#3373)", () => {
    expect(en.setup.goLive.chooseNumber).toBe(GO_LIVE_WHATSAPP_CHOOSE);
  });

  it("names a redirect to Create as stale smoke ads, not a missing button (#3585)", () => {
    const script = readFileSync("scripts/smoke-core.mjs", "utf8");
    expect(script).toContain("its ads predate the current Brand facts");
    expect(script.indexOf("its ads predate the current Brand facts")).toBeLessThan(script.indexOf("{ name: /^Go live · ₹300 a day$/ }"));
  });
});
