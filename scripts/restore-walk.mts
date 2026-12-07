// #3352: the restore-day walk. After the production restore (#2884) it visits every signed-in screen at 390 px and
// 1440 px in English and Hindi, read-only, and prints one table naming the issues each screen covers.
//
//   RESTORE_WALK_EMAIL=… npx tsx scripts/restore-walk.mts [--plant] [--out <folder for screenshots>]
//
// Read-only: every write request (so every Meta write) is blocked, and the draft-only fence header makes the server refuse
// AI-provider calls. Signs in like ws1-walk (#2574). Per screen: no error screen, no console error, axe serious/critical 0,
// no horizontal overflow. --plant adds a console error, a wide box and a nameless button to Home, so the run must FAIL.
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import { PAGE_STATE_LOCALE_COOKIE, pageStateWords } from "../src/i18n/page-state-words";
import { SMOKE_FENCE_HEADER } from "./lib/smoke-fence.mjs";
import { LOCALES, SCREENS, VIEWPORTS, restoreWalkOutcome, screenFindings, summaryTable } from "./lib/restore-walk-rules.mjs";
import { localEnv, signInBrowser, testSessionConfig } from "./lib/test-session.mjs";

const origin = "https://adbrain.vanshul.com";
const email = process.env.RESTORE_WALK_EMAIL;
const plant = process.argv.includes("--plant");
const outIndex = process.argv.indexOf("--out");
const outDir = outIndex > 0 ? process.argv[outIndex + 1] : null;
if (!email) throw new Error("Set RESTORE_WALK_EMAIL.");
if (outDir) mkdirSync(outDir, { recursive: true });

const errorTitles = LOCALES.map((locale) => pageStateWords(locale).errorTitle);
const results: { screen: string; viewport: string; locale: string; findings: string[] }[] = [];
const writes: string[] = [];
const env = await localEnv();
const browser = await chromium.launch({ headless: true });

async function visit(page: Page, path: string, planted: boolean) {
  const consoleErrors: string[] = [];
<<<<<<< Updated upstream
  const onConsole = (message: { type(): string; text(): string }) => { if (message.type() === "error" && !message.text().includes("ERR_BLOCKED_BY_CLIENT")) consoleErrors.push(message.text()); }; // our own blocked writes, not an app error
=======
  const onConsole = (message: { type(): string; text(): string }) => { if (message.type() === "error" && !message.text().includes("net::ERR_BLOCKED_BY_CLIENT")) consoleErrors.push(message.text()); }; // the walk's own blocked writes (#3352)
>>>>>>> Stashed changes
  const onPageError = (error: Error) => consoleErrors.push(error.message);
  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  const response = await page.goto(`${origin}${path}`, { waitUntil: "networkidle" }).catch(() => null);
  if (planted) {
    await page.evaluate(() => {
      console.error("planted");
      const wide = document.createElement("div");
      wide.style.cssText = "width:3000px;height:4px";
      const bare = document.createElement("button");
      document.body.append(wide, bare);
    });
  }
  const text = await page.locator("body").innerText().catch(() => "");
  const overflowPx = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const { violations } = await new AxeBuilder({ page }).analyze();
  page.off("console", onConsole);
  page.off("pageerror", onPageError);
  return { status: response?.status() ?? 0, text, consoleErrors, violations, overflowPx };
}

try {
  for (const viewport of VIEWPORTS) {
    for (const locale of LOCALES) {
      const context = await browser.newContext({ serviceWorkers: "block", viewport, isMobile: viewport.width < 600, hasTouch: viewport.width < 600 });
      context.setDefaultTimeout(45_000);
      await context.route("**/*", (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) { writes.push(`${request.method()} ${url.pathname}`); return route.abort("blockedbyclient"); }
        if (url.origin !== origin) return route.fallback();
        return route.fallback({ headers: { ...request.headers(), [SMOKE_FENCE_HEADER]: "draft-only" } });
      });
      await signInBrowser(context, origin, email, { config: testSessionConfig(env, origin) });
      await context.addCookies([{ name: PAGE_STATE_LOCALE_COOKIE, value: locale, url: origin }]);
      const page = await context.newPage();
      for (const screen of SCREENS) {
        let path = screen.path;
        if (!path) {
          await page.goto(`${origin}/campaigns`, { waitUntil: "networkidle" }).catch(() => null);
          path = await page.locator("a[href^='/campaigns/']").first().getAttribute("href").catch(() => null);
          if (!path) continue;
        }
        const seen = await visit(page, path, plant && screen.key === "home");
        const findings = screenFindings({ ...seen, errorTitles });
        results.push({ screen: screen.key, viewport: viewport.name, locale, findings });
        console.log(`${findings.length ? "FAIL" : "PASS"} ${screen.key} ${viewport.name} ${locale}${findings.length ? ` (${findings.join("; ")})` : ""}`);
        if (outDir) await page.screenshot({ path: `${outDir}/${screen.key}-${viewport.name}-${locale}.png`, fullPage: true });
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}

console.log(`\n${summaryTable(results)}\n`);
if (writes.length) console.log(`Blocked write attempts: ${writes.join(", ")}`);
const outcome = restoreWalkOutcome({ skipped: false, results, metaWrites: writes });
console.log(outcome.message);
process.exitCode = outcome.exitCode;
