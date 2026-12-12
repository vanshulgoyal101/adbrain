import type { NextConfig } from "next";
import { require as requireTypeScript } from "tsx/cjs/api";
import { getSecurityHeaders } from "./src/lib/security/headers";
import { registerTrustedServerOnly } from "./scripts/server-only-hook.mjs";

// Next loads its config in Node before installing the server-component resolver.
const { isRazorpayTestEnabled, isProductionPaymentConfigured } = (() => {
  const hook = registerTrustedServerOnly();
  try {
    const test = requireTypeScript("./src/lib/payments/razorpay-test.ts", __filename) as typeof import("./src/lib/payments/razorpay-test");
    const live = requireTypeScript("./src/lib/payments/production-config.ts", __filename) as typeof import("./src/lib/payments/production-config");
    return { isRazorpayTestEnabled: test.isRazorpayTestEnabled, isProductionPaymentConfigured: live.isProductionPaymentConfigured };
  } finally {
    hook.deregister();
  }
})();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
let supabaseHost: string | undefined;
try {
  if (supabaseUrl) supabaseHost = new URL(supabaseUrl).hostname;
} catch {
  supabaseHost = undefined;
}

const nextConfig: NextConfig = {
  // This workspace contains several sibling package-lock files. Pinning the
  // root keeps Turbopack from treating the parent workspace as this app.
  turbopack: {
    root: __dirname,
  },
  outputFileTracingIncludes: {
    "/api/creatives/**/*": [
      "./node_modules/sharp/**/*",
      "./node_modules/@img/sharp-linux-x64/**/*",
      "./node_modules/@img/sharp-libvips-linux-x64/**/*",
      "./src/lib/creative/fonts/**/*",
    ],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "image.pollinations.ai" },
      ...(supabaseHost
        ? [{ protocol: "https" as const, hostname: supabaseHost }]
        : []),
    ],
  },
  experimental: {
    // Every page in the app renders live, per-user data (campaigns, leads,
    // spend). Disable the client Router Cache for dynamic routes so navigating
    // back to a tab always refetches instead of showing a stale snapshot.
    staleTimes: {
      dynamic: 0,
    },
  },
  async rewrites() {
    // #3605: the Canada landing page (public/ca, synced from adbrain-ca) is the home page; the proxy has already sent signed-in owners to /dashboard.
    return { beforeFiles: [{ source: "/", destination: "/ca/index.html" }], afterFiles: [], fallback: [] };
  },
  async headers() {
    return [
      { source: "/:path*", headers: getSecurityHeaders(supabaseUrl, isRazorpayTestEnabled(), isProductionPaymentConfigured()) },
      { source: "/(api|auth|connect)/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      // #1457: the commit this build serves, so the guard can tell a pinned domain without a Vercel token (public repo).
      { source: "/:path*", headers: [{ key: "X-AdBrain-Release", value: process.env.VERCEL_GIT_COMMIT_SHA ?? "local" }] },
    ];
  },
};

export default nextConfig;
