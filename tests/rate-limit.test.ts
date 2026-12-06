import { afterEach, describe, expect, it, vi } from "vitest";
import {
  _resetRateLimits,
  rateLimit,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
const locale = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (locale.value ? { value: locale.value } : undefined) }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));

afterEach(() => {
  _resetRateLimits();
  vi.resetAllMocks();
  vi.unstubAllEnvs();
});

describe("rateLimit", () => {
  it("allows up to the limit within the window", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 3; i++) {
      const r = rateLimit("k", { limit: 3, windowMs: 1000 }, t0 + i);
      expect(r.ok).toBe(true);
    }
    expect(r4("k", t0 + 3).ok).toBe(false);
  });

  it("reports remaining and retryAfter when blocked", () => {
    const t0 = 5_000_000;
    rateLimit("u", { limit: 1, windowMs: 2000 }, t0);
    const blocked = rateLimit("u", { limit: 1, windowMs: 2000 }, t0 + 500);
    expect(blocked.ok).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterMs).toBe(1500);
  });

  it("frees capacity once the window slides past old hits", () => {
    const t0 = 9_000_000;
    rateLimit("s", { limit: 1, windowMs: 1000 }, t0);
    expect(rateLimit("s", { limit: 1, windowMs: 1000 }, t0 + 500).ok).toBe(false);
    // After the window, the old hit expires.
    expect(rateLimit("s", { limit: 1, windowMs: 1000 }, t0 + 1001).ok).toBe(true);
  });

  it("keeps separate buckets per key", () => {
    const t0 = 2_000_000;
    expect(rateLimit("a", { limit: 1, windowMs: 1000 }, t0).ok).toBe(true);
    expect(rateLimit("b", { limit: 1, windowMs: 1000 }, t0).ok).toBe(true);
  });
});

describe("rateLimitResponse", () => {
  it("fails closed in production if shared protection is unavailable", async () => {
    vi.stubEnv("NODE_ENV", "production");
    rpc.mockResolvedValue({ error: { message: "offline" } });
    const response = await rateLimitResponse("paid:owner", { limit: 10, windowMs: 60_000 });
    expect(response?.status).toBe(503);
    expect(response?.headers.get("Retry-After")).toBe("30");
  });

  it("uses the service RPC result in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    rpc.mockResolvedValue({ data: [{ allowed: true, retry_after_ms: 0 }], error: null });
    expect(await rateLimitResponse("paid:owner", { limit: 10, windowMs: 60_000 })).toBeNull();
    expect(rpc).toHaveBeenCalledWith("check_rate_limit", { p_key: "paid:owner", p_limit: 10, p_window_ms: 60_000 });
  });

  // Outside a request context the shared RPC is unavailable, so these exercise
  // the in-memory fallback path.
  it("returns null while under the limit", async () => {
    expect(await rateLimitResponse("x", { limit: 2, windowMs: 1000 })).toBeNull();
  });

  it("returns a 429 with a Retry-After header when over the limit", async () => {
    await rateLimitResponse("y", { limit: 1, windowMs: 60_000 });
    const res = await rateLimitResponse("y", { limit: 1, windowMs: 60_000 });
    expect(res).not.toBeNull();
    expect(res!.status).toBe(429);
    expect(res!.headers.get("Retry-After")).toBeTruthy();
  });

  it("answers in the owner's language", async () => {
    locale.value = "hi";
    await rateLimitResponse("z", { limit: 1, windowMs: 60_000 });
    const hindi = (await (await rateLimitResponse("z", { limit: 1, windowMs: 60_000 }))!.json()).error;
    expect(hindi).toMatch(/[\u0900-\u097F]/);
    locale.value = undefined;
    _resetRateLimits();
    await rateLimitResponse("z", { limit: 1, windowMs: 60_000 });
    expect((await (await rateLimitResponse("z", { limit: 1, windowMs: 60_000 }))!.json()).error).toMatch(/Too many requests/);
  });
});

function r4(key: string, now: number) {
  return rateLimit(key, { limit: 3, windowMs: 1000 }, now);
}
