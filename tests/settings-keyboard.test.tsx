// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppLanguage } from "@/components/app-language";
import { WhatsAppAlerts } from "@/components/whatsapp-alerts";
import type { AlertSettings } from "@/lib/alerts/alert-settings";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

const h = vi.hoisted(() => ({ setAppLanguage: vi.fn(), saveAlertSettings: vi.fn(), startAlertVerification: vi.fn() }));
vi.mock("@/app/(app)/settings/language-actions", () => ({ setAppLanguage: h.setAppLanguage }));
vi.mock("@/app/(app)/settings/whatsapp-alerts-actions", () => ({ saveAlertSettings: h.saveAlertSettings, startAlertVerification: h.startAlertVerification }));

const stored = { saved: true, leadAlerts: false, dailyResults: false, language: "en", number: null, optedOut: false } as unknown as AlertSettings;

beforeEach(() => {
  h.setAppLanguage.mockReset().mockImplementation(() => new Promise(resolve => setTimeout(() => resolve({ ok: true }), 20)));
  h.saveAlertSettings.mockReset().mockImplementation(async (input: Record<string, unknown>) => ({ ok: true, settings: { ...stored, ...input, number: "+91 98xxxxxx10" } }));
  h.startAlertVerification.mockReset().mockResolvedValue({ ok: true, link: "https://wa.me/91?text=START" });
});
afterEach(cleanup);

describe.each([["en", en], ["hi", hi]] as const)("Settings by keyboard only (#3250, %s)", (locale, messages) => {
  const t = messages.settings;
  function view() {
    render(<>
      <AppLanguage initial={locale} labels={{ language: t.language, hint: t.languageHint, saveFailed: t.saveFailed }} />
      <WhatsAppAlerts businessId="b1" initial={stored} locale={locale} />
    </>);
  }

  it("switch language, confirm the number, toggle alerts, save: focus stays and the result is announced", async () => {
    const user = userEvent.setup();
    view();
    expect(screen.getByRole("heading", { name: t.language })).toBeTruthy();

    // Language: Tab to the other language, Enter; the button keeps focus while it saves and after.
    const other = screen.getByRole("button", { name: locale === "en" ? "हिंदी" : "English" });
    await user.tab();
    if (locale === "en") await user.tab();
    expect(other).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(other).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(h.setAppLanguage).toHaveBeenCalledOnce());
    await waitFor(() => expect(other).toHaveAttribute("aria-pressed", "true"));
    expect(other).toHaveFocus();
    expect(h.setAppLanguage).toHaveBeenCalledWith(locale === "en" ? "hi" : "en");

    // WhatsApp number: Confirm opens the ready-made START message link.
    const confirm = screen.getByRole("button", { name: t.alertsConfirmNumber });
    confirm.focus();
    await user.keyboard("{Enter}");
    const link = await screen.findByRole("link", { name: t.alertsOpenWhatsApp });
    expect(link).toHaveAttribute("href", "https://wa.me/91?text=START");

    // Every control has a label; Space toggles the checkboxes, the select takes keys.
    const daily = screen.getByRole("checkbox", { name: new RegExp(t.alertsDaily) });
    const form = screen.getByRole("checkbox", { name: new RegExp(t.alertsForm) });
    const language = screen.getByRole("combobox", { name: t.alertsLanguage });
    const save = screen.getByRole("button", { name: t.alertsSave });
    expect(save).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Enter}");
    expect(h.saveAlertSettings).not.toHaveBeenCalled();

    daily.focus();
    await user.keyboard(" ");
    expect(daily).toBeChecked();
    await user.tab();
    expect(form).toHaveFocus();
    await user.keyboard(" ");
    expect(form).toBeChecked();
    await user.tab();
    expect(language).toHaveFocus();
    await user.selectOptions(language, "hi");
    await user.tab();
    expect(save).toHaveFocus();
    expect(save).not.toHaveAttribute("aria-disabled");

    await user.keyboard("{Enter}");
    await waitFor(() => expect(h.saveAlertSettings).toHaveBeenCalledOnce());
    expect(h.saveAlertSettings).toHaveBeenCalledWith({ businessId: "b1", leadAlerts: true, dailyResults: true, language: "hi" });
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(t.alertsSaved));
    // Saved: nothing left to save, and Enter again does not send it twice.
    expect(save).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(h.saveAlertSettings).toHaveBeenCalledOnce();
  });

  it("a failed save is announced as an error and focus stays on Save", async () => {
    const user = userEvent.setup();
    view();
    h.saveAlertSettings.mockResolvedValueOnce({ ok: false, error: t.alertsSaveFailed });
    screen.getByRole("checkbox", { name: new RegExp(t.alertsDaily) }).focus();
    await user.keyboard(" ");
    await user.tab();
    await user.tab();
    await user.tab();
    const save = screen.getByRole("button", { name: t.alertsSave });
    expect(save).toHaveFocus();
    await user.keyboard("{Enter}");
    expect((await screen.findByRole("alert")).textContent).toContain(t.alertsSaveFailed);
    expect(save).toHaveFocus();
  });
});
