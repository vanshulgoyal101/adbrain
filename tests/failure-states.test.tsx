// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useActivationReview } from "@/components/campaigns/use-activation-review";
import { useStudioGeneration } from "@/components/studio/use-studio-generation";
import { NoticesProvider, useNotices } from "@/i18n/notices";
import { campaignsTranslator } from "@/i18n/words";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

/** #3219: Create's generate, Review's load and Launch's submit each end in one owner-language sentence, never raw error text or a stuck state. */
const RAW = "raw-boom-9f3 TypeError: Failed to fetch";
const failures = {
  // A gateway page, not our JSON: the server's own `error` sentences are owner-worded and pass through (e.g. the pause failure that names Ads Manager).
  "server error": () => vi.fn(async () => new Response(`<html>${RAW}</html>`, { status: 500 })),
  timeout: () => vi.fn(async () => { throw new DOMException(RAW, "TimeoutError"); }),
  offline: () => vi.fn(async () => { throw new TypeError(RAW); }),
} as const;
const locales = { en: { locale: "en", messages: en.notices, campaigns: en.campaigns }, hi: { locale: "hi", messages: hi.notices, campaigns: hi.campaigns } } as const;
const devanagari = /[\u0900-\u097F]/;
const ids = { business: "11111111-1111-4111-8111-111111111111", campaign: "22222222-2222-4222-8222-222222222222" };
const campaign = { id: ids.campaign, business_id: ids.business, daily_budget: 300, meta_campaign_id: "9" } as never;
const connection = { generation: 1, selected: { metaBusinessId: "m", adAccountId: "act_1", accountName: "A", pageId: "p", pageName: "P", currency: "INR", timezoneName: "Asia/Kolkata" } } as never;
const delivery = {
  campaign: { id: "9", status: "PAUSED", effectiveStatus: null },
  adSets: [{ id: "1", status: "ACTIVE", effectiveStatus: null, dailyBudgetPaise: 30000, pageId: "p", destinationType: null, targeting: {} }],
  ads: [{ id: "2", status: "ACTIVE", effectiveStatus: null, adSetId: "1", creativeId: "c" }],
};

afterEach(() => vi.unstubAllGlobals());

describe.each(Object.keys(locales) as (keyof typeof locales)[])("failure states (%s)", (lang) => {
  const l = locales[lang];
  const wrapper = ({ children }: { children: ReactNode }) => <NoticesProvider words={{ locale: l.locale, messages: l.messages } as never}>{children}</NoticesProvider>;
  const expectOwnerSentence = (message: string | null | undefined) => {
    expect(message).toBeTruthy();
    expect(message).not.toMatch(/raw-boom|Failed to fetch|TimeoutError|TypeError|Unexpected|undefined/);
    if (lang === "hi") {
      expect(message).toMatch(devanagari);
      expect(message).not.toMatch(/\b(Tap|Try again|Check your|Generation|Campaign|Refresh)\b/);
    }
  };

  describe.each(Object.entries(failures))("%s", (_name, makeFetch) => {
    it("Create: generate", async () => {
      const setError = vi.fn();
      vi.stubGlobal("fetch", makeFetch());
      const { result } = renderHook(() => useStudioGeneration({
        business: { id: ids.business } as never, brief: "Weekend offer", count: 1, language: "en", format: "feed",
        setItems: vi.fn(), setFilter: vi.fn(), setSearch: vi.fn(), setSelectedId: vi.fn(), setError,
      }), { wrapper });
      await act(async () => { await result.current.generate(); });
      expectOwnerSentence(setError.mock.calls.at(-1)?.[0]);
      expect(result.current.generating).toBe(false);
      localStorage.clear();
    });

    const harness = () => {
      const setError = vi.fn(), setCardError = vi.fn(), setNotice = vi.fn();
      const hook = renderHook(() => useActivationReview({
        business: { id: ids.business } as never, tc: campaignsTranslator({ locale: l.locale, messages: l.campaigns } as never), tn: useNotices(),
        setError, setCardError, clearErrors: vi.fn(), setCampaigns: vi.fn(), setNotice, setConnectOpen: vi.fn(), setConnectionIntent: vi.fn(),
      }), { wrapper });
      return { ...hook, setError, setCardError };
    };

    it("Review: load", async () => {
      vi.stubGlobal("fetch", makeFetch());
      const { result, setCardError } = harness();
      await act(async () => { await result.current.openActivationReview(campaign, connection); });
      expectOwnerSentence(setCardError.mock.calls.at(-1)?.[0]?.message);
      expect(result.current.activationReview).toBeNull();
    });

    it("Launch: submit", async () => {
      const bad = makeFetch() as unknown as (...args: unknown[]) => Promise<Response>;
      const ok = (url: string, init?: RequestInit) => init?.method === "PATCH" ? bad(url, init)
        : Promise.resolve(new Response(JSON.stringify(String(url).includes("customer-balance") ? {} : { delivery }), { status: 200 }));
      vi.stubGlobal("fetch", vi.fn(ok as never));
      const { result, setError } = harness();
      await act(async () => { await result.current.openActivationReview(campaign, connection); });
      expect(result.current.activationReady).toBe(true);
      await act(async () => { await result.current.setCampaignStatus(campaign, "active", true); });
      expectOwnerSentence(setError.mock.calls.at(-1)?.[0]);
      expect(result.current.statusChangingId).toBeNull();
    });
  });
});
