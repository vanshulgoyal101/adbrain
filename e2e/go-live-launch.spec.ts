import { readFile } from "node:fs/promises";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

// #3491: the Go live panel's launch states (#3426, #3373) rendered by the real component with the Meta flow stubbed:
// no Meta calls, no AI runs, every origin except the fixture denied. Shots go to the test output for the PR.
let script: string;
let css: string;

test.beforeAll(async () => {
  const root = process.cwd();
  const stub = (contents: string): import("esbuild").OnLoadResult => ({ contents, loader: "tsx", resolveDir: root });
  const bundle = await build({
    stdin: {
      resolveDir: root, loader: "tsx", sourcefile: "go-live-fixture.tsx",
      contents: `
        import { createRoot } from "react-dom/client";
        import { SetupGoLive } from "@/components/setup-go-live";
        import en from "@root/messages/en.json";
        import hi from "@root/messages/hi.json";
        const params = new URLSearchParams(location.search);
        const locale = params.get("lang") === "hi" ? "hi" : "en";
        const words = locale === "hi" ? { locale, messages: hi.setup } : { locale, messages: en.setup };
        const business = { id: "b1", name: "Spine Care", locations: ["Jaipur", "Ajmer"] };
        const ads = [{ id: "a", headline: "Ad a", image_url: "" }, { id: "b", headline: "Ad b", image_url: "" }];
        // The shell's <main>: 1296px max, 48px padding, 16px under 768px.
        createRoot(document.getElementById("root")).render(
          <main className="mx-auto w-full max-w-[1296px] px-4 py-6 md:p-12">
            <SetupGoLive business={business} ads={ads} pageConnected funding="managed" whatsappNumber="+91 ••••• 3210"
              weeklyCap={{ capRupees: null, active: [] }} words={words} />
          </main>);
      `,
    },
    plugins: [{
      name: "go-live-stubs",
      setup(b) {
        b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: "next-navigation-stub", namespace: "stub" }));
        b.onResolve({ filter: /whatsapp-template-actions$/ }, () => ({ path: "actions-stub", namespace: "stub" }));
        b.onResolve({ filter: /meta-connect-dialog$/ }, () => ({ path: "dialog-stub", namespace: "stub" }));
        b.onResolve({ filter: /meta-connect-ui\/client$/ }, () => ({ path: "client-stub", namespace: "stub" }));
        b.onResolve({ filter: /campaign\/setup-go-live-flow$/ }, () => ({ path: "flow-stub", namespace: "stub" }));
        b.onLoad({ filter: /^next-navigation-stub$/, namespace: "stub" }, () => stub("export const useRouter = () => ({ push() {}, refresh() {} }); export const unstable_rethrow = (e) => { throw e; };"));
        b.onLoad({ filter: /^actions-stub$/, namespace: "stub" }, () => stub("export const saveWhatsAppTemplate = async () => ({});"));
        b.onLoad({ filter: /^dialog-stub$/, namespace: "stub" }, () => stub("export const MetaConnectDialog = () => null;"));
        b.onLoad({ filter: /^client-stub$/, namespace: "stub" }, () => stub("export const createMetaConnectClient = () => ({});"));
        b.onLoad({ filter: /^flow-stub$/, namespace: "stub" }, () => stub(`
          const scenario = new URLSearchParams(location.search).get("state");
          const numbers = [{ masked: "+91 ••••• 3210", source: "page", choiceId: "a".repeat(64) }, { masked: "+91 ••••• 0874", source: "business", choiceId: "b".repeat(64) }];
          export async function goLive(_deps, _input, onStep) {
            onStep("create");
            if (scenario === "busy") return new Promise(() => {});
            if (scenario === "failed") return { kind: "failed", message: "Meta is busy. Nothing was spent. Try again in a minute." };
            return { kind: "choose_number", numbers, preferred: numbers[0] };
          }
        `));
      },
    }],
    alias: { "@": path.join(root, "src"), "@root": root },
    external: ["node:*", "@opentelemetry/api"],
    bundle: true, write: false, format: "iife", platform: "browser", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
  });
  script = bundle.outputFiles[0].text;
  const cssPath = path.join(root, "src/app/globals.css");
  css = (await postcss([tailwind()]).process(await readFile(cssPath, "utf8"), { from: cssPath })).css;
});

const states = ["idle", "busy", "failed", "choose"] as const;

for (const lang of ["en", "hi"] as const) {
  for (const width of [360, 1280]) {
    for (const state of states) {
      test(`Go live ${state} at ${width}px in ${lang}`, async ({ page }, testInfo) => {
        const unexpected: string[] = [];
        page.on("pageerror", (error) => unexpected.push(`pageerror: ${error.message}`));
        await page.route("**/*", async (route) => {
          const url = new URL(route.request().url());
          if (url.origin !== "http://component.test") { unexpected.push(url.href); return route.abort(); }
          if (url.pathname === "/") return route.fulfill({
            contentType: "text/html",
            body: '<!doctype html><html><head><link rel="stylesheet" href="/styles.css"><script defer src="/bundle.js"></script></head><body><div id="root"></div></body></html>',
          });
          if (url.pathname === "/styles.css") return route.fulfill({ contentType: "text/css", body: css });
          if (url.pathname === "/bundle.js") return route.fulfill({ contentType: "text/javascript", body: script });
          if (/^\/node_modules\/@fontsource-variable\/[\w-]+\/files\/[\w-]+\.woff2$/.test(url.pathname)) {
            return route.fulfill({ path: path.join(process.cwd(), url.pathname), contentType: "font/woff2" });
          }
          unexpected.push(url.href);
          return route.abort();
        });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`http://component.test/?lang=${lang}&state=${state}`);
        const main = page.getByRole("button", { name: /₹/ }).last();
        await expect(main, unexpected.join("\n")).toBeVisible();
        if (state !== "idle") await main.click();

        if (state === "busy") {
          const busy = page.locator("button[disabled]").filter({ has: page.locator("svg, [role=status]") }).last();
          await expect(busy).toBeVisible();
          await expect(busy).toBeDisabled();
          await expect(busy).not.toHaveText("");
          const opacity = await busy.evaluate((el) => getComputedStyle(el).opacity);
          expect(Number(opacity)).toBeGreaterThan(0.9);
        }
        if (state === "failed") await expect(page.getByRole("alert")).toContainText("Nothing was spent");
        if (state === "choose") await expect(page.getByRole("combobox")).toBeVisible();

        await page.evaluate(() => document.fonts.ready);
        // ₹ is drawn in DM Sans (the app font), not a fallback.
        const rupee = await page.locator("main, body").first().evaluate(async () => {
          const node = document.evaluate("//*[contains(text(),'₹')]", document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as HTMLElement;
          await document.fonts.load('16px "DM Sans Variable"', "₹");
          return { family: getComputedStyle(node).fontFamily, loaded: document.fonts.check('16px "DM Sans Variable"', "₹") };
        });
        expect(rupee.family.startsWith('"DM Sans Variable"')).toBe(true);
        expect(rupee.loaded).toBe(true);

        const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        const wide = scrollWidth <= width ? [] : await page.evaluate((limit) => [...document.querySelectorAll("*")]
          .filter((el) => el.getBoundingClientRect().right > limit + 0.5).map((el) => el.tagName + "." + String(el.className).slice(0, 60)), width);
        expect(wide, "elements past the viewport").toEqual([]);
        expect(scrollWidth).toBeLessThanOrEqual(width);
        await page.screenshot({ path: testInfo.outputPath(`go-live-${state}-${width}-${lang}.png`), fullPage: true });
        expect(unexpected).toEqual([]);
      });
    }
  }
}
