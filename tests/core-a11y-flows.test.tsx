// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreativeCard } from "@/components/studio-creative-card";
import { LeadDetailPane, type LeadDetailInfo } from "@/components/lead-inbox/detail-pane";
import { ManagedOnboarding } from "@/components/managed/managed-onboarding";
import { MetaConnectDialog } from "@/components/meta-connect/meta-connect-dialog";
import { ConnectedStep } from "@/components/meta-connect/connected-step";
import { DisconnectedStep } from "@/components/meta-connect/disconnected-step";
import { RecoveryStep } from "@/components/meta-connect/recovery-step";
import { SelectionStep } from "@/components/meta-connect/selection-step";
import { NoticesProvider } from "@/i18n/notices";
import { enquiriesTranslator } from "@/i18n/words";
import hi from "../messages/hi.json";
import type { AttemptDTO, ConnectionDTO } from "@/lib/meta/connect-contracts";
import type { Business, Creative, Lead } from "@/lib/types";

// #3196: Connect Meta (each step), Onboarding, the Studio creative card and the Enquiries detail pane have no serious or critical accessibility violation, in English and Hindi.
vi.mock("@/app/(app)/studio/actions", () => ({ setCreativeStatus: vi.fn(async () => ({ ok: true })), updateCreativeCopy: vi.fn(), regenerateCreative: vi.fn(), deleteCreative: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ storage: { from: vi.fn() }, from: vi.fn() }) }));

async function seriousViolations(container: HTMLElement) {
  expect(container.textContent?.length).toBeGreaterThan(20);
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  return result.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
}

const hindi = (ui: React.ReactNode) => <NoticesProvider words={{ locale: "hi", messages: hi.notices } as never}>{ui}</NoticesProvider>;
const both = (ui: React.ReactNode): [string, React.ReactNode][] => [["English", ui], ["Hindi", hindi(ui)]];

const none = { state: "unknown", blockers: [] } as const;
const capabilities = { canReadInsights: none, canReadLeads: none, canCreatePaused: none, canActivate: none };
const assets = { metaBusinessId: "100", adAccountId: "act_1", accountName: "Solaride ads", pageId: "200", pageName: "Solaride", currency: "INR" };
const connection = { businessId: "11111111-1111-4111-8111-111111111111", generation: 1, authorization: "connected", selected: assets, capabilities, checkedAt: null } as unknown as ConnectionDTO;
const attempt = {
  attemptId: "22222222-2222-4222-8222-222222222222", businessId: connection.businessId, intent: "connect", expiresAt: "2030-01-01T00:00:00Z", revision: 1,
  state: "selection_required", discoveryComplete: true, connection: null,
  candidates: [{ pairId: "p1", assets, eligible: true, blockers: [] }, { pairId: "p2", assets: { ...assets, accountName: "Other ads", pageId: "300", pageName: "Other" }, eligible: false, blockers: [{ code: "UNAVAILABLE", message: "This Page cannot run ads.", action: null }] }],
  blockers: [{ code: "UNAVAILABLE", message: "Meta needs a payment method.", action: { kind: "open_meta", url: "https://business.facebook.com/billing", label: "Open Meta billing" } }],
} as unknown as AttemptDTO;

const business = { id: "b1", name: "Solaride", vertical: "solar", languages: ["English"], locations: ["Jaipur"] } as unknown as Business;
const creative = { id: "c1", headline: "Solar survey, free", primary_text: "Book a visit.", description: "Free survey", status: "draft", angle: "Offer", image_url: "https://example.com/a.png", cta: "LEARN_MORE" } as unknown as Creative;
const lead = { id: "l1", full_name: "Asha", phone: "+919800000000", status: "new", created_at: "2026-12-01T00:00:00Z", raw: {} } as unknown as Lead;
const detail: LeadDetailInfo = { name: "Asha", state: "new", stateLabel: "New", meta: "2h ago", first: "contacted", current: "new", whatsapp: "919800000000", choices: { kind: "generic" } as never, replyText: "Hello Asha" };

beforeEach(() => { Object.defineProperty(HTMLElement.prototype, "scrollTo", { configurable: true, value: vi.fn() }); });
afterEach(() => vi.unstubAllGlobals());

describe("Connect Meta steps are accessible (#3196)", () => {
  for (const [lang, ui] of both(<DisconnectedStep onConnect={vi.fn()} />)) {
    it(`Disconnected, ${lang}`, async () => { expect(await seriousViolations(render(ui).container)).toEqual([]); });
  }
  for (const [lang, ui] of both(<SelectionStep attempt={attempt} selectedPairId="p1" requiresReplacementConfirmation onSelect={vi.fn()} onConfirm={vi.fn()} onUseAnother={vi.fn()} />)) {
    it(`Selection, ${lang}`, async () => { expect(await seriousViolations(render(ui).container)).toEqual([]); });
  }
  for (const [lang, ui] of both(<RecoveryStep attempt={attempt} needsReconnect onRetry={vi.fn()} onReconnect={vi.fn()} />)) {
    it(`Recovery, ${lang}`, async () => { expect(await seriousViolations(render(ui).container)).toEqual([]); });
  }
  for (const [lang, ui] of both(<ConnectedStep connection={connection} selected={assets as never} reviewActivation onContinue={vi.fn()} onChange={vi.fn()} />)) {
    it(`Connected, ${lang}`, async () => { expect(await seriousViolations(render(ui).container)).toEqual([]); });
  }
  for (const [lang, ui] of both(<MetaConnectDialog businessId={connection.businessId} intent={{ kind: "setup" }} open onClose={vi.fn()} onConnected={vi.fn()}
    client={{ status: vi.fn(async () => connection) } as never} />)) {
    it(`the dialog, ${lang}`, async () => {
      const { container } = render(ui);
      await act(async () => { await Promise.resolve(); });
      await screen.findAllByRole("button");
      expect(await seriousViolations(container)).toEqual([]);
    });
  }
});

describe("Onboarding is accessible (#3196)", () => {
  const progress = {
    customer: { pay: "done", page: "current", whatsapp: "waiting", card: "waiting" },
    background: { account: "working", page: "waiting", whatsapp: "waiting", card: "waiting" },
    ready: false, failed: null,
  } as never;
  const steps = { pay: <p>Paid</p>, page: <button type="button">Choose Page</button>, whatsapp: <p>Later</p>, card: <p>Later</p> };
  for (const [lang, ui] of both(<ManagedOnboarding progress={progress} steps={steps} />)) {
    it(lang, async () => { expect(await seriousViolations(render(ui).container)).toEqual([]); });
  }
});

describe("Studio creative card is accessible (#3196)", () => {
  for (const locale of ["en", "hi"] as const) {
    it(locale, async () => {
      const ui = <CreativeCard business={business} locale={locale} creative={creative} onChange={vi.fn()} onDelete={vi.fn()} onPreview={vi.fn()} />;
      expect(await seriousViolations(render(locale === "hi" ? hindi(ui) : ui).container)).toEqual([]);
    });
  }
});

describe("Enquiries detail pane is accessible (#3196)", () => {
  for (const [lang, words] of [["English", undefined], ["Hindi", { locale: "hi", messages: hi.enquiries } as never]] as const) {
    it(lang, async () => {
      const { container } = render(<LeadDetailPane lead={lead} detail={detail} answers={[{ question: "Roof size?", answer: "800 sq ft" }]} t={enquiriesTranslator(words)}
        saving={false} marking={false} whatsappAction={(cls, content) => <a className={cls} href="https://wa.me/919800000000">{content}</a>} markContacted={vi.fn()} setCustomer={vi.fn()} deleteLead={vi.fn()} />);
      expect(await seriousViolations(container)).toEqual([]);
    });
  }
});
