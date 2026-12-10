import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("#3585 smoke clears its own stale drafts before Prepare", () => {
  const script = readFileSync("scripts/smoke-core.mjs", "utf8");

  it("deletes only this login's drafts named like Prepare's own, through the owner's RLS session", () => {
    const fn = script.slice(script.indexOf("async function clearStaleSmokeDrafts"), script.indexOf("const env = await localEnv();"));
    expect(fn).toContain("owner_id=eq.${owner}");
    expect(fn).toContain("QA preflight smoke *");
    expect(fn).toContain("supabaseFetch(auth");
    expect(fn).not.toMatch(/service_role|SERVICE_ROLE/);
  });

  it("matches the name Prepare gives its draft and runs before the draft is saved", () => {
    expect(script).toContain("`QA preflight smoke ${crypto.randomUUID().slice(0, 8)}`");
    expect(script.indexOf("await clearStaleSmokeDrafts(auth)")).toBeLessThan(script.indexOf("const creative = await approvedAd(page);\n      campaignSetup = true;"));
  });
});
