import { describe, expect, it } from "vitest";
import { ownerPhone, phoneDigits, phoneDisplay, phoneProblem } from "@/lib/brand/phone";
import { isValidPhone } from "@/lib/brand/validation";
import { setupFieldErrors, setupFieldsFrom } from "@/lib/brand/setup-fields";
import { cardPhone } from "@/lib/results-card/offer";

// #3379: the one phone rule. Value, then the E.164 digits it reads as (null = refused, with the rule named).
const ACCEPTED: [string, string][] = [
  ["+1 125 5501 366", "11255501366"],
  ["+11255501366", "11255501366"],
  ["9876543210", "919876543210"],
  ["98765 43210", "919876543210"],
  ["+91 98765 43210", "919876543210"],
  ["+91-98765-43210", "919876543210"],
  ["919876543210", "919876543210"],
  ["098765 43210", "919876543210"],
  ["+44 7911 123456", "447911123456"],
  ["0044 7911 123456", "447911123456"],
  ["(98765) 43210", "919876543210"],
  ["९८७६५ ४३२१०", "919876543210"],
  ["(+91) 98765-43210", "919876543210"],
  ["９８７６５４３２１０", "919876543210"],
  ["  +971 50 123 4567 ", "971501234567"],
];

const REFUSED: [string, ReturnType<typeof phoneProblem>][] = [
  ["5501668888", "india"],
  ["1234567890", "india"],
  ["+91 12345 67890", "india"],
  ["", "empty"],
  ["   ", "empty"],
  ["1234567", "length"],
  ["+1234567", "length"],
  ["+12345678901234567", "length"],
  ["9876543210123456", "length"],
  ["98765abc10", "format"],
  ["call me", "format"],
  ["+", "length"],
];

describe("owner phone (#3379)", () => {
  it.each(ACCEPTED)("accepts %s as +%s", (typed, digits) => {
    expect(ownerPhone(typed)).toMatchObject({ ok: true, digits });
    expect(phoneDigits(typed)).toBe(digits);
    expect(phoneProblem(typed)).toBeNull();
    expect(isValidPhone(typed)).toBe(true);
  });

  it.each(REFUSED)("refuses %j and names the rule: %s", (typed, problem) => {
    expect(phoneProblem(typed)).toBe(problem);
    expect(phoneDigits(typed)).toBeNull();
    expect(phoneDisplay(typed)).toBeNull();
    expect(isValidPhone(typed)).toBe(false);
  });

  it("displays one way everywhere", () => {
    expect(phoneDisplay("9876543210")).toBe("+91 98765 43210");
    expect(phoneDisplay("+1 125 5501 366")).toBe("+1 1255501366");
    expect(phoneDisplay("+44 7911 123456")).toBe("+44 7911123456");
  });

  it("the Meta test number the app pre-fills passes Brand setup and every reader", () => {
    const prefilled = "+1 125 5501 366";
    const fields = setupFieldsFrom({ name: "A", vertical: "Solar", locations: ["Jaipur"], offers: ["Free visit"], phone: prefilled });
    expect(setupFieldErrors(fields)).toEqual({});
    expect(cardPhone(prefilled)).toBe("+1 1255501366");
  });

  it("the setup error names the failed rule, never '10-digit' to a 10-digit number", () => {
    const base = { name: "A", vertical: "Solar", locations: "Jaipur", offer: "Free visit" };
    const india = setupFieldErrors({ ...base, phone: "5501668888" }).phone;
    expect(india).toBe("Indian mobiles start with 6-9. For another country, start with + and the country code (like +1…).");
    expect(setupFieldErrors({ ...base, phone: "" }).phone).toBe("Enter your WhatsApp number.");
  });
});
