import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { foreignFindings, parseMarket } from "../scripts/lib/walk-market.mjs";

describe("#3567 WS1 walk market profiles", () => {
  it("defaults to the Indian walk and reads the CA account from its own secret", () => {
    expect(parseMarket(["node", "walk"]).emailEnv).toBe("WS1_EMAIL");
    const ca = parseMarket(["node", "walk", "--fenced", "--market", "ca"]);
    expect(ca.code).toBe("CA");
    expect(ca.emailEnv).toBe("WS1_CA_EMAIL");
    expect(() => parseMarket(["--market", "XX"])).toThrow(/Unknown --market/);
  });

  it("wants the CAD cap on a Canadian Go live step and the rupee cap on an Indian one", () => {
    expect(parseMarket(["--market", "CA"]).stopsAt.test("Stops at CA$1,400")).toBe(true);
    expect(parseMarket(["--market", "CA"]).stopsAt.test("Stops at ₹1,400")).toBe(false);
    expect(parseMarket([]).stopsAt.test("Stops at ₹1,400")).toBe(true);
  });

  it("flags Indian defaults on a Canadian page and nothing on a clean one", () => {
    const ca = parseMarket(["--market", "CA"]);
    expect(foreignFindings(ca, "Budget ₹500 a day, call +91 98140 00000, नमस्ते, 9 am IST")).toEqual(["rupee sign", "+91 default", "Hindi script", "IST time"]);
    expect(foreignFindings(ca, "Budget CA$20 a day. Call 416 555 0142. 9 am ET")).toEqual([]);
    expect(foreignFindings(parseMarket([]), "₹500 +91")).toEqual([]);
  });

  it("runs the CA walk on the scheduled guard with the draft-only fence and never as a post-deploy step", () => {
    const workflow = readFileSync(".github/workflows/production-guard.yml", "utf8");
    const start = workflow.indexOf("- name: WS1 Canadian first-timer walk (#3567)");
    const step = workflow.slice(start, workflow.indexOf("- name: Roll production back", start));
    expect(step).toContain("npx tsx scripts/ws1-walk.mts --fenced --market CA");
    expect(step).toContain("github.event_name != 'deployment_status'");
  });

  it("walks the US first-timer from its own secret, wants a USD cap and fails any non-+1 number (#3599)", () => {
    const us = parseMarket(["--market", "us"]);
    expect(us.emailEnv).toBe("WS1_US_EMAIL");
    expect(us.stopsAt.test("Stops at $1,400")).toBe(true);
    expect(us.stopsAt.test("Stops at CA$1,400")).toBe(false);
    expect(us.stopsAt.test("Stops at ₹1,400")).toBe(false);
    expect(foreignFindings(us, "Budget ₹500, call +91 98140 00000, 9 am IST")).toEqual(["rupee sign", "+91 default", "IST time", "non-US dial code"]);
    expect(foreignFindings(us, "WhatsApp +1 512 555 0142 or 512 555 0142, 9 am CT. Stops at $20")).toEqual([]);
  });

  it("runs the US walk on the scheduled guard, draft-only and never as a post-deploy step (#3599)", () => {
    const workflow = readFileSync(".github/workflows/production-guard.yml", "utf8");
    const start = workflow.indexOf("- name: WS1 US first-timer walk (#3599)");
    const step = workflow.slice(start, workflow.indexOf("- name: Roll production back", start));
    expect(step).toContain("npx tsx scripts/ws1-walk.mts --fenced --market US");
    expect(step).toContain("WS1_US_EMAIL: ${{ secrets.WS1_US_EMAIL }}");
    expect(step).toContain("github.event_name != 'deployment_status'");
  });
});
