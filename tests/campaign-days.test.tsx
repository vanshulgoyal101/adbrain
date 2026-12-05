// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CampaignDays } from "@/components/campaign-days";
import { lastDays, lastSevenDays, weekComparison, type DaySnapshot } from "@/lib/campaign/last-seven-days";
import hi from "../messages/hi.json";

// 2026-12-05 15:00 IST; days run 29 Nov .. 5 Dec by the India calendar.
const NOW = new Date("2026-12-05T09:30:00Z");
const snap = (iso: string, spend: number, conversations: number): DaySnapshot => ({ fetched_at: iso, spend, conversations, leads: 0 });

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("lastSevenDays (#3317)", () => {
  it("a full week: each day is the difference of cumulative snapshots, today ends at now", () => {
    const days = lastSevenDays([
      snap("2026-11-28T10:00:00Z", 100, 2), // 28 Nov 15:30 IST: the baseline before the window
      snap("2026-11-29T18:00:00Z", 300, 5), // 29 Nov 23:30 IST
      snap("2026-11-30T18:00:00Z", 500, 9),
      snap("2026-12-01T18:00:00Z", 650, 12),
      snap("2026-12-02T18:00:00Z", 900, 12),
      snap("2026-12-03T18:00:00Z", 1100, 15),
      snap("2026-12-04T18:00:00Z", 1300, 18),
      snap("2026-12-05T08:00:00Z", 1350, 19), // today, 13:30 IST
    ], NOW, "whatsapp");
    expect(days.map((d) => d.day)).toEqual(["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
    expect(days.map((d) => d.spend)).toEqual([200, 200, 150, 250, 200, 200, 50]);
    expect(days.map((d) => d.results)).toEqual([3, 4, 3, 0, 3, 3, 1]);
    expect(days.filter((d) => d.today).map((d) => d.day)).toEqual(["2026-12-05"]);
  });

  it("a sparse week keeps zero days; a campaign that started mid-week counts from zero", () => {
    const days = lastSevenDays([snap("2026-12-03T18:00:00Z", 120, 2), snap("2026-12-05T08:00:00Z", 120, 2)], NOW, "whatsapp");
    expect(days.map((d) => d.spend)).toEqual([0, 0, 0, 0, 120, 0, 0]);
    expect(days.map((d) => d.results)).toEqual([0, 0, 0, 0, 2, 0, 0]);
  });

  it("an empty week is seven zero days, and a drop never goes negative", () => {
    expect(lastSevenDays([], NOW, "whatsapp").every((d) => d.spend === 0 && d.results === 0)).toBe(true);
    const dropped = lastSevenDays([snap("2026-12-02T18:00:00Z", 500, 9), snap("2026-12-03T18:00:00Z", 400, 5)], NOW, "whatsapp");
    expect(dropped.every((d) => d.spend >= 0 && d.results >= 0)).toBe(true);
  });
});

function open(words?: Parameters<typeof CampaignDays>[0]["words"]) {
  const days = lastSevenDays([snap("2026-12-03T18:00:00Z", 1234.5, 12), snap("2026-12-05T08:00:00Z", 1300, 14)], NOW, "whatsapp");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: true, days, syncedAt: "2026-12-05T08:00:00Z" }), { status: 200 })));
  const view = render(<CampaignDays campaignId="c1" destination="whatsapp" words={words} />);
  const details = view.container.querySelector("details") as HTMLDetailsElement;
  details.open = true;
  fireEvent(details, new Event("toggle"));
  return view;
}

describe("<CampaignDays> (#3317)", () => {
  it("shows a table in English: Indian number format, zero days, today marked partial", async () => {
    open();
    const table = await screen.findByRole("table", { name: /last 7 days/i });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(8);
    expect(rows[1].textContent).toContain("5 Dec (today, so far)");
    expect(rows[1].textContent).toContain("₹65.50");
    expect(within(table).getByText("₹1,235")).toBeTruthy();
    expect(rows[2].textContent).toContain("4 Dec₹00");
  });

  it("shows the same table in Hindi", async () => {
    open({ locale: "hi", messages: hi.verdict } as unknown as Parameters<typeof CampaignDays>[0]["words"]);
    expect((await screen.findByRole("table")).textContent).toContain("(आज, अभी तक)");
    expect(screen.getByRole("columnheader", { name: "खर्च" })).toBeTruthy();
    expect(screen.getByText("पिछले 7 दिन")).toBeTruthy();
  });

  it("says so when the week is empty", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: true, days: lastSevenDays([], NOW, "whatsapp"), syncedAt: null }), { status: 200 })));
    const { container } = render(<CampaignDays campaignId="c1" destination="whatsapp" />);
    const details = container.querySelector("details") as HTMLDetailsElement;
    details.open = true;
    fireEvent(details, new Event("toggle"));
    await waitFor(() => expect(screen.getByText("No spend in the last 7 days.")).toBeTruthy());
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("offers a retry when the read fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));
    const { container } = render(<CampaignDays campaignId="c1" />);
    const details = container.querySelector("details") as HTMLDetailsElement;
    details.open = true;
    fireEvent(details, new Event("toggle"));
    expect((await screen.findByRole("alert")).textContent).toContain("Couldn't load the last 7 days.");
  });
});

describe("weekComparison (#3335)", () => {
  // Cumulative: 400 / 4 by the end of 27 Nov, 1000 / 10 by the end of 4 Dec (28 Nov to 4 Dec: 600 / 6 against 400 / 4 before).
  const fortnight = (snaps: DaySnapshot[]) => lastDays(snaps, NOW, "whatsapp", null, 15);
  const base = [snap("2026-11-20T18:00:00Z", 0, 0), snap("2026-11-27T18:00:00Z", 400, 4), snap("2026-12-04T18:00:00Z", 1000, 10)];

  it("sets this week against last week and says up", () => {
    const result = weekComparison(fortnight(base));
    expect(result?.thisWeek).toEqual({ spend: 600, results: 6 });
    expect(result?.lastWeek).toEqual({ spend: 400, results: 4 });
    expect(result?.direction).toBe("up");
  });

  it("leaves today so far out, so a morning is not short a day", () => {
    const morning = [...base, snap("2026-12-05T01:00:00Z", 1050, 10)];
    expect(weekComparison(fortnight(morning))?.thisWeek).toEqual({ spend: 600, results: 6 });
  });

  it("counts a partial week as it stands, and says down or the same", () => {
    const fewer = fortnight([...base.slice(0, 2), snap("2026-12-04T18:00:00Z", 900, 8)]);
    expect(weekComparison(fewer)?.direction).toBe("same");
    expect(weekComparison(fortnight([...base.slice(0, 2), snap("2026-12-04T18:00:00Z", 900, 6)]))?.direction).toBe("down");
  });

  it("is hidden when last week had no spend", () => {
    expect(weekComparison(fortnight([snap("2026-12-04T18:00:00Z", 500, 5)]))).toBeNull();
    expect(weekComparison([])).toBeNull();
  });

  it("shows the line in English and Hindi", async () => {
    const comparison = weekComparison(fortnight(base));
    const days = lastSevenDays(base, NOW, "whatsapp");
    for (const [locale, words, text] of [["en", undefined, /This week ₹600, 6 chats \(last week ₹400, 4\): up\./], ["hi", { locale: "hi", messages: hi.verdict }, /इस हफ़्ते ₹600, 6 .*\(पिछले हफ़्ते ₹400, 4\): ज़्यादा।/]] as const) {
      cleanup();
      vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: true, days, comparison, syncedAt: null }), { status: 200 })));
      const { container } = render(<CampaignDays campaignId="c1" destination="whatsapp" words={words as never} />);
      const details = container.querySelector("details") as HTMLDetailsElement;
      details.open = true;
      fireEvent(details, new Event("toggle"));
      expect((await screen.findByText(text)).textContent).toMatch(text);
      void locale;
    }
  });
});
