// @vitest-environment jsdom
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useCampaignSync } from "@/components/campaigns/use-campaign-sync";
import { useLeadSync } from "@/components/lead-inbox/use-lead-sync";
import { PreferenceSettings } from "@/components/preference-settings";
import { NoticesProvider, useNotices } from "@/i18n/notices";
import { campaignsTranslator, enquiriesTranslator } from "@/i18n/words";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

/** #3233: the Campaigns sync, the Enquiries check and the Settings save each end in one owner-language sentence, never raw error text or a stuck spinner. */
const RAW = "raw-boom-9f3 TypeError: Failed to fetch";
const failures = {
  "server error": () => vi.fn(async () => new Response(`<html>${RAW}</html>`, { status: 500 })),
  timeout: () => vi.fn(async () => { throw new DOMException(RAW, "TimeoutError"); }),
  offline: () => vi.fn(async () => { throw new TypeError(RAW); }),
} as const;
const locales = { en, hi } as const;
const devanagari = /[\u0900-\u097F]/;

afterEach(() => vi.unstubAllGlobals());

describe.each(Object.keys(locales) as (keyof typeof locales)[])("list and save failure states (%s)", (lang) => {
  const m = locales[lang];
  const wrapper = ({ children }: { children: ReactNode }) => <NoticesProvider words={{ locale: lang, messages: m.notices } as never}>{children}</NoticesProvider>;
  const expectOwnerSentence = (message: string | null | undefined) => {
    expect(message).toBeTruthy();
    expect(message).not.toMatch(/raw-boom|Failed to fetch|TimeoutError|TypeError|Unexpected|undefined|<html>/);
    if (lang === "hi") expect(message).toMatch(devanagari);
  };

  describe.each(Object.entries(failures))("%s", (_name, makeFetch) => {
    it("Campaigns: sync", async () => {
      vi.stubGlobal("fetch", makeFetch());
      const { result } = renderHook(() => useCampaignSync({
        tc: campaignsTranslator({ locale: lang, messages: m.campaigns } as never), campaignWords: { locale: lang, messages: m.campaigns } as never,
        scope: "s", adAccountId: "act_1", metaReady: false, clearErrors: vi.fn(), replaceCampaignPage: vi.fn(), setNotice: vi.fn(),
      }), { wrapper });
      await act(async () => { await result.current.syncFromMeta(); });
      expectOwnerSentence(result.current.syncError);
      expect(result.current.syncing).toBe(false);
    });

    it("Enquiries: Meta check", async () => {
      vi.stubGlobal("fetch", makeFetch());
      const setError = vi.fn();
      const { result } = renderHook(() => useLeadSync({
        metaReady: false, syncStorageKey: null, metaWaitUntil: null, words: { locale: lang, messages: m.enquiries } as never,
        t: enquiriesTranslator({ locale: lang, messages: m.enquiries } as never), tn: useNotices(), refresh: vi.fn(), setError,
      }), { wrapper });
      await act(async () => { await result.current.sync(true); });
      expectOwnerSentence(setError.mock.calls.at(-1)?.[0]);
      expect(result.current.syncing).toBe(false);
    });

    it("Settings: save", async () => {
      vi.stubGlobal("fetch", makeFetch());
      render(<PreferenceSettings businessId="b1" initialState={{ enabled: true, epoch: 1, notes: [] } as never} words={{ locale: lang, messages: m.settings } as never} />);
      fireEvent.change(screen.getByLabelText(m.settings.preferences.preference), { target: { value: "Friendly" } });
      fireEvent.click(screen.getByRole("button", { name: m.settings.preferences.remember }));
      const alert = await screen.findByRole("alert");
      expectOwnerSentence(alert.textContent?.replace(m.settings.preferences.reload, ""));
      expect((screen.getByRole("button", { name: m.settings.preferences.remember }) as HTMLButtonElement).disabled).toBe(false);
      expect(screen.getByRole("button", { name: m.settings.preferences.reload })).toBeTruthy();
    });
  });
});
