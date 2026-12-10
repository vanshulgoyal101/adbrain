// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NewHome } from "@/components/new-home";
import { MarketingHome } from "@/components/marketing-home";

// #3602: /new reuses the homepage's words and sign-up link; only the design differs.
describe("/new candidate homepage", () => {
  it("shows the same headline and sends Start to the real sign-up", () => {
    render(<NewHome />);
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1).toHaveTextContent("Ads that bring customers to your WhatsApp.");
    expect(screen.getByRole("link", { name: /Make my first ad free/ })).toHaveAttribute("href", "/login?intro=1");
    expect(screen.getAllByRole("img", { name: /^An AdBrain ad for a / })).toHaveLength(3);
  });

  it("uses the same hero words as the current homepage", () => {
    const a = render(<NewHome />);
    const b = render(<MarketingHome />);
    const lede = "Tell AdBrain about your business.";
    expect(a.container.textContent).toContain(lede);
    expect(b.container.textContent).toContain(lede);
  });
});
