// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MakeMoreForm } from "@/components/studio/make-more-form";
import { PlacementPreview } from "@/components/placement-preview";
import { GenerationDetails } from "@/components/generation-details";
import { MakeOneLikeThis } from "@/components/make-one-like-this";
import { NoticesProvider } from "@/i18n/notices";
import hi from "../messages/hi.json";

const words = { locale: "hi", messages: hi.notices } as never;
const m = hi.notices.studioTexts;
const wrap = (ui: React.ReactNode) => render(<NoticesProvider words={words}>{ui}</NoticesProvider>);

describe("Studio texts in Hindi (#3205)", () => {
  it("make-more form labels", () => {
    wrap(<MakeMoreForm open brief="" onBrief={vi.fn()} count={1} onCount={vi.fn()} language="en" onLanguage={vi.fn()} format="feed" onFormat={vi.fn()} generating={false} pending={false} onSubmit={vi.fn()} />);
    for (const k of ["makeMoreAds", "variants", "language", "placement"] as const) expect(screen.getAllByText(m[k]).length).toBeGreaterThan(0);
  });
  it("placement preview empty picture", () => {
    wrap(<PlacementPreview imageUrl={null} title="t" verdicts={null} />);
    expect(screen.getByText(m.noPicture)).toBeTruthy();
  });
  it("generation details headings", () => {
    const value = { format: "f", composition: "c", textModels: [], image: { provider: "p", model: "m", estimatedCostUsd: null }, concept: { rationale: "r" } };
    wrap(<GenerationDetails value={value} />);
    expect(screen.getByText(m.generationDetails)).toBeTruthy();
    expect(screen.getByText(m.imageCost)).toBeTruthy();
  });
  it("make one like this link", () => {
    wrap(<MakeOneLikeThis goal="g" />);
    expect(screen.getByText(m.makeOneLikeThis)).toBeTruthy();
  });
});
