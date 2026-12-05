// @vitest-environment jsdom
import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CampaignEnquiryFeedback } from "@/components/enquiry-erasure";
import { useActivationReview } from "@/components/campaigns/use-activation-review";
import { NoticesProvider, useNotices } from "@/i18n/notices";
import { campaignsTranslator } from "@/i18n/words";
import type { Campaign } from "@/lib/types";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

/** #3310: Pause answers at once, goes back with one sentence and a retry if the call fails, and a double tap sends one call. */
const locales = { en: { locale: "en", notices: en.notices, campaigns: en.campaigns }, hi: { locale: "hi", notices: hi.notices, campaigns: hi.campaigns } } as const;
const live = { id: "22222222-2222-4222-8222-222222222222", business_id: "11111111-1111-4111-8111-111111111111", status: "active", daily_budget: 300, meta_campaign_id: "9" } as unknown as Campaign;

afterEach(() => vi.unstubAllGlobals());

describe.each(Object.keys(locales) as (keyof typeof locales)[])("pause (%s)", (lang) => {
  const l = locales[lang];
  const tc = campaignsTranslator({ locale: l.locale, messages: l.campaigns } as never);
  const wrapper = ({ children }: { children: ReactNode }) => <NoticesProvider words={{ locale: l.locale, messages: l.notices } as never}>{children}</NoticesProvider>;
  const setup = () => {
    const setCardError = vi.fn();
    const setNotice = vi.fn();
    const hook = renderHook(() => {
      const [campaigns, setCampaigns] = useState<Campaign[]>([live]);
      const review = useActivationReview({
        business: { id: live.business_id } as never, tc, tn: useNotices(), setError: vi.fn(), setCardError, clearErrors: vi.fn(), setCampaigns, setNotice,
        setConnectOpen: vi.fn(), setConnectionIntent: vi.fn(),
      });
      return { campaigns, ...review };
    }, { wrapper });
    return { hook, setCardError, setNotice };
  };

  it("shows paused before Meta answers, then keeps it", async () => {
    let answer: (response: Response) => void = () => undefined;
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => { answer = resolve; })));
    const { hook, setNotice } = setup();
    let done: Promise<void> | undefined;
    act(() => { done = hook.result.current.setCampaignStatus(live, "paused"); });
    expect(hook.result.current.campaigns[0].status).toBe("paused");
    await act(async () => { answer(new Response("{}", { status: 200 })); await done; });
    expect(hook.result.current.campaigns[0].status).toBe("paused");
    expect(setNotice).toHaveBeenLastCalledWith(l.campaigns.notices.paused);
  });

  it("goes back to running with one sentence and a retry when the call fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({}), { status: 500 })));
    const { hook, setCardError } = setup();
    await act(async () => { await hook.result.current.setCampaignStatus(live, "paused"); });
    expect(hook.result.current.campaigns[0].status).toBe("active");
    const error = setCardError.mock.calls.at(-1)?.[0];
    expect(error.message).toBe(l.campaigns.notices.updateFailed);
    expect(error.retry).toBeTypeOf("function");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    await act(async () => { error.retry(); });
    expect(hook.result.current.campaigns[0].status).toBe("paused");
  });

  it("also goes back when the network is down", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    const { hook, setCardError } = setup();
    await act(async () => { await hook.result.current.setCampaignStatus(live, "paused"); });
    expect(hook.result.current.campaigns[0].status).toBe("active");
    expect(setCardError.mock.calls.at(-1)?.[0].message).toBe(l.campaigns.notices.updateOffline);
  });

  it("sends one call for a double tap", async () => {
    let answer: (response: Response) => void = () => undefined;
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => { answer = resolve; }));
    vi.stubGlobal("fetch", fetchMock);
    const { hook } = setup();
    let first: Promise<void> | undefined;
    let second: Promise<void> | undefined;
    act(() => { first = hook.result.current.setCampaignStatus(live, "paused"); second = hook.result.current.setCampaignStatus(live, "paused"); });
    await act(async () => { answer(new Response("{}", { status: 200 })); await first; await second; });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("offers the retry button in the owner's language", async () => {
    const retry = vi.fn();
    render(<CampaignEnquiryFeedback error={{ message: tc("notices.updateFailed"), retry }} retryLabel={tc("notices.tryAgain")} />);
    await userEvent.click(screen.getByRole("button", { name: l.campaigns.notices.tryAgain }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
