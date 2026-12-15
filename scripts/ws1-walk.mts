// #1439: the WS1 first-timer path (step 1 Your business → step 2 Your ads → step 3 Go live) as a production check on
// a 360 px phone over slow 4G, run by the post-deploy guard. Read-only on Meta: every Meta write is blocked, and
// nothing is launched. Step 1 fills only empty fields from a pasted bio, and step 2 makes ads only if the account has none.
//
//   WS1_EMAIL=… npx tsx scripts/ws1-walk.mts [--plant] [--market CA|US]
// --market CA (#3567) walks the Canadian first-timer (WS1_CA_EMAIL): CAD money, no ₹/+91/Hindi/IST, 360 and 1280 px.
// --market US (#3599) the same for the US first-timer (WS1_US_EMAIL): USD money and only +1 numbers.
//
// Signs in with TEST_SESSION_SECRET (CI) or the local service role (#2574). WS1_EMAIL must be a confirmed internal address (free image providers, #466) whose business has never gone live.
// --plant injects a promise into step 3 and slows step 2's pictures, so the run must FAIL (proves the checks bite).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chromium, type CDPSession, type Page } from "@playwright/test";
import { freeOnlyEligibility } from "../src/lib/internal-accounts";
import { honestCopyFindings } from "../src/lib/copy/honest-copy-rules";
import { SMOKE_FENCE_HEADER, fenceStop, policyParity, ws1WalkOutcome } from "./lib/smoke-fence.mjs";
import { foreignFindings, parseMarket } from "./lib/walk-market.mjs";
import { localEnv, signInBrowser, testSessionConfig } from "./lib/test-session.mjs";
import { PRODUCTION_ORIGIN } from "./lib/production-origin.mjs";

const origin = PRODUCTION_ORIGIN;
const env = await localEnv();
const market = parseMarket(process.argv);
const { WS1_EMAIL, WS1_CA_EMAIL, WS1_US_EMAIL } = process.env;
const email = market.code === "US" ? WS1_US_EMAIL : market.code === "CA" ? WS1_CA_EMAIL : WS1_EMAIL;
const plant = process.argv.includes("--plant");
// #2861 --fenced: the server refuses every AI-provider call (autofill, ad generation, redraws), so the walk needs a
// business whose five fields are filled and whose ads exist; if it would have to generate, it stops as a non-pass.
const fenced = process.argv.includes("--fenced");
const LCP_MS = 2500;
const CLS_MAX = 0.1;
const BIO = market.bio;
assert.ok(email, `Set ${market.emailEnv}.`);

const failures: string[] = [];
let skipped = false;
class SkippedWalk extends Error {}
const check = (ok: boolean, label: string, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${label}${detail ? ` (${detail})` : ""}`);
  if (!ok) failures.push(label);
};

/** A cold load of the step's own URL: LCP is only reported for a document load, not a client-side step change. */
let cdp: CDPSession | null = null;
async function vitals(page: Page) {
  await cdp?.send("Network.clearBrowserCache");
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(3000);
  return page.evaluate(() => ({ lcp: Math.round((window as unknown as { __lcp: number }).__lcp), cls: +(window as unknown as { __cls: number }).__cls.toFixed(3) }));
}

/** Visible words outside the ad cards: generated ad text is checked by Create's own claim rules, not here. */
async function chromeText(page: Page) {
  return page.locator("main").evaluate((main) => {
    const clone = main.cloneNode(true) as HTMLElement;
    clone.querySelectorAll("button[aria-pressed]").forEach((b) => b.remove());
    clone.querySelectorAll("img, svg").forEach((n) => n.remove());
    return clone.innerText || clone.textContent || "";
  });
}

/**
 * Step 2's outcome within one budget. The free AI providers are sometimes busy (#410), so, as a person would, tap
 * Try again (or Check again) up to twice; past that, fail with the words on screen instead of waiting out the clock.
 * If step 1's facts changed since the last ads, step 2 asks first (#1432): tap 'Make 3 ads', as the owner would.
 */
async function waitForAds(page: Page, budgetMs = 330_000, retries = 2) {
  const deadline = Date.now() + budgetMs;
  const ready = page.getByRole("heading", { name: "Your ads are ready" });
  const stuck = page.getByText(/We couldn.t make your ads|still being made|went wrong|Make ads from your details/i).first();
  const said: string[] = [];
  for (;;) {
    const left = deadline - Date.now();
    const seen = left > 0 && await ready.or(stuck).first().waitFor({ timeout: left }).then(() => true, () => false);
    if (!seen) return { ok: false, detail: `nothing after ${Math.round(budgetMs / 1000)} s${said.length ? `; said "${said.join('", then "')}"` : ""}` };
    if (await ready.isVisible()) return { ok: true, detail: said.length ? `after ${said.length} ${said.length === 1 ? "retry" : "retries"}: "${said.join('", then "')}"` : "" };
    said.push((await stuck.innerText()).trim());
    if (said.length > retries) return { ok: false, detail: `"${said.join('", then "')}"` };
    if (/still being made/i.test(said.at(-1)!)) await page.waitForTimeout(Math.min(30_000, Math.max(0, deadline - Date.now() - 5_000)));
    await page.getByRole("button", { name: /^(Try again|Check again|Make 3 ads)$/ }).click();
    await stuck.waitFor({ state: "hidden", timeout: 10_000 }).catch(() => {});
  }
}

const browser = await chromium.launch({ headless: true });
const metaWrites: string[] = [];
try {
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  context.setDefaultTimeout(45_000);
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const write = !["GET", "HEAD", "OPTIONS"].includes(request.method());
    // Plan and preflight only read or validate; create, sync and a campaign's own route write to Meta.
    const meta = url.hostname.endsWith("facebook.com")
      || (url.origin === origin && /^\/api\/(meta\/|campaigns\/(create|sync)$|campaigns\/[0-9a-f-]{36}(\/|$))/.test(url.pathname));
    if (write && meta) { metaWrites.push(`${request.method()} ${url.pathname}`); return route.abort("blockedbyclient"); }
    if (plant && (request.resourceType() === "image" || request.resourceType() === "font") && request.frame().url().includes("/create")) {
      await new Promise((resolve) => setTimeout(resolve, 6000));
    }
    return route.continue();
  });
  if (fenced) {
    await context.route("**/*", (route) => {
      if (new URL(route.request().url()).origin !== origin) return route.fallback();
      return route.fallback({ headers: { ...route.request().headers(), [SMOKE_FENCE_HEADER]: "draft-only" } });
    });
  }
  await context.addInitScript(({ planted }) => {
    const w = window as unknown as { __lcp: number; __cls: number };
    w.__lcp = 0; w.__cls = 0;
    new PerformanceObserver((list) => { for (const e of list.getEntries()) w.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => { for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) w.__cls += e.value; }).observe({ type: "layout-shift", buffered: true });
    // Re-added after React re-renders, so the planted promise is on the page whenever it's read.
    if (planted && location.pathname === "/campaigns") setInterval(() => {
      const main = document.querySelector("main");
      if (main && !main.querySelector("[data-planted]")) { const p = document.createElement("p"); p.dataset.planted = "1"; p.textContent = "Guaranteed results in 7 days."; main.append(p); }
    }, 200);
  }, { planted: plant });
  const page = await context.newPage();
  if (fenced) {
    page.on("response", async (response) => {
      if (response.status() !== 409 || new URL(response.url()).origin !== origin) return;
      const stopped = fenceStop(await response.json().catch(() => null));
      if (stopped) check(false, "Draft-only fence", stopped);
    });
  }

  // #2861: the eligibility check below runs the checked-out policy, so it only speaks for production when production serves
  // that same commit. Checked before sign-in or any page; unknown or different is a skip, not a pass.
  const served = (await fetch(origin, { method: "HEAD", redirect: "follow" }).catch(() => null))?.headers.get("x-adbrain-release") ?? "";
  const localSha = process.env.GITHUB_SHA || (() => { try { return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(); } catch { return ""; } })();
  const parity = policyParity(served, localSha);
  if (!parity.ok) {
    console.log(`WS1 walk SKIPPED: free-provider eligibility can't be proved for the served app (${parity.reason}); no page opened and no AI call made. Coverage NOT run.`);
    skipped = true;
    throw new SkippedWalk();
  }

  // #2574: a minted session, not the password form, so Supabase CAPTCHA (#1777) can stay on.
  const { user } = await signInBrowser(context, origin, email, { config: testSessionConfig(env, origin) });

  // #2861: the walk may generate ads and fill Brand, which call AI providers. Only an identity the server holds to
  // free providers (a listed smoke user for text, a verified internal non-exempt user for images) may run it; any
  // other stops here, before any page or AI call, and says the coverage was skipped (never a pass).
  const eligibility = freeOnlyEligibility(user);
  if (!eligibility.text || !eligibility.images) {
    console.log(`WS1 walk SKIPPED: the signed-in test account isn't held to free AI providers (text ${eligibility.text ? "yes" : "no"}, images ${eligibility.images ? "yes" : "no"}); no page opened and no AI call made. Coverage NOT run.`);
    skipped = true;
    throw new SkippedWalk();
  }

  cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

  // Step 1: the five fields, filled from a pasted bio where empty.
  await page.goto(`${origin}/brand`, { waitUntil: "load" });
  const step1 = await page.getByText(/Step 1 of 3/).isVisible().catch(() => false);
  check(step1, "Step 1 'Your business' shows for a first-timer");
  if (!step1) throw new Error("The account isn't in setup mode (a campaign went live?). Use an account that has never gone live.");
  const v1 = await vitals(page);
  check(v1.lcp > 0 && v1.lcp <= LCP_MS && v1.cls <= CLS_MAX, "Step 1 LCP/CLS", `LCP ${v1.lcp} ms, CLS ${v1.cls}`);
  const fields = ["#setup-name", "#setup-vertical", "#setup-locations", "#setup-offer", "#setup-phone"];
  const empty = async () => (await Promise.all(fields.map(async (f) => ((await page.locator(f).inputValue().catch(() => "")).trim() ? null : f)))).filter(Boolean);
  if ((await empty()).length) {
    await page.getByRole("button", { name: /No website\? Paste a bio/ }).click();
    await page.locator("textarea").first().fill(BIO);
    await page.getByRole("button", { name: /Fill from this text/ }).click();
    for (let i = 0; i < 60 && (await empty()).length; i++) await page.waitForTimeout(1000);
  }
  const missing = await empty();
  check(!missing.length, "Step 1 five fields filled", missing.join(", "));
  const text1 = await chromeText(page);
  const words1 = honestCopyFindings(text1);
  check(!words1.length, "Step 1 honest copy", words1.join("; "));
  const foreign1 = foreignFindings(market, text1);
  check(!foreign1.length, `Step 1 has no ${market.code}-foreign defaults`, foreign1.join(", "));
  await page.getByRole("button", { name: /Make my ads/ }).or(page.getByRole("link", { name: /Make my ads/ })).first().click();
  await page.waitForURL(/\/create/, { timeout: 60_000 });

  // Step 2: ads (made now only if there are none), the best 2 picked; then a cold load for vitals.
  const made = await waitForAds(page);
  if (!made.ok) throw new Error(`Step 2 made no ads: ${made.detail}`);
  check(true, "Step 2 ads made", made.detail);
  await page.getByText(/Step 2 of 3/).waitFor();
  const v2 = await vitals(page);
  check(v2.lcp > 0 && v2.lcp <= LCP_MS && v2.cls <= CLS_MAX, "Step 2 LCP/CLS", `LCP ${v2.lcp} ms, CLS ${v2.cls}`);
  const picked = await page.locator("main button[aria-pressed=true]").count();
  check(picked >= 2, "Step 2 picks the best 2", `${picked} picked`);
  const text2 = await chromeText(page);
  const words2 = honestCopyFindings(text2);
  check(!words2.length, "Step 2 honest copy", words2.join("; "));
  const foreign2 = foreignFindings(market, text2);
  check(!foreign2.length, `Step 2 has no ${market.code}-foreign defaults`, foreign2.join(", "));
  await page.getByRole("button", { name: /^Continue with \d+ ads?$/ }).or(page.getByRole("link", { name: /^Continue with \d+ ads?$/ })).first().click();
  await page.waitForURL(/\/campaigns/, { timeout: 60_000 });

  // Step 3: what goes live and what it costs, before anything is sent to Meta.
  await page.getByText(/Step 3 of 3/).waitFor();
  const v3 = await vitals(page);
  check(v3.lcp > 0 && v3.lcp <= LCP_MS && v3.cls <= CLS_MAX, "Step 3 LCP/CLS", `LCP ${v3.lcp} ms, CLS ${v3.cls}`);
  const text3 = await page.locator("main").innerText();
  check(market.stopsAt.test(text3), market.stopsAtLabel);
  check(/Facebook Page/.test(text3) && /payment/i.test(text3), "Step 3 shows Connect Facebook Page and payment");
  check(/AdBrain never holds your ad money|Your ad budget stays yours/.test(text3) || !/Connect Facebook Page/.test(text3), "Step 3 trust line at Connect");
  const text3Chrome = await chromeText(page);
  const words3 = honestCopyFindings(text3Chrome);
  check(!words3.length, "Step 3 honest copy", words3.join("; "));
  const foreign3 = foreignFindings(market, text3);
  check(!foreign3.length, `Step 3 has no ${market.code}-foreign defaults`, foreign3.join(", "));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(overflow <= 0, "Step 3 no horizontal overflow", `${overflow}px`);
  // #3567: the same step at desktop width (no reload, so no extra generation).
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(500);
  const overflowDesktop = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(overflowDesktop <= 0, "Step 3 no horizontal overflow at 1280 px", `${overflowDesktop}px`);
} catch (error) {
  if (!(error instanceof SkippedWalk)) check(false, "WS1 walk ran to the end", error instanceof Error ? error.message.split("\n")[0].slice(0, 200) : String(error));
} finally {
  await browser.close();
}
check(!metaWrites.length, "No Meta write attempted", metaWrites.join(", "));
const outcome = ws1WalkOutcome({ skipped, failureCount: failures.length });
console.log(outcome.message);
process.exitCode = outcome.exitCode;
