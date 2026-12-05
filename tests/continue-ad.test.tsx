// @vitest-environment jsdom
// #3069: Home offers the way back into an unfinished Create draft, and nothing otherwise.
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { ContinueAd } from "@/components/continue-ad";
import { writeDraft, type Draft } from "@/lib/creative/assistant-draft";

const draft = (patch: Partial<Draft>): Draft => ({ goal: "Free dental check-up", started: true, turns: [], answers: [], phase: "chat", ...patch });
const card = () => <ContinueAd businessId="b1" title="Continue your ad: {offer}" button="Continue" dismiss="Dismiss" />;

describe("ContinueAd", () => {
  beforeEach(() => sessionStorage.clear());

  it("shows nothing without a draft", () => {
    render(card());
    expect(screen.queryByRole("link", { name: "Continue" })).toBeNull();
  });

  it("offers the unfinished draft's offer with one button back to Create", () => {
    writeDraft("b1", draft({}));
    render(card());
    expect(screen.getByText("Continue your ad: Free dental check-up")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue" })).toHaveAttribute("href", "/create");
  });

  it("stays quiet for a finished or unstarted draft", () => {
    writeDraft("b1", draft({ phase: "done" }));
    const { unmount } = render(card());
    expect(screen.queryByRole("link", { name: "Continue" })).toBeNull();
    unmount();
    writeDraft("b1", draft({ started: false }));
    render(card());
    expect(screen.queryByRole("link", { name: "Continue" })).toBeNull();
  });

  it("can be dismissed, and stays dismissed on the next visit", () => {
    writeDraft("b1", draft({}));
    const { unmount } = render(card());
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("link", { name: "Continue" })).toBeNull();
    unmount();
    render(card());
    expect(screen.queryByRole("link", { name: "Continue" })).toBeNull();
  });
});
