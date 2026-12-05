// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BillingTabs } from "@/components/billing-tabs";
import { CustomerBalance } from "@/components/customer-balance";
import { ManagedBilling } from "@/components/managed-billing";
import { NoticesProvider } from "@/i18n/notices";
import hi from "../messages/hi.json";

const words = { locale: "hi", messages: hi.notices } as never;
const businessId = "11111111-1111-4111-8111-111111111111";
const balance = {
  businessId, currency: "INR" as const, refundedPaise: 5000, mediaCostPaise: 20000, taxCostPaise: 3600, reservedPaise: 10000, remainingPaise: 150000,
  held: false, reason: null, reservations: [],
};

describe("Balance and billing in Hindi (#3216)", () => {
  it("balance card keeps the amounts and reads in Hindi", () => {
    const n = hi.notices.customerBalance;
    render(<NoticesProvider words={words}><CustomerBalance businessId={businessId} initialBalance={balance} /></NoticesProvider>);
    expect(screen.getByText(n.title)).toBeTruthy();
    expect(screen.getByText(n.available)).toBeTruthy();
    expect(screen.getByText(n.reserved)).toBeTruthy();
    expect(screen.getByText(n.refunded)).toBeTruthy();
    expect(screen.getByLabelText(n.refresh)).toBeTruthy();
    expect(screen.getByText(/1,500/)).toBeTruthy();
  });

  it("tabs read in Hindi", () => {
    render(<NoticesProvider words={words}><BillingTabs initialTab="budget" budget={<p>b</p>} payments={<p>p</p>} /></NoticesProvider>);
    expect(screen.getByRole("tab", { name: hi.notices.billingTabs.payments })).toBeTruthy();
    expect(screen.getByRole("button", { name: hi.notices.billingTabs.addMoney })).toBeTruthy();
  });

  it("managed billing summary reads in Hindi", () => {
    render(<ManagedBilling locale="hi" connection={{ adAccountId: null, ready: true, pending: false, expired: false }} />);
    const m = hi.settings.managed;
    expect(screen.getByText(m.title)).toBeTruthy();
    expect(screen.getByText(m.connected)).toBeTruthy();
    expect(screen.getByText(m.refund)).toBeTruthy();
  });
});
