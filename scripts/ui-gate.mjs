/**
 * #417 UI gate: screenshots, axe-core violations and Core Web Vitals (LCP, CLS) for public and
 * owner screens. Signs in with the smoke account; browser writes are blocked.
 *
 *   npm run ui-gate -- --out .superpowers/ui-gate/before                    # production baseline
 *   npm run ui-gate -- --origin http://localhost:3000 --out .superpowers/ui-gate/after
 *   npm run ui-gate -- --compare .superpowers/ui-gate/before --out .superpowers/ui-gate/after
 *   npm run ui-gate -- --public-only ...   # no sign-in: public pages only (CI has no database)
 *   npm run ui-gate -- --synthetic --phone-only --visual ... # isolated CI fixture and screenshot comparison
 *
 * --compare exits 1 if any page has more axe violations, LCP worse by over 20% and 250 ms, or CLS
 * worse by over 0.05 than the baseline (the #416 rule: after must be at least as good as before).
 */
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { browserCookies, localEnv, mintTestSession, testSessionConfig } from "./lib/test-session.mjs";
import { PRODUCTION_ORIGIN } from "./lib/production-origin.mjs";
import { syntheticSession } from "./lib/ui-gate-synthetic.mjs";
import { compareScreenshots, isHydrationError, isVisualRegression, missingScreens } from "./lib/ui-visual.mjs";

const { values: args } = parseArgs({
  options: {
    origin: { type: "string", default: PRODUCTION_ORIGIN },
    out: { type: "string", default: ".superpowers/ui-gate/run" },
    compare: { type: "string" },
    "compare-only": { type: "boolean", default: false },
    "public-only": { type: "boolean", default: false },
    "low-end": { type: "boolean", default: false },
    "phone-only": { type: "boolean", default: false },
    viewports: { type: "string" },
    locale: { type: "string", default: "en" },
    synthetic: { type: "boolean", default: false },
    visual: { type: "boolean", default: false },
    "allow-visual-changes": { type: "boolean", default: false },
  },
});
const origin = new URL(args.origin).origin;
assert.ok(origin === PRODUCTION_ORIGIN || new URL(origin).hostname === "localhost", "The gate runs against production or localhost only.");

const PUBLIC_PAGES = [["home", "/"], ["login", "/login"], ["ideas", "/ideas"], ["idea", "/ideas/rooftop-solar"], ["privacy", "/privacy"], ["terms", "/terms"], ["guides", "/guides"]];
const OWNER_PAGES = [["dashboard", "/dashboard"], ["brand", "/brand"], ["create", "/create"], ["review", "/studio"], ["campaigns", "/campaigns"], ["enquiries", "/leads"]];
const SYNTHETIC_PAGES = [["assets", "/assets"], ["settings", "/settings"], ["connect", "/connect/meta"], ["create-full", "/create?all=1"]];
// #1226 (7): --low-end walks a 360 px budget Android on slow 4G with a 4x slower CPU (Lighthouse's mobile profile).
// #3436: --viewports 360,1280 picks the widths; --locale hi walks the Hindi screens (keys and files carry ".hi").
const VIEWPORTS = args.viewports ? args.viewports.split(",").map((w) => [Number(w), Number(w) < 500 ? 800 : 900]) : args["low-end"] ? [[360, 740]] : args["phone-only"] ? [[360, 800], [390, 844]] : [[390, 844], [1440, 900]];
assert.ok(["en", "hi"].includes(args.locale), "--locale is en or hi.");
assert.ok(VIEWPORTS.every(([width]) => Number.isInteger(width) && width >= 320 && width <= 2560), "--viewports takes widths between 320 and 2560.");
const TAG = args.locale === "hi" ? ".hi" : "";
assert.ok(!(args.synthetic && args["public-only"]), "Synthetic UI checks require authenticated screens.");
assert.ok(!args["allow-visual-changes"] || args.visual, "Visual-change approval requires --visual.");

async function throttle(page) {
  if (!args["low-end"]) return;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
}

/** #2574: the smoke account's session, minted once (no password form, so Supabase CAPTCHA, #1777, can stay on). */
async function smokeSession() {
  if (args.synthetic) {
    const { email, config } = syntheticSession(process.env, args.origin);
    const session = await mintTestSession(email, { config });
    assert.equal(session.user.email, email, "The synthetic session belongs to a different user.");
    return session;
  }
  const env = await localEnv();
  assert.ok(env.SMOKE_EMAIL, "Set SMOKE_EMAIL (or the ignored .env.smoke).");
  return mintTestSession(env.SMOKE_EMAIL, { config: testSessionConfig(env, origin) });
}

/** Allows reads; answers background syncs and telemetry locally. */
async function readOnly(context) {
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "POST" && url.origin === origin && url.pathname === "/api/leads/sync") {
      return route.fulfill({ json: { leads: [], imported: 0, sync: { id: "ui-gate", state: "partial", hasMore: true } } });
    }
    if (request.method() === "POST" && url.origin === origin && ["/api/campaigns/sync", "/api/events"].includes(url.pathname)) return route.fulfill({ status: 204, body: "" });
    if (request.method() === "POST" && url.hostname.endsWith(".supabase.co") && url.pathname === "/rest/v1/web_events") return route.fulfill({ status: 201, json: [] });
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) return route.abort("blockedbyclient");
    if (url.origin === origin && (/^\/api\/(cron|scheduler)\//.test(url.pathname) || url.pathname.startsWith("/api/meta/oauth/"))) return route.abort("blockedbyclient");
    return route.continue();
  });
}

async function measure(page, path, file, prepare) {
  let pageErrors = 0;
  let hydrationErrors = 0;
  page.on("pageerror", () => { pageErrors++; });
  page.on("console", (message) => {
    if (message.type() === "error" && isHydrationError(message.text())) hydrationErrors++;
  });
  await page.addInitScript(() => {
    window.__vitals = { lcp: 0, cls: 0 };
    new PerformanceObserver((list) => { for (const entry of list.getEntries()) window.__vitals.lcp = entry.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__vitals.cls += entry.value; }).observe({ type: "layout-shift", buffered: true });
  });
  const response = await page.goto(`${origin}${path}`, { waitUntil: "load" });
  if (args.synthetic) {
    assert.ok(response && response.status() < 400, `${path}: navigation failed`);
    assert.equal(new URL(page.url()).pathname, path.split("?")[0], `${path}: unexpected redirect`);
  }
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(1_500);
  if (prepare) await prepare(page);
  const vitals = await page.evaluate(() => window.__vitals);
  // #3690: lazy images far below the fold (home's video posters) load only once scrolled near; a full-page shot never
  // scrolls, so base and head differed by whether a poster had arrived. Walk the page, then wait for every image.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 100)); }
    await Promise.race([
      Promise.all([...document.images].map((img) => img.complete ? null : new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); }))),
      new Promise((r) => setTimeout(r, 5_000)),
    ]);
  });
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    window.scrollTo(0, 0);
    // #3498: "Updated 3m ago" depends on how long the run took since seeding; base and head shots must not differ by it.
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      node.nodeValue = node.nodeValue.replace(/\b\d+(s|m|h|d|min|mins) ago\b/g, "0$1 ago");
    }
  });
  await page.screenshot({ path: file, fullPage: true, animations: "disabled", caret: "hide" });
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const violations = axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, targets: v.nodes.slice(0, 10).map((n) => n.target.join(" ")) }));
  const small = (page.viewportSize()?.width ?? 1440) < 500 ? await smallTargets(page) : [];
  // #2748: a page that scrolls sideways at phone width is a bug.
  const overflowPx = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth));
  return { lcpMs: Math.round(vitals.lcp), cls: Number(vitals.cls.toFixed(3)), axe: violations.reduce((sum, v) => sum + v.nodes, 0), violations, under44: small.length, smallTargets: small.slice(0, 10), overflowPx, pageErrors, hydrationErrors };
}

/**
 * #1226 (7): tap targets under 44 px on a phone, hit-tested (a 36 px icon with a 44 px hit area passes; an input
 * inside a 44 px label passes). --compare fails when a page gets more of them or starts to overflow sideways (#2748).
 */
function smallTargets(page) {
  return page.evaluate(() => {
    const out = [];
    const selector = document.querySelector("dialog[open]")
      ? "dialog[open] button, dialog[open] a[href], dialog[open] input:not([type=hidden]), dialog[open] select, dialog[open] summary, dialog[open] [role=button]"
      : "main button, main a[href], main input:not([type=hidden]), main select, main summary, main [role=button], header a[href], footer a[href]";
    for (const el of document.querySelectorAll(selector)) {
      let r = el.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(el).visibility === "hidden" || (r.height >= 44 && r.width >= 24)) continue;
      const label = el.closest("label");
      if (el.tagName === "INPUT" && label && label.getBoundingClientRect().height >= 44) continue;
      el.scrollIntoView({ block: "center", inline: "center" });
      r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const hits = [[0, -19], [0, 19]].every(([dx, dy]) => { const t = document.elementFromPoint(cx + dx, cy + dy); return t && (t === el || el.contains(t)); });
      if (!hits) out.push(`${Math.round(r.width)}x${Math.round(r.height)} ${(el.getAttribute("aria-label") || el.textContent || el.tagName).replace(/\s+/g, " ").trim().slice(0, 40)}`);
    }
    window.scrollTo(0, 0);
    return out;
  });
}

async function run() {
  await mkdir(args.out, { recursive: true });
  const browser = await chromium.launch();
  const report = { origin, ranAt: new Date().toISOString(), pages: {} };
  try {
    const login = args["public-only"] ? null : await smokeSession();
    for (const [width, height] of VIEWPORTS) {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, serviceWorkers: "block", reducedMotion: "reduce", ...(width < 500 ? { isMobile: true, hasTouch: true } : {}) });
      context.setDefaultTimeout(30_000);
      await readOnly(context);
      if (args.locale === "hi") await context.addCookies([{ name: "adbrain_lang", value: "hi", url: origin }]);
      for (const [name, path] of PUBLIC_PAGES) {
        const page = await context.newPage();
        // A first visit on a phone opens the sign-up intro; the gate measures the page under it.
        await page.addInitScript(() => localStorage.setItem("adbrain:login-intro-seen", "1"));
        await throttle(page);
        report.pages[`${name}${TAG}@${width}`] = await measure(page, path, join(args.out, `${name}${TAG}-${width}.png`));
        await page.close();
      }
      if (!login) { await context.close(); continue; }
      await context.addCookies(browserCookies(login.cookies, origin));
      const check = await context.newPage();
      await check.goto(`${origin}/dashboard`, { waitUntil: "domcontentloaded" });
      assert.ok(!new URL(check.url()).pathname.startsWith("/login"), "The app sent the minted session to /login.");
      await check.close();
      for (const [name, path] of [...OWNER_PAGES, ...(args.synthetic ? SYNTHETIC_PAGES : [])]) {
        const page = await context.newPage();
        await throttle(page);
        report.pages[`${name}${TAG}@${width}`] = await measure(page, path, join(args.out, `${name}${TAG}-${width}.png`));
        await page.close();
      }
      if (args.synthetic && width < 500) {
        const page = await context.newPage();
        report.pages[`menu${TAG}@${width}`] = await measure(page, "/dashboard", join(args.out, `menu${TAG}-${width}.png`), async (menuPage) => {
          await menuPage.getByRole("button", { name: args.locale === "hi" ? "मेन्यू खोलें" : "Open navigation" }).click();
          await menuPage.getByRole("dialog", { name: args.locale === "hi" ? "वर्कस्पेस मेन्यू" : "Workspace menu" }).waitFor();
        });
        await page.close();
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
  await writeFile(join(args.out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  return report;
}

async function compare(before, after) {
  let failed = false;
  if (args.synthetic) {
    const pages = [...PUBLIC_PAGES, ...OWNER_PAGES, ...SYNTHETIC_PAGES];
    const required = VIEWPORTS.flatMap(([width]) => [...pages.map(([name]) => `${name}${TAG}@${width}`), ...(width < 500 ? [`menu${TAG}@${width}`] : [])]);
    for (const missing of missingScreens(required, before.pages, after.pages)) {
      console.log(`missing screen: ${missing}`);
      failed = true;
    }
  }
  console.log("page".padEnd(20), "axe before→after".padEnd(18), "LCP ms before→after".padEnd(22), "CLS before→after");
  for (const [key, b] of Object.entries(before.pages)) {
    const a = after.pages[key];
    if (!a) { console.log(key.padEnd(20), "missing in after"); failed = true; continue; }
    const worse = [];
    if (a.axe > b.axe) worse.push("axe");
    if (a.lcpMs > b.lcpMs * 1.2 && a.lcpMs - b.lcpMs > (args.visual ? 600 : 250)) worse.push("LCP");
    if (a.cls > b.cls + 0.05) worse.push("CLS");
    if (a.under44 > (b.under44 ?? 0)) worse.push("tap targets");
    if (a.overflowPx > (b.overflowPx ?? 0)) worse.push("overflow");
    if (a.pageErrors > (b.pageErrors ?? 0)) worse.push("page errors");
    if (a.hydrationErrors > (b.hydrationErrors ?? 0)) worse.push("hydration");
    if (args.visual) {
      const [name, width] = key.split("@");
      const result = await compareScreenshots(join(args.compare, `${name}-${width}.png`), join(args.out, `${name}-${width}.png`));
      if (isVisualRegression(result)) {
        const detail = result.dimensionsChanged ? "dimensions changed" : `${(100 * result.changedPixels / result.totalPixels).toFixed(2)}% pixels changed`;
        if (args["allow-visual-changes"]) console.log(`${key}: reviewed visual difference (${detail})`);
        else worse.push(`visual (${detail})`);
      }
    }
    if (worse.length) failed = true;
    console.log(key.padEnd(20), `${b.axe}→${a.axe}`.padEnd(18), `${b.lcpMs}→${a.lcpMs}`.padEnd(22), `${b.cls}→${a.cls}`, worse.length ? `WORSE: ${worse.join(", ")}` : "");
  }
  return failed;
}

if (args["compare-only"]) assert.ok(existsSync(join(args.out, "report.json")), "The comparison report is missing.");
const report = args["compare-only"] ? JSON.parse(await readFile(join(args.out, "report.json"), "utf8")) : await run();
if (args.compare) {
  const before = JSON.parse(await readFile(join(args.compare, "report.json"), "utf8"));
  if (await compare(before, report)) { console.log("UI gate: WORSE than baseline"); process.exitCode = 1; } else console.log("UI gate: not worse than baseline");
} else {
  for (const [key, page] of Object.entries(report.pages)) console.log(key.padEnd(20), `axe=${page.axe}`.padEnd(8), `LCP=${page.lcpMs}ms`.padEnd(12), `CLS=${page.cls}`.padEnd(11), page.under44 ? `under44=${page.under44}: ${page.smallTargets.slice(0, 3).join(" | ")}` : "");
}
