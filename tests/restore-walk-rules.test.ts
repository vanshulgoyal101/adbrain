import { describe, expect, it } from "vitest";
import { LOCALES, SCREENS, VIEWPORTS, blockingViolations, restoreWalkOutcome, screenFindings, summaryTable } from "../scripts/lib/restore-walk-rules.mjs";
import { pageStateWords } from "@/i18n/page-state-words";

const errorTitles = ["en", "hi"].map((locale) => pageStateWords(locale).errorTitle);
const clean = { status: 200, text: "Home", errorTitles, consoleErrors: [], violations: [], overflowPx: 0 };
const everyRun = (findings: (screen: string) => string[] = () => []) => SCREENS.flatMap((screen) => VIEWPORTS.flatMap((viewport) => LOCALES.map((locale) => ({ screen: screen.key, viewport: viewport.name, locale, findings: findings(screen.key) }))));

describe("restore walk rules (#3352)", () => {
  it("passes a clean screen", () => expect(screenFindings(clean)).toEqual([]));

  it.each([
    ["an error screen, English", { text: `x ${errorTitles[0]}` }, "error screen"],
    ["an error screen, Hindi", { text: `x ${errorTitles[1]}` }, "error screen"],
    ["a console error", { consoleErrors: ["boom"] }, "console error"],
    ["a serious axe finding", { violations: [{ id: "button-name", impact: "serious" }] }, "axe: button-name"],
    ["a critical axe finding", { violations: [{ id: "label", impact: "critical" }] }, "axe: label"],
    ["horizontal overflow", { overflowPx: 12 }, "12px horizontal overflow"],
    ["a server error", { status: 500 }, "HTTP 500"],
    ["no response", { status: 0 }, "HTTP 0"],
  ])("fails on %s", (_name, change, expected) => {
    expect(screenFindings({ ...clean, ...change }).join(" ")).toContain(expected);
  });

  it("ignores minor and moderate axe findings", () => {
    const violations = [{ id: "a", impact: "minor" }, { id: "b", impact: "moderate" }];
    expect(blockingViolations(violations)).toEqual([]);
    expect(screenFindings({ ...clean, violations })).toEqual([]);
  });

  it("is a pass only when every screen, size and language ran clean with no write attempted", () => {
    expect(restoreWalkOutcome({ skipped: false, results: everyRun(), metaWrites: [] }).status).toBe("PASSED");
    expect(restoreWalkOutcome({ skipped: false, results: everyRun((screen) => (screen === "home" ? ["error screen"] : [])), metaWrites: [] }).status).toBe("FAILED");
    expect(restoreWalkOutcome({ skipped: false, results: everyRun().slice(1), metaWrites: [] }).status).toBe("FAILED");
    expect(restoreWalkOutcome({ skipped: false, results: everyRun(), metaWrites: ["POST /api/campaigns/create"] }).status).toBe("FAILED");
    expect(restoreWalkOutcome({ skipped: true, results: [], metaWrites: [] }).exitCode).toBe(1);
  });

  it("walks 8 screens at 2 sizes in 2 languages, and the table names each screen's issues", () => {
    expect(SCREENS).toHaveLength(8);
    expect(VIEWPORTS.map((viewport) => viewport.width)).toEqual([390, 1440]);
    expect(LOCALES).toEqual(["en", "hi"]);
    const table = summaryTable(everyRun((screen) => (screen === "campaigns" ? ["12px horizontal overflow"] : [])).map((row) => (row.screen === "campaigns" ? { ...row, viewport: "390" } : row)));
    expect(table).toMatch(/\| home \| #3068 #3318 #3327 #3334 #3341 \| PASS \(4\/4\) \| +\|/);
    expect(table).toMatch(/\| campaigns \| #3310 #3317 #3326 #3335 \| FAIL \(0\/4\) \| 390 en: 12px horizontal overflow/);
    expect(summaryTable([])).toMatch(/\| settings \| #3349 \| NOT RUN \|/);
  });
});
