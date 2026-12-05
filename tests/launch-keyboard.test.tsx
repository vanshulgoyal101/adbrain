// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import { PrepareReviewPanel } from "@/components/campaigns/prepare-review-panel";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { campaignsTranslator } from "@/i18n/words";

vi.mock("next/link", () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));

afterEach(cleanup);

const noop = () => {};
const review = { canCreatePaused: true, planHash: "h", blockers: [], planWarnings: [], totalDailyBudgetRupees: 300, perAdSetDailyBudgetRupees: 300 } as never;
const draft = { input: { creativeIds: [], destination: "lead_form", targeting: {} } } as never;

function Panel({ words, create, creating }: { words: { locale: "en" | "hi"; messages: typeof en.campaigns }; create: () => Promise<unknown>; creating: boolean }) {
  const tc = campaignsTranslator(words);
  return <PrepareReviewPanel tc={tc} campaignWords={words as never} whatsappLinkUrl="https://wa.me/1" business={{ id: "b", name: "B" } as never} campaigns={[]} results={{}}
    prepareReview={{ status: "ready", draft, connection: {} as never, review }} panelRef={{ current: null }} selectedCount={1} budget={300}
    preparing={false} creating={creating} rewritingAsks={false} operation={null} operationChecking={false} recoveryPending={false} sendingNew={false}
    placedError={null} placedErrorRef={{ current: null }} adsFor={() => []} adsLanguage={(() => "en") as never} openConnect={noop} switchDestination={noop} jumpToFix={noop}
    prepareManualCampaign={async () => {}} loadPrepareReview={async () => {}} checkExistingOperation={async () => {}} createPreparedCampaign={create}
    rewriteQuotedAsks={async () => {}} startNewCampaign={noop} switchToWhatsApp={noop} editMessage={noop} />;
}

function Opener({ labels, onResult }: { labels: { title: string; confirm: string; cancel: string; open: string }; onResult: (value: boolean) => void }) {
  const [ask, dialog] = useConfirm();
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button type="button" disabled={busy} onClick={async () => { const ok = await ask({ title: labels.title, confirmLabel: labels.confirm, cancelLabel: labels.cancel }); if (ok) setBusy(true); onResult(ok); }}>{labels.open}</button>
      {dialog}
    </>
  );
}

describe.each([["en", en], ["hi", hi]] as const)("Launch by keyboard (%s, #3220)", (locale, messages) => {
  const words = { locale, messages: messages.campaigns } as never;

  it("Tab reaches Send to Meta and Enter sends once; the button is disabled while sending", async () => {
    const user = userEvent.setup();
    const create = vi.fn(async () => {});
    const { rerender } = render(<Panel words={words} create={create} creating={false} />);
    const send = screen.getByRole("button", { name: messages.campaigns.review.sendToMeta });
    for (let i = 0; i < 20 && document.activeElement !== send; i += 1) await user.tab();
    expect(document.activeElement).toBe(send);
    await user.keyboard("{Enter}");
    expect(create).toHaveBeenCalledTimes(1);
    rerender(<Panel words={words} create={create} creating />);
    const sending = screen.getByRole("button", { name: messages.campaigns.review.sending });
    expect((sending as HTMLButtonElement).disabled).toBe(true);
    await user.keyboard("{Enter}");
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("the confirm dialog takes focus, traps Tab, Escape cancels and returns focus to the opener", async () => {
    const user = userEvent.setup();
    const onResult = vi.fn();
    const labels = { title: messages.campaigns.review.sendToMeta, confirm: messages.campaigns.review.sendToMeta, cancel: messages.campaigns.activation.cancel, open: "open" };
    render(<Opener labels={labels} onResult={onResult} />);
    const opener = screen.getByRole("button", { name: "open" });
    await user.tab();
    expect(document.activeElement).toBe(opener);
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: labels.title });
    expect(dialog.contains(document.activeElement)).toBe(true);
    for (let i = 0; i < 6; i += 1) { await user.tab(); expect(dialog.contains(document.activeElement)).toBe(true); }
    await user.keyboard("{Escape}");
    expect(onResult).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("Enter on the confirm button resolves once", async () => {
    const user = userEvent.setup();
    const onResult = vi.fn();
    const labels = { title: "t", confirm: "ok-btn", cancel: "no-btn", open: "open" };
    render(<Opener labels={labels} onResult={onResult} />);
    await user.tab();
    await user.keyboard("{Enter}");
    await screen.findByRole("dialog");
    const confirm = screen.getByRole("button", { name: "ok-btn" });
    for (let i = 0; i < 4 && document.activeElement !== confirm; i += 1) await user.tab();
    expect(document.activeElement).toBe(confirm);
    await user.keyboard("{Enter}{Enter}");
    expect(onResult).toHaveBeenCalledExactlyOnceWith(true);
  });
});
