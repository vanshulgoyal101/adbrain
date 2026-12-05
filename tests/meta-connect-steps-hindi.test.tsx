// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RecoveryStep } from "@/components/meta-connect/recovery-step";
import { DisconnectedStep } from "@/components/meta-connect/disconnected-step";
import { SelectionStep } from "@/components/meta-connect/selection-step";
import { NoticesProvider } from "@/i18n/notices";
import hi from "../messages/hi.json";

const words = { locale: "hi", messages: hi.notices } as never;
const m = hi.notices.metaConnectSteps;

describe("Connect Meta steps in Hindi (#3194)", () => {
  it("recovery step: buttons and list label", () => {
    const attempt = { blockers: [{ code: "x", message: "m" }] } as never;
    render(<NoticesProvider words={words}><RecoveryStep attempt={attempt} needsReconnect={false} onRetry={vi.fn()} onReconnect={vi.fn()} /></NoticesProvider>);
    expect(screen.getByRole("button", { name: m.checkAgain })).toBeTruthy();
    expect(screen.getByRole("button", { name: m.reconnect })).toBeTruthy();
    expect(screen.getByLabelText(m.issuesLabel)).toBeTruthy();
  });
  it("first step: intro and connect button", () => {
    render(<NoticesProvider words={words}><DisconnectedStep onConnect={vi.fn()} /></NoticesProvider>);
    expect(screen.getByText(m.intro)).toBeTruthy();
    expect(screen.getByRole("button", { name: m.connectBusiness })).toBeTruthy();
  });
  it("selection step: replacement warning and actions", () => {
    render(<NoticesProvider words={words}><SelectionStep attempt={{ candidates: [] } as never} selectedPairId={null} requiresReplacementConfirmation onSelect={vi.fn()} onConfirm={vi.fn()} onUseAnother={vi.fn()} /></NoticesProvider>);
    expect(screen.getByText(m.selectionReplace)).toBeTruthy();
    expect(screen.getByRole("button", { name: m.confirmReplacement })).toBeTruthy();
    expect(screen.getByRole("button", { name: m.useAnother })).toBeTruthy();
  });
});
