import { readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { AuthApiError } from "@supabase/supabase-js";

/**
 * Route guard (src/lib/supabase/middleware.ts, wired up by src/proxy.ts).
 * Anonymous users must be bounced from every app route *at the edge*, keeping
 * the page they wanted so login can return them there.
 */

const getClaims = vi.fn();

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getClaims } }),
}));

const request = (path: string, cookies: Record<string, string> = {}) => {
  const req = new NextRequest(`https://adbrain.vanshul.com${path}`);
  for (const [k, v] of Object.entries(cookies)) req.cookies.set(k, v);
  return req;
};

const anon = () => getClaims.mockResolvedValue({ data: null, error: null });
const signedIn = () =>
  getClaims.mockResolvedValue({ data: { claims: { sub: "u1" } }, error: null });

beforeEach(() => {
  vi.clearAllMocks();
  vi.resetModules();
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
  delete process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS;
});

/** Every folder under src/app/(app) is a signed-in route. */
function appRoutes(): string[] {
  const dir = join(process.cwd(), "src", "app", "(app)");
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => `/${e.name}`);
}

describe("route guard: protected routes", () => {
  it("redirects an anonymous visitor to login", async () => {
    anon();
    const { updateSession } = await import("@/lib/supabase/middleware");
    const res = await updateSession(request("/dashboard"));
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/login");
  });

  it("remembers where the visitor was heading", async () => {
    anon();
    const { updateSession } = await import("@/lib/supabase/middleware");
    const res = await updateSession(request("/campaigns"));
    const location = new URL(res.headers.get("location")!);
    expect(location.searchParams.get("redirect")).toBe("/campaigns");
  });

  it("guards nested paths too", async () => {
    anon();
    const { updateSession } = await import("@/lib/supabase/middleware");
    const res = await updateSession(request("/studio/abc"));
    expect(res.headers.get("location")).toContain("/login");
  });

  it("lets a signed-in user through", async () => {
    signedIn();
    const { updateSession } = await import("@/lib/supabase/middleware");
    const res = await updateSession(request("/dashboard"));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("passes an auth service failure to the protected layout for recovery", async () => {
    getClaims.mockResolvedValue({
      data: null,
      error: new AuthApiError("unavailable", 503, undefined),
    });
    const { updateSession } = await import("@/lib/supabase/middleware");
    const res = await updateSession(request("/dashboard"));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("still redirects an expired session to sign in", async () => {
    getClaims.mockResolvedValue({
      data: null,
      error: new AuthApiError("expired", 401, undefined),
    });
    const { updateSession } = await import("@/lib/supabase/middleware");
    expect(
      (await updateSession(request("/dashboard"))).headers.get("location"),
    ).toContain("/login");
  });

  it("guards EVERY route under src/app/(app) — no page may be forgotten", async () => {
    anon();
    const { updateSession } = await import("@/lib/supabase/middleware");
    for (const route of appRoutes()) {
      const res = await updateSession(request(route));
      expect(
        res.headers.get("location"),
        `${route} is not guarded by the middleware`,
      ).toContain("/login");
    }
  });
});

describe("route guard: public routes", () => {
  it.each(["/", "/login", "/privacy", "/terms", "/data-deletion"])(
    "leaves %s reachable when signed out",
    async (path) => {
      anon();
      const { updateSession } = await import("@/lib/supabase/middleware");
      const res = await updateSession(request(path));
      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
    },
  );

  it("errs on the side of guarding prefix lookalikes", async () => {
    anon();
    const { updateSession } = await import("@/lib/supabase/middleware");
    // Matching is prefix-based, so "/brandnew" is guarded too. That is the safe
    // direction to fail; a new public page must not start with a private prefix.
    const res = await updateSession(request("/brandnew"));
    expect(res.headers.get("location")).toContain("/login");
  });
});

describe("route guard: developer bypass", () => {
  it("ignores the dev cookie when the bypass is disabled", async () => {
    anon();
    const { updateSession } = await import("@/lib/supabase/middleware");
    const { DEV_AUTH_COOKIE } = await import("@/lib/dev-auth");
    const res = await updateSession(
      request("/dashboard", { [DEV_AUTH_COOKIE]: "1" }),
    );
    expect(res.headers.get("location")).toContain("/login");
  });

  it("honours the dev cookie only when the bypass is enabled", async () => {
    anon();
    process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS = "true";
    const { updateSession } = await import("@/lib/supabase/middleware");
    const { DEV_AUTH_COOKIE } = await import("@/lib/dev-auth");
    const res = await updateSession(
      request("/dashboard", { [DEV_AUTH_COOKIE]: "1" }),
    );
    expect(res.status).toBe(200);
  });

  it("rejects a forged dev cookie value", async () => {
    anon();
    process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS = "true";
    const { updateSession } = await import("@/lib/supabase/middleware");
    const { DEV_AUTH_COOKIE } = await import("@/lib/dev-auth");
    const res = await updateSession(
      request("/dashboard", { [DEV_AUTH_COOKIE]: "yes" }),
    );
    expect(res.headers.get("location")).toContain("/login");
  });
});

describe("proxy config", () => {
  it("skips static assets and images", async () => {
    const { config } = await import("@/proxy");
    const matcher = config.matcher[0];
    expect(matcher).toContain("_next/static");
    expect(matcher).toContain("_next/image");
    expect(matcher).toContain("favicon.ico");
    for (const ext of ["svg", "png", "jpg", "jpeg", "gif", "webp"]) {
      expect(matcher).toContain(ext);
    }
  });

  it("skips cron endpoints only because each route independently requires the cron bearer", async () => {
    const { config } = await import("@/proxy");
    const matcher = config.matcher[0];
    expect(matcher).toContain("api/cron(?:/|$)");
    expect(matcher).toContain("_next/static");
    const matcherRegex = new RegExp(`^${matcher}`);
    expect(matcherRegex.test("/api/cron/enforce-spend")).toBe(false);
    expect(matcherRegex.test("/api/cron")).toBe(false);
    expect(matcherRegex.test("/api/creatives/c1/picture")).toBe(true);
  });

  it("does not skip /in or /ca descendants, so a protected route can never hide under them", async () => {
    const { config } = await import("@/proxy");
    const matcherRegex = new RegExp(`^${config.matcher[0]}`);
    for (const path of ["/in", "/in/dashboard", "/in/campaigns/1", "/ca", "/ca/dashboard", "/ca/index.html", "/ca/assets/x"]) {
      expect(matcherRegex.test(path), `${path} must invoke the proxy`).toBe(true);
    }
  });

  it("skips public pages that do not need a session lookup", async () => {
    const { config } = await import("@/proxy");
    const matcherRegex = new RegExp(`^${config.matcher[0]}`);
    for (const path of [
      "/login",
      "/privacy",
      "/terms",
      "/data-deletion",
      "/guides",
      "/guides/ad-creative-sizes",
      "/ideas",
      "/ideas/solar",
      "/for/solar-installers",
      "/ca/assets/ads/pupwise-full.mp4",
      "/ca/assets/fonts/archivo-latin-wdth-normal.woff2",
      "/connect/meta/waiting",
    ]) {
      expect(
        matcherRegex.test(path),
        `${path} should not invoke the proxy`,
      ).toBe(false);
    }
    expect(matcherRegex.test("/")).toBe(true);
    expect(matcherRegex.test("/dashboard")).toBe(true);
    expect(matcherRegex.test("/api/creatives/c1/picture")).toBe(true);
  });

  it("delegates to updateSession", async () => {
    signedIn();
    const { proxy } = await import("@/proxy");
    const res = await proxy(request("/dashboard"));
    expect(res.status).toBe(200);
    expect(getClaims).toHaveBeenCalled();
  });
});
