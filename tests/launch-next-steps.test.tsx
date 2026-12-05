// @vitest-environment jsdom
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import axe from "axe-core";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LaunchNextSteps } from "@/components/campaigns/launch-next-steps";
import { useActivationReview } from "@/components/campaigns/use-activation-review";
import { NoticesProvider, useNotices } from "@/i18n/notices";
import { campaignsTranslator } from "@/i18n/words";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

/** #3264: after a successful (mocked) launch the owner reads what happens next, in their language. */
const locales = { en: { locale: "en", notices: en.notices, campaigns: en.campaigns }, hi: { locale: "hi", notices: hi.notices, campaigns: hi.campaigns } } as const;
const campaign = { id: "22222222-2222-4222-8222-222222222222", business_id: "11111111-1111-4111-8111-111111111111", daily_budget: 300, meta_campaign_id: "9" } as never;
const connection = { generation: 1, selected: { metaBusinessId: "m", adAccountId: "act_1", accountName: "A", pageId: "p", pageName: "P", currency: "INR", timezoneName: "Asia/Kolkata" } } as never;
const delivery = {
  campaign: { id: "9", status: "PAUSED", effectiveStatus: null },
  adSets: [{ id: "1", status: "ACTIVE", effectiveStatus: null, dailyBudgetPaise: 30000, pageId: "p", destinationType: null, targeting: {} }],
  ads: [{ id: "2", status: "ACTIVE", effectiveStatus: null, adSetId: "1", creativeId: "c" }],
};

afterEach(() => vi.unstubAllGlobals());

describe.each(Object.keys(locales) as (keyof typeof locales)[])("launch next steps (%s)", (lang) => {
  const l = locales[lang];
  const wrapper = ({ children }: { children: ReactNode }) => <NoticesProvider words={{ locale: l.locale, messages: l.notices } as never}>{children}</NoticesProvider>;

  it("says what happens next and has one button, with no serious accessibility violation", async () => {
    const onDone = vi.fn();
    const { container } = render(<LaunchNextSteps onDone={onDone} />, { wrapper });
    const m = l.notices.launchNext;
    for (const text of [m.title, m.review, m.first, m.alerts]) expect(screen.getByText(text)).toBeInTheDocument();
    if (lang === "hi") expect(m.cta).toMatch(/[\u0900-\u097F]/);
    fireEvent.click(screen.getByRole("button", { name: m.cta }));
    expect(onDone).toHaveBeenCalledTimes(1);
    const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(result.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  });

  it("appears only after an activation is accepted", async () => {
    const ok = (url: string) => Promise.resolve(new Response(JSON.stringify(String(url).includes("customer-balance") ? {} : { delivery }), { status: 200 }));
    vi.stubGlobal("fetch", vi.fn(ok as never));
    const { result } = renderHook(() => useActivationReview({
      business: { id: "11111111-1111-4111-8111-111111111111" } as never, tc: campaignsTranslator({ locale: l.locale, messages: l.campaigns } as never), tn: useNotices(),
      setError: vi.fn(), setCardError: vi.fn(), clearErrors: vi.fn(), setCampaigns: vi.fn(), setNotice: vi.fn(), setConnectOpen: vi.fn(), setConnectionIntent: vi.fn(),
    }), { wrapper });
    await act(async () => { await result.current.openActivationReview(campaign, connection); });
    expect(result.current.launched).toBe(false);
    await act(async () => { await result.current.setCampaignStatus(campaign, "active", true); });
    expect(result.current.launched).toBe(true);
  });
});
