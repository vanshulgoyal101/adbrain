// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarketingHome } from "@/components/marketing-home";
import { AdbrainCycle } from "@/components/adbrain-cycle";
import { PublicFooter, PublicHeader } from "@/components/public-chrome";
import { DemoLlmUsage } from "@/components/demo-llm-usage";
import { NoticesProvider } from "@/i18n/notices";
import { namespaceMessages } from "@/i18n/locale";
import hi from "../messages/hi.json";

const words = { locale: "hi" as const, messages: namespaceMessages("hi", "site") };
const wrap = (node: React.ReactNode) => <NoticesProvider words={{ locale: "hi", messages: hi.notices } as never}>{node}</NoticesProvider>;

describe("#3234 signed-out pages in Hindi", () => {
  it("renders the homepage chrome and sections in Hindi", () => {
    render(wrap(<MarketingHome words={words} />));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("ऐसे विज्ञापन जो ग्राहकों को आपके WhatsApp पर लाएँ।");
    expect(screen.getByRole("link", { name: "साइन इन करें" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "गाइड" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "हर रुपये पर आपकी मंज़ूरी।" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "कीमत" })).toBeInTheDocument();
    expect(screen.queryByText("Sign in")).toBeNull();
  });

  it("renders the example cycle and the header and footer in Hindi", () => {
    render(wrap(<><PublicHeader action="home" words={words} /><AdbrainCycle words={words} /><PublicFooter words={words} /></>));
    expect(screen.getByRole("link", { name: "होम" })).toBeInTheDocument();
    expect(screen.getAllByText("आपको जो पसंद आए, उसे मंज़ूर करें").length).toBeGreaterThan(0);
    expect(screen.getAllByText("प्रति चैट खर्च").length).toBeGreaterThan(0);
    expect(screen.queryByText("Cost per chat")).toBeNull();
  });

  it("renders the demo usage strip in Hindi", () => {
    render(<DemoLlmUsage words={words} usage={{ estimatedCostUsd: 0.5, calls: 3, totalTokens: 1200, provider: null, model: null } as never} />);
    expect(screen.getByLabelText("डेमो AI इस्तेमाल")).toBeInTheDocument();
    expect(screen.getByText("3 कॉल")).toBeInTheDocument();
  });
});
