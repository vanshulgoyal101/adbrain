// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TestCheckout } from "@/components/test-checkout";
import { ProductionCheckout } from "@/components/production-checkout";
import { NoticesProvider } from "@/i18n/notices";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

vi.mock("next/script", () => ({
  default: function ScriptStub({ onError }: { onError?: () => void }) { useEffect(() => { onError?.(); }, [onError]); return null; },
}));

const words = { locale: "hi", messages: hi.notices } as never;
const m = hi.notices.checkoutTexts;
const id = "11111111-1111-4111-8111-111111111111";

afterEach(() => vi.unstubAllGlobals());

describe("Checkout words in Hindi (#3215)", () => {
  it("test checkout headings and amounts", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<NoticesProvider words={words}><TestCheckout businessId={id} /></NoticesProvider>);
    for (const k of ["razorpayTestCheckout", "testMode", "testMoneyOnly", "testAmount", "advertisingCredit"] as const) expect(screen.getByText(m[k])).toBeTruthy();
  });
  it("says the script failure in Hindi", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<NoticesProvider words={words}><TestCheckout businessId={id} /></NoticesProvider>);
    expect(await screen.findByText(m.razorpayLoadFailed)).toBeTruthy();
  });
  it("production checkout words exist in Hindi for every English key", () => {
    expect(Object.keys(m).sort()).toEqual(Object.keys(en.notices.checkoutTexts).sort());
    expect(m.addMoreAdMoney).not.toBe(en.notices.checkoutTexts.addMoreAdMoney);
    expect(ProductionCheckout).toBeTypeOf("function");
  });
});
