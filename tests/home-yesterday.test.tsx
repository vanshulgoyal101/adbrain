// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HomeYesterday } from "@/components/home-yesterday";
import { yesterdaySummary } from "@/lib/home/yesterday";

// 2025-03-10 12:00 IST; yesterday is 9 March IST.
const now = new Date("2025-03-10T06:30:00Z");
const snap = (at: string, spend: number, conversations: number) => ({ fetched_at: at, spend, conversations, leads: 0 });
const campaign = { destination: "whatsapp", objective: null } as never;

describe("yesterdaySummary", () => {
  it("sums yesterday's difference across campaigns", () => {
    const a = [snap("2025-03-08T18:00:00Z", 100, 2), snap("2025-03-09T18:00:00Z", 300, 5)];
    const b = [snap("2025-03-09T18:00:00Z", 50, 1)];
    const summary = yesterdaySummary([campaign, campaign], [a as never, b as never], now);
    expect(summary).toEqual({ spend: 250, enquiries: 4, each: 62.5 });
  });
  it("has no cost per enquiry on spend without enquiries", () => {
    const a = [snap("2025-03-08T18:00:00Z", 0, 0), snap("2025-03-09T18:00:00Z", 120, 0)];
    expect(yesterdaySummary([campaign], [a as never], now)).toEqual({ spend: 120, enquiries: 0, each: null });
  });
  it("is null for a new owner or a silent day", () => {
    expect(yesterdaySummary([], [], now)).toBeNull();
    expect(yesterdaySummary([campaign], [[snap("2025-03-08T18:00:00Z", 100, 2)] as never], now)).toBeNull();
  });
});

describe("HomeYesterday", () => {
  it("says it in English", () => {
    render(<HomeYesterday summary={{ spend: 250, enquiries: 4, each: 62.5 }} />);
    expect(screen.getByText(/Yesterday: ₹250 spent, 4 enquiries, ₹63 each\./)).toBeTruthy();
  });
  it("says none yet in Hindi", () => {
    render(<HomeYesterday summary={{ spend: 120, enquiries: 0, each: null }} locale="hi" />);
    expect(screen.getByText(/कल: ₹120 खर्च, 0 पूछताछ, अभी कोई नहीं/)).toBeTruthy();
  });
});
