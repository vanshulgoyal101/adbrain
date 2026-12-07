import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, type Page, type Route } from "@playwright/test";
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

// Component fixtures (#3491, #3497): the real component bundled with esbuild, its server and Meta edges stubbed,
// served from one fake origin; every other origin is denied, so no Meta call or AI run can happen.
export const ORIGIN = "http://component.test";

export interface Built { script: string; css: string }
type Answer = Parameters<Route["fulfill"]>[0] | "hang" | undefined;

/** `stubs` maps a module path pattern to the source that replaces it. */
export async function buildFixture(sourcefile: string, contents: string, stubs: Record<string, string>): Promise<Built> {
  const root = process.cwd();
  const entries = Object.entries(stubs);
  const bundle = await build({
    stdin: { resolveDir: root, loader: "tsx", sourcefile, contents },
    plugins: [{
      name: "fixture-stubs",
      setup(b) {
        entries.forEach(([pattern, source], index) => {
          b.onResolve({ filter: new RegExp(pattern) }, () => ({ path: `stub-${index}`, namespace: "stub" }));
          b.onLoad({ filter: new RegExp(`^stub-${index}$`), namespace: "stub" }, () => ({ contents: source, loader: "tsx", resolveDir: root }));
        });
      },
    }],
    alias: { "@": path.join(root, "src"), "@root": root },
    external: ["node:*", "@opentelemetry/api"],
    bundle: true, write: false, format: "iife", platform: "browser", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
  });
  const cssPath = path.join(root, "src/app/globals.css");
  const css = (await postcss([tailwind()]).process(await readFile(cssPath, "utf8"), { from: cssPath })).css;
  return { script: bundle.outputFiles[0].text, css };
}

/** Serves the fixture page, the app font files and the `api` answers; returns what it had to deny. */
export async function serveFixture(page: Page, built: Built, api?: (url: URL, method: string) => Answer): Promise<string[]> {
  const unexpected: string[] = [];
  page.on("pageerror", (error) => unexpected.push(`pageerror: ${error.message}`));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== ORIGIN) { unexpected.push(url.href); return route.abort(); }
    if (url.pathname === "/") return route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html><head><link rel="stylesheet" href="/styles.css"><script defer src="/bundle.js"></script></head><body><div id="root"></div></body></html>',
    });
    if (url.pathname === "/styles.css") return route.fulfill({ contentType: "text/css", body: built.css });
    if (url.pathname === "/bundle.js") return route.fulfill({ contentType: "text/javascript", body: built.script });
    if (/^\/node_modules\/@fontsource-variable\/[\w-]+\/files\/[\w-]+\.woff2$/.test(url.pathname)) {
      return route.fulfill({ path: path.join(process.cwd(), url.pathname), contentType: "font/woff2" });
    }
    const answer = api?.(url, route.request().method());
    if (answer === "hang") return;
    if (answer) return route.fulfill(answer);
    unexpected.push(url.href);
    return route.abort();
  });
  return unexpected;
}

/** The first ₹ on the page is drawn in DM Sans (the app font), not a fallback. */
export async function expectRupeeInAppFont(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const rupee = await page.locator("main, body").first().evaluate(async () => {
    const node = document.evaluate("//*[contains(text(),'₹')]", document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as HTMLElement;
    await document.fonts.load('16px "DM Sans Variable"', "₹");
    return { family: getComputedStyle(node).fontFamily, loaded: document.fonts.check('16px "DM Sans Variable"', "₹") };
  });
  expect(rupee.family.startsWith('"DM Sans Variable"')).toBe(true);
  expect(rupee.loaded).toBe(true);
}

export async function expectNoOverflow(page: Page, width: number) {
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  const wide = scrollWidth <= width ? [] : await page.evaluate((limit) => [...document.querySelectorAll("*")]
    .filter((el) => el.getBoundingClientRect().right > limit + 0.5).map((el) => el.tagName + "." + String(el.className).slice(0, 60)), width);
  expect(wide, "elements past the viewport").toEqual([]);
  expect(scrollWidth).toBeLessThanOrEqual(width);
}
