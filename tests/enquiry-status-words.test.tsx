// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import { EnquiryStatusNotice } from "@/components/enquiry-erasure";
import { FollowUpEditor } from "@/components/lead-inbox/follow-up-editor";
import { LeadToolbar } from "@/components/lead-inbox/toolbar";
import { leadRowInfo } from "@/components/lead-inbox/row-info";
import { enquiriesTranslator } from "@/i18n/words";
import { workflowStatuses, type WorkflowStatus } from "@/lib/leads/filters";
import { replyConfirmation } from "@/lib/alerts/reply-text";
import type { Lead } from "@/lib/types";

afterEach(cleanup);

// #3308: one word per status, from `enquiries.status.*`, on every screen that names it.
describe.each([["en", en.enquiries], ["hi", hi.enquiries]] as const)("enquiry status words in %s", (locale, enquiries) => {
  const words = { locale, messages: enquiries } as never;
  const t = enquiriesTranslator(words);
  const word = (status: WorkflowStatus) => enquiries.status[status];
  const lead = { id: "l1", full_name: "Asha", created_at: "2026-12-01T10:00:00Z", created_time: "2026-12-01T10:00:00Z", meta_lead_id: "123", workflow_status: "new" } as unknown as Lead;
  const noop = () => {};

  it("the filter and the follow-up editor list every status by its word", () => {
    render(<LeadToolbar t={t} query="" setQuery={noop} contactFilter="all" setContactFilter={noop} status="all" setStatus={noop} campaign="" setCampaign={noop} campaigns={[]} sort="newest" setSort={noop}
      filtersOpen setFiltersOpen={noop} activeFilters={0} hasFilters={false} realShown={0} total={0} loading={false} showClear={false} onClear={noop} searchField={{ current: null }} />);
    render(<FollowUpEditor lead={lead} t={t} dirty={false} saving={false} saved={false} saveError={null} draftStatus="new" setDraftStatus={noop} draftNote="" setDraftNote={noop}
      setSaved={noop} editorField={{ current: null }} onSubmit={noop} onClose={noop} />);
    for (const status of workflowStatuses) expect(screen.getAllByRole("option", { name: word(status) }), status).toHaveLength(2);
  });

  it("the list row says the same word", () => {
    const row = (current: WorkflowStatus, first: string | null = null) => leadRowInfo(lead, {
      first, current, whenLabel: () => "", t, words, businessName: "B", offer: null, vertical: null, language: locale, ownPhotos: false,
    }).stateLabel;
    expect(row("new")).toBe(word("new"));
    expect(row("qualified")).toBe(word("qualified"));
    expect(row("booked")).toBe(word("booked"));
    expect(row("customer")).toBe(word("customer"));
    expect(row("closed")).toBe(word("closed"));
  });

  it("the Not interested button and the status notice say the same word", () => {
    render(<EnquiryStatusNotice notice={{ lead, previous: "closed", status: "new", undone: true }} marking={false} onUndo={noop} words={words} />);
    expect(screen.getByRole("status").textContent?.toLowerCase()).toContain(word("closed").toLowerCase());
  });

  it("the WhatsApp reply 1 and 2 confirm with the status words (Qualified, Not interested)", () => {
    expect(replyConfirmation("marked_real", locale)).toContain(word("qualified"));
    expect(replyConfirmation("marked_not_real", locale)).toContain(word("closed"));
    expect(replyConfirmation("unchanged", locale)).toBeTruthy();
  });
});
