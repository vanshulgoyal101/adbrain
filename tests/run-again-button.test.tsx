// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RunAgainButton, offersRunAgain } from "@/components/run-again-button";

describe("offersRunAgain", () => {
  it("is offered on a launched paused campaign, and on an ended one with no results card", () => {
    expect(offersRunAgain({ status: "paused", meta_campaign_id: "m" }, true)).toBe(true);
    expect(offersRunAgain({ status: "completed", meta_campaign_id: "m" }, false)).toBe(true);
  });
  it("is not offered while running, on a draft, an unlaunched campaign, or an ended one whose verdict has the button", () => {
    expect(offersRunAgain({ status: "active", meta_campaign_id: "m" }, true)).toBe(false);
    expect(offersRunAgain({ status: "draft", meta_campaign_id: null }, false)).toBe(false);
    expect(offersRunAgain({ status: "paused", meta_campaign_id: null }, false)).toBe(false);
    expect(offersRunAgain({ status: "completed", meta_campaign_id: "m" }, true)).toBe(false);
  });
});

describe("RunAgainButton", () => {
  it("runs again on click and is disabled while busy", () => {
    const onRunAgain = vi.fn();
    const { rerender } = render(<RunAgainButton onRunAgain={onRunAgain} />);
    fireEvent.click(screen.getByRole("button", { name: "Run this again" }));
    expect(onRunAgain).toHaveBeenCalledTimes(1);
    rerender(<RunAgainButton onRunAgain={onRunAgain} busy />);
    expect((screen.getByRole("button") as HTMLButtonElement).disabled).toBe(true);
  });
});
