// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(app)/settings/whatsapp-alerts-actions", () => ({ saveAlertSettings: vi.fn(), startAlertVerification: vi.fn() }));
import { WhatsAppAlerts } from "@/components/whatsapp-alerts";
import { dailyResultsParams } from "@/lib/alerts/daily-results";
import { dailyResultsPreview, exampleDailyResults } from "@/lib/alerts/daily-results-preview";

const NOW = new Date("2026-12-10T05:00:00Z");
const on = { leadAlerts: false, dailyResults: true, language: "en" as const, number: null, optedOut: false };

describe.each(["en", "hi"] as const)("daily results preview in %s (#3296)", (language) => {
  it("is made of the exact parameters the sender sends for the same inputs", () => {
    const sent = dailyResultsParams(exampleDailyResults(NOW, language), language)!;
    const line = dailyResultsPreview(NOW, language);
    expect(sent).toHaveLength(6);
    for (const param of [sent[0], sent[1], sent[2], sent[4], sent[5]]) expect(line).toContain(param);
    expect(line).not.toMatch(/[{}]/);
  });

  it("reports today (IST), the day tomorrow's 9 am line covers", () => {
    expect(dailyResultsParams(exampleDailyResults(NOW, "en"), "en")![1]).toBe("Thu 10 Dec");
  });
});

describe("Settings preview", () => {
  const preview = { en: dailyResultsPreview(NOW, "en"), hi: dailyResultsPreview(NOW, "hi") };

  it("shows the line in the chosen language, marked as an example, only while the daily switch is on", () => {
    render(<WhatsAppAlerts businessId="b1" initial={on} preview={preview} />);
    expect(screen.getByTestId("daily-preview")).toHaveTextContent(preview.en);
    expect(screen.getByTestId("daily-preview")).toHaveTextContent("not your figures");
    fireEvent.change(screen.getByLabelText("Language"), { target: { value: "hi" } });
    expect(screen.getByTestId("daily-preview")).toHaveTextContent(preview.hi);
    fireEvent.click(screen.getByLabelText(/Yesterday's results/));
    expect(screen.queryByTestId("daily-preview")).toBeNull();
  });
});
