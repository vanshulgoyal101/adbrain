import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// #3652: "/" is a rewrite to static HTML, so a Link prefetch (?_rsc) to it 404s.
describe("links to the static home", () => {
  for (const f of ["src/components/public-chrome.tsx", "src/components/page-state.tsx"]) {
    it(`${f} does not prefetch /`, () => {
      const links = readFileSync(f, "utf8").match(/<Link href="\/"[^>]*>/g) ?? [];
      expect(links.length).toBeGreaterThan(0);
      for (const l of links) expect(l).toContain("prefetch={false}");
    });
  }
});
