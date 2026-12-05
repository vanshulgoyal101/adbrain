// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CampaignRunControl } from "@/components/campaign-run-control";

const labels = { resumeOnlyOwn: "Only ads made here resume here", resumeInAdsManager: "Resume in Ads Manager", pause: "Pause", resume: "Resume" };
const base = { onMetaCampaign: true, resumeElsewhere: false, pausedInMeta: false, adsHref: "https://adsmanager.facebook.com/x", busy: false, labels };

describe("campaign pause / resume control (#2986)", () => {
  it("pauses an active campaign and records the pause event", () => {
    const onToggle = vi.fn();
    render(<CampaignRunControl {...base} status="active" onToggle={onToggle} />);
    const button = screen.getByRole("button", { name: "Pause" });
    expect(button).toHaveAttribute("data-product-event", "campaign.pause");
    fireEvent.click(button);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("resumes a paused campaign through the review event and disables while busy", () => {
    const { rerender } = render(<CampaignRunControl {...base} status="paused" onToggle={() => {}} />);
    expect(screen.getByRole("button", { name: "Resume" })).toHaveAttribute("data-product-event", "campaign.review");
    rerender(<CampaignRunControl {...base} status="paused" busy onToggle={() => {}} />);
    expect(screen.getByRole("button", { name: "Resume" })).toBeDisabled();
  });

  it("sends a campaign resumed elsewhere to Ads Manager, with the hint only when AdBrain didn't make it", () => {
    const { rerender } = render(<CampaignRunControl {...base} status="paused" resumeElsewhere onToggle={() => {}} />);
    const link = screen.getByRole("link", { name: "Resume in Ads Manager" });
    expect(link).toHaveAttribute("href", base.adsHref);
    expect(link).toHaveAttribute("title", labels.resumeOnlyOwn);
    rerender(<CampaignRunControl {...base} status="paused" resumeElsewhere pausedInMeta onToggle={() => {}} />);
    expect(screen.getByRole("link")).not.toHaveAttribute("title");
  });

  it("shows nothing for a campaign without a Meta id or in another status", () => {
    const { container, rerender } = render(<CampaignRunControl {...base} status="active" onMetaCampaign={false} onToggle={() => {}} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<CampaignRunControl {...base} status="draft" onToggle={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});
