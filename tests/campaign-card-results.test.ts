import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("campaign card results module (#3001)", () => {
  it("owns CardResults; the campaign card only imports it", () => {
    const card = readFileSync("src/components/campaign-card-results.tsx", "utf8");
    const page = readFileSync("src/components/campaigns/campaign-card.tsx", "utf8");
    expect(card).toContain("export function CardResults");
    expect(page).not.toContain("function CardResults");
    expect(page).toContain('from "@/components/campaign-card-results"');
  });
});
