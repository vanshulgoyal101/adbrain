// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import hi from "../messages/hi.json";
import { ActivationReviewPanel } from "@/components/campaigns/activation-review-panel";
import { PrepareReviewPanel } from "@/components/campaigns/prepare-review-panel";
import { campaignsTranslator } from "@/i18n/words";

vi.mock("next/link", () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));

const words = { locale: "hi" as const, messages: hi.campaigns };
const tc = campaignsTranslator(words);
const noop = () => {};
const campaign = { id: "c1", name: "Mohali", daily_budget: 300 } as never;
const funding = { spendCapPaise: 1_000_000, amountSpentPaise: 0, committed: { runs: 1, remainingPaise: 20_000 } } as never;

afterEach(cleanup);

describe("Launch review panels in Hindi (#3192)", () => {
  it("says the activation review in Hindi", () => {
    render(<ActivationReviewPanel tc={tc} locale="hi" panelRef={{ current: null }} campaign={campaign} connection={null}
      delivery={{ campaign: { id: "1", status: "PAUSED", effectiveStatus: "PAUSED" }, adSets: [], ads: [] } as never} funding={funding} capped ready funded digest="d" cap={null} capPaise={60_000} capDays={2}
      onCapDays={noop} keptPaused={["a"]} learningWarnings={[]} spendLimitRequired={false} statusChanging={false} adsHref="https://x" onRefresh={noop} onActivate={noop} onCancel={noop} />);
    expect(screen.getByText(hi.campaigns.activation.runFor, { exact: false })).toBeTruthy();
    expect(screen.getByRole("button", { name: hi.campaigns.activation.approveTotal })).toBeTruthy();
    expect(screen.getByText(hi.campaigns.activation.staysPaused)).toBeTruthy();
    expect(screen.getByText(/^Meta पर फ़ंड: ₹600.*की सीमा के लिए.*के बाद/)).toBeTruthy();
    expect(screen.getByRole("button", { name: hi.campaigns.activation.cancel })).toBeTruthy();
  });

  it("says the send-to-Meta review in Hindi", () => {
    const review = { canCreatePaused: true, planHash: "h", blockers: [], planWarnings: [], totalDailyBudgetRupees: 300, perAdSetDailyBudgetRupees: 300 } as never;
    const draft = { input: { creativeIds: [], destination: "lead_form", targeting: {} } } as never;
    render(<PrepareReviewPanel tc={tc} campaignWords={words as never} whatsappLinkUrl="https://wa.me/1" business={{ id: "b", name: "B" } as never} campaigns={[]} results={{}}
      prepareReview={{ status: "ready", draft, connection: {} as never, review }} panelRef={{ current: null }} selectedCount={1} budget={300}
      preparing={false} creating={false} rewritingAsks={false} operation={{ state: "failed" } as never} operationChecking={false} recoveryPending={false} sendingNew={false}
      placedError={null} placedErrorRef={{ current: null }} adsFor={() => []} adsLanguage={(() => "en") as never} openConnect={noop} switchDestination={noop} jumpToFix={noop}
      prepareManualCampaign={async () => {}} loadPrepareReview={async () => {}} checkExistingOperation={async () => {}} createPreparedCampaign={async () => {}}
      rewriteQuotedAsks={async () => {}} startNewCampaign={noop} switchToWhatsApp={noop} editMessage={noop} />);
    expect(screen.getByText(hi.campaigns.review.opFailed)).toBeTruthy();
  });
});
