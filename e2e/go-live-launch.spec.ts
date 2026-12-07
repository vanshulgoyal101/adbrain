import { test, expect } from "@playwright/test";
import { buildFixture, expectNoOverflow, expectRupeeInAppFont, ORIGIN, serveFixture, type Built } from "./support/component-fixture";

// #3491: the Go live panel's launch states (#3426, #3373) rendered by the real component with the Meta flow stubbed:
// no Meta calls, no AI runs, every origin except the fixture denied. Shots go to the test output for the PR.
let built: Built;

test.beforeAll(async () => {
  built = await buildFixture("go-live-fixture.tsx", `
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
      `, {
    "^next/navigation$": "export const useRouter = () => ({ push() {}, refresh() {} }); export const unstable_rethrow = (e) => { throw e; };",
    "whatsapp-template-actions$": "export const saveWhatsAppTemplate = async () => ({});",
    "meta-connect-dialog$": "export const MetaConnectDialog = () => null;",
    "meta-connect-ui/client$": "export const createMetaConnectClient = () => ({});",
    "campaign/setup-go-live-flow$": `
          const scenario = new URLSearchParams(location.search).get("state");
          const numbers = [{ masked: "+91 ••••• 3210", source: "page", choiceId: "a".repeat(64) }, { masked: "+91 ••••• 0874", source: "business", choiceId: "b".repeat(64) }];
          export async function goLive(_deps, _input, onStep) {
            onStep("create");
            if (scenario === "busy") return new Promise(() => {});
            if (scenario === "failed") return { kind: "failed", message: "Meta is busy. Nothing was spent. Try again in a minute." };
            return { kind: "choose_number", numbers, preferred: numbers[0] };
          }
        `,
  });
});

const states = ["idle", "busy", "failed", "choose"] as const;

for (const lang of ["en", "hi"] as const) {
  for (const width of [360, 1280]) {
    for (const state of states) {
      test(`Go live ${state} at ${width}px in ${lang}`, async ({ page }, testInfo) => {
        const unexpected = await serveFixture(page, built);
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${ORIGIN}/?lang=${lang}&state=${state}`);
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

        await expectRupeeInAppFont(page);
        await expectNoOverflow(page, width);
        await page.screenshot({ path: testInfo.outputPath(`go-live-${state}-${width}-${lang}.png`), fullPage: true });
        expect(unexpected).toEqual([]);
      });
    }
  }
}
