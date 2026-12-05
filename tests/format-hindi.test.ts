import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { timeAgoIn } from "@/i18n/locale";
import { formatClock, formatDate, formatDay, formatMoney, formatMoneyExact, formatMoneyShort, formatNumber, formatPerDay } from "@/lib/format";

// #3254: money and dates read naturally in Hindi on Balance, Billing, Results and Enquiries; display only.
const now = new Date("2026-10-24T12:00:00Z");

describe("shared formatters in English and Hindi (#3254)", () => {
  it("₹ keeps Indian grouping in both languages", () => {
    expect(formatMoney(100000)).toBe("₹1,00,000");
    expect(formatMoneyExact(1234567.5)).toBe("₹12,34,567.50");
    expect(formatNumber(12345678)).toBe("1,23,45,678");
    expect(formatMoney(Number.NaN)).toBe("—");
  });

  it("large amounts and daily budgets use the owner's words", () => {
    expect(formatMoneyShort(1_500_000)).toBe("₹15 lakh");
    expect(formatMoneyShort(1_500_000, "hi")).toBe("₹15 लाख");
    expect(formatMoneyShort(25_000_000, "hi")).toBe("₹2.5 करोड़");
    expect(formatMoneyShort(99_999, "hi")).toBe("₹99,999");
    expect(formatPerDay(280)).toBe("₹280 a day");
    expect(formatPerDay(280, "hi")).toBe("₹280 प्रति दिन");
  });

  it("dates and times are India time with Hindi month and day words", () => {
    expect(formatDate("2026-10-24T11:00:00Z", now, "hi")).toBe("आज, 4:30 pm");
    expect(formatDate("2026-10-23T11:00:00Z", now, "hi")).toBe("कल, 4:30 pm");
    expect(formatDate("2026-10-22T11:00:00Z", now, "hi")).toBe("22 अक्टू॰, 4:30 pm");
    expect(formatDate("2025-10-24T11:00:00Z", now, "hi")).toBe("24 अक्टू॰ 2025");
    expect(formatClock("2026-10-24T04:10:00Z", now, "hi")).toBe("9:40 am");
    expect(formatClock("2026-10-23T15:00:00Z", now, "hi")).toBe("कल 8:30 pm");
    expect(formatClock("2026-10-20T15:00:00Z", now, "hi")).toBe("20 अक्टू॰, 8:30 pm");
    expect(formatDay("2026-10-24T20:00:00Z", "hi")).toBe("25 अक्टू॰");
    expect(formatDay("2026-10-24T20:00:00Z")).toBe("25 Oct");
    expect(formatDate("not a date", now, "hi")).toBe("");
  });

  it("relative times read in Hindi", () => {
    expect(timeAgoIn("hi", new Date("2026-10-24T09:50:00Z"), now)).toBe("2 घंटे पहले");
    expect(timeAgoIn("hi", new Date("2026-10-24T11:30:00Z"), now)).toBe("30 मिनट पहले");
    expect(timeAgoIn("hi", new Date("2026-10-24T11:59:50Z"), now)).toBe("अभी");
  });

  it("no component builds a ₹ amount by hand", () => {
    const files: string[] = [];
    const walk = (dir: string) => readdirSync(dir).forEach((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path); else if (/\.tsx?$/.test(name)) files.push(path);
    });
    walk("src/components");
    const offenders = files.filter((file) => /₹\$\{|₹\{|"₹"\s*\+|`₹/.test(readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")));
    expect(offenders).toEqual([]);
  });
});
