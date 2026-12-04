import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SECRET = "cron-secret-value";
const CRITICAL = ["enforce-spend", "sync-leads", "refresh-results", "campaign-reconciliation", "payment-health", "access-requests", "scheduler-health", "meta-parent-health", "keepalive", "dispatch-workflows"];
const NON_CORE = ["pilot-readiness", "llm-credit", "managed-health", "core-scoreboard", "owner-daily-results"];

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => { throw new Error("database must not be touched in CPU saver mode"); },
}));

async function call(route: string, auth: string) {
  const { GET } = await import(`@/app/api/cron/${route}/route`);
  return GET(new Request(`https://adbrain.vanshul.com/api/cron/${route}`, { headers: { authorization: auth } }));
}

describe("CPU_SAVER=1 (#2899)", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    vi.stubEnv("CRON_SECRET", SECRET);
    vi.stubEnv("CPU_SAVER", "1");
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each(NON_CORE)("%s returns 204 before any work", async (route) => {
    const response = await call(route, `Bearer ${SECRET}`);
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
  });

  it.each(NON_CORE)("%s still rejects a wrong bearer token", async (route) => {
    expect((await call(route, "Bearer nope")).status).toBe(401);
  });

  it.each(CRITICAL)("%s never consults the saver switch", (route) => {
    const source = readFileSync(join(process.cwd(), "src/app/api/cron", route, "route.ts"), "utf8");
    expect(source).not.toMatch(/cpuSaverResponse|CPU_SAVER/);
  });
});
