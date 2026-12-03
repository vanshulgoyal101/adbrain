import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SECRET = "cron-secret-value";
const NON_CORE = ["pilot-readiness", "llm-credit", "managed-health", "meta-parent-health", "core-scoreboard", "owner-daily-results"];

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
});
