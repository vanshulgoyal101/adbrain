// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LeadInboxSkeleton } from "@/components/lead-inbox-skeleton";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

describe("enquiries loading skeleton (#2985)", () => {
  it.each([["en", en], ["hi", hi]])("announces one busy status in %s and hides the placeholder rows", (_, messages) => {
    const label = messages.enquiries.list.loadingLabel;
    const { container } = render(<LeadInboxSkeleton label={label} />);
    const status = screen.getByRole("status", { name: label });
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(container.querySelector('[aria-hidden="true"]')?.children).toHaveLength(3);
  });
});
