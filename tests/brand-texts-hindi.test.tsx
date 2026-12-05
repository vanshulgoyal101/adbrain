// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PhoneField } from "@/components/ui/phone-field";
import { ColorField } from "@/components/ui/color-field";
import { DialogHeader } from "@/components/meta-connect/dialog-helpers";
import { BrandPreview } from "@/components/brand-preview";
import { NoticesProvider } from "@/i18n/notices";
import hi from "../messages/hi.json";

const words = { locale: "hi", messages: hi.notices } as never;
const m = hi.notices.brandTexts;
const wrap = (ui: React.ReactNode) => render(<NoticesProvider words={words}>{ui}</NoticesProvider>);

describe("Brand and Connect Meta texts in Hindi (#3206)", () => {
  it("field labels", () => {
    wrap(<><PhoneField name="p" value="" onChange={vi.fn()} /><ColorField name="c" value="#112233" onChange={vi.fn()} /></>);
    expect(screen.getByLabelText(m.countryCode)).toBeTruthy();
    expect(screen.getByLabelText(m.pickColour)).toBeTruthy();
  });
  it("connect dialog header status and close", () => {
    wrap(<DialogHeader view="recovery" title="t" onClose={vi.fn()} />);
    expect(screen.getByText(m.statusRecovery)).toBeTruthy();
    expect(screen.getByLabelText(m.closeDialog)).toBeTruthy();
  });
  it("preview intro", () => {
    wrap(<BrandPreview message="m" facts={[]} checks={[]} />);
    expect(screen.getByText(m.previewIntro)).toBeTruthy();
  });
});
