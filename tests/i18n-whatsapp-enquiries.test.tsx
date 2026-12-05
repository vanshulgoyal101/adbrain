// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WhatsAppNumberPicker } from "@/components/whatsapp-number-picker";
import { WhatsAppReadyChecklist } from "@/components/whatsapp-ready";
import { WhatsAppPreview } from "@/components/whatsapp-message-card";
import { NoticesProvider } from "@/i18n/notices";
import hi from "../messages/hi.json";

vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));

describe("WhatsApp setup texts in Hindi (#3207)", () => {
  const words = { locale: "hi", messages: hi.notices } as never;

  it("number picker and ready checklist", () => {
    render(<NoticesProvider words={words}><WhatsAppNumberPicker options={[]} selected={undefined} wanted="" businessUnavailable={false} notLinked onChoose={vi.fn()} /><WhatsAppReadyChecklist businessId="b1" /></NoticesProvider>);
    expect(screen.getByText(hi.notices.whatsappSetup.notLinkedBefore, { exact: false })).toBeTruthy();
    expect(screen.getByText(hi.notices.whatsappSetup.readyIntro)).toBeTruthy();
    expect(screen.queryByText(/No WhatsApp number/)).toBeNull();
  });

  it("message preview", () => {
    render(<WhatsAppPreview businessName="Solaride" greeting="Hi" button="call" questions={[]} prefill="" words={{ locale: "hi", messages: hi.whatsappMessage } as never} />);
    expect(screen.getByText(hi.whatsappMessage.callNow)).toBeTruthy();
  });
});
