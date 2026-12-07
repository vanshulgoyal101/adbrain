import { test, expect } from "@playwright/test";
import { buildFixture, expectNoOverflow, expectRupeeInAppFont, ORIGIN, serveFixture, type Built } from "./support/component-fixture";

// #3497 (#3383): the Campaigns list states, rendered by the real component with Meta and the server stubbed:
// no Meta calls, no AI runs, every origin except the fixture denied. Shots go to the test output for the PR.
// The Meta account problem banner (#3321) is not stored yet (TODO(#3321) in the dashboard page), so it has no state here.
let built: Built;

test.beforeAll(async () => {
  built = await buildFixture("campaigns-fixture.tsx", `
    import { createRoot } from "react-dom/client";
    import { Campaigns } from "@/components/campaigns";
    import en from "@root/messages/en.json";
    import hi from "@root/messages/hi.json";
    const params = new URLSearchParams(location.search);
    const locale = params.get("lang") === "hi" ? "hi" : "en";
    const state = params.get("state");
    const business = { id: "11111111-1111-4111-8111-111111111111", owner_id: "owner-1", name: "Solar installer", locations: ["Jaipur"] };
    // Launched by AdBrain: its ad sets and ads on record, so it can be paused and resumed here.
    const base = {
      id: "campaign-1", name: "Rooftop solar", status: "active", objective: "leads", daily_budget: 300, meta_campaign_id: "120252972379040526", meta_ad_account_id: "act_999",
      meta_page_id: "page_1", meta_connection_generation: 1, meta_adset_id: "set-1", meta_ad_ids: ["ad-1"],
      raw: { source: "campaign_operation", metaResult: { campaignId: "120252972379040526", adSetIds: ["set-1"], adIds: ["ad-1"] } },
    };
    const campaign = { ...base, status: state === "paused" ? "paused" : "active" };
    const result = { campaign_id: base.id, impressions: 1200, clicks: 40, leads: 3, cpl: 93, spend: 280, fetched_at: new Date().toISOString() };
    localStorage.setItem("campaign-sync:owner-1:" + business.id + ":act_999", String(Date.now()));
    createRoot(document.getElementById("root")).render(
      <main className="mx-auto w-full max-w-[1296px] px-4 py-6 md:p-12">
        <Campaigns business={business} approved={[]} initialCampaigns={[campaign]} initialResults={state === "learning" ? {} : { [base.id]: result }}
          leadForms={[]} leadFormError={null} metaReady={false} adAccountId="act_999"
          campaignWords={{ locale, messages: (locale === "hi" ? hi : en).campaigns }} verdictWords={{ locale, messages: (locale === "hi" ? hi : en).verdict }} />
      </main>);
  `, {
    "^next/navigation$": "export const useRouter = () => ({ push() {}, refresh() {} }); export const usePathname = () => '/campaigns'; export const useSearchParams = () => new URLSearchParams(); export const unstable_rethrow = (e) => { throw e; };",
    "meta-connect-dialog$": "export const MetaConnectDialog = () => null;",
    "studio/actions$": "export const updateCreativeCopy = async () => ({}), setCreativeStatus = async () => ({}), deleteCreative = async () => ({});",
    "whatsapp-template-actions$": "export const saveWhatsAppTemplate = async () => ({});",
    "campaign-chat$": "export const CampaignChat = () => null;",
    "meta-connect-ui/client$": "export const createMetaConnectClient = () => ({ drafts: async () => [], status: async () => ({ authorization: 'disconnected' }) }); export class MetaConnectClientError extends Error {}",
  });
});

const states = ["active", "paused", "learning", "busy", "failed"] as const;
const rawMetaError = /\(#\d+\)|OAuthException|Graph API|error_subcode|"error"/i;

for (const lang of ["en", "hi"] as const) {
  for (const width of [360, 1280]) {
    for (const state of states) {
      test(`Campaigns ${state} at ${width}px in ${lang}`, async ({ page }, testInfo) => {
        const unexpected = await serveFixture(page, built, (url, method) => {
          if (/^\/api\/campaigns\/[\w-]+$/.test(url.pathname) && method === "PATCH") return "hang";
          if (/\/refresh$/.test(url.pathname)) return { status: 502, contentType: "application/json", body: "{}" };
          if (url.pathname.startsWith("/api/")) return { contentType: "application/json", body: "{}" };
        });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${ORIGIN}/?lang=${lang}&state=${state}`);
        const card = page.locator("article").first();
        await expect(card, unexpected.join("\n")).toBeVisible();
        const control = card.locator("button[data-product-event='campaign.pause'], button[data-product-event='campaign.review']");
        await expect(control).toBeEnabled();

        if (state === "active") await expect(card).toContainText("₹93");
        if (state === "paused") await expect(control).toHaveAttribute("data-product-event", "campaign.review");
        if (state === "learning") await expect(card.locator("button[aria-label]").first()).toBeVisible();
        if (state === "busy") {
          await control.click();
          const confirm = page.getByRole("dialog").getByRole("button").last();
          if (await confirm.isVisible().catch(() => false)) await confirm.click();
          await expect(control).toBeDisabled();
          await expect(control.locator("svg.animate-spin")).toBeVisible();
          await expect(control).not.toHaveText("");
        }
        if (state === "failed") {
          await card.locator("button[aria-label]").first().click();
          const alert = card.getByRole("alert");
          await expect(alert).toBeVisible();
          expect(await alert.innerText()).not.toMatch(rawMetaError);
        }
        expect(await card.innerText()).not.toMatch(rawMetaError);

        await page.evaluate(() => document.fonts.ready);
        if (state !== "learning") await expectRupeeInAppFont(page);
        await expectNoOverflow(page, width);
        await page.screenshot({ path: testInfo.outputPath(`campaigns-${state}-${width}-${lang}.png`), fullPage: true });
        expect(unexpected).toEqual([]);
      });
    }
  }
}
