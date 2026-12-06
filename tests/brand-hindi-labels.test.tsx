// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BrandForm } from "@/components/brand-form";
import { NoticesProvider } from "@/i18n/notices";
import hi from "../messages/hi.json";
import en from "../messages/en.json";
import type { Business } from "@/lib/types";

vi.mock("@/app/(app)/brand/actions", () => ({ saveBusiness: vi.fn() }));
vi.mock("@/app/(app)/brand/instruction-actions", () => ({ saveInstruction: vi.fn(), deleteInstruction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ storage: { from: vi.fn() }, from: vi.fn() }) }));

const business = { id: "b1", name: "Solaride", vertical: "solar", website: null, phone: "+919876543210", email: null, description: null, locations: [], languages: [], offers: [], usps: [] } as unknown as Business;

describe("Brand page words in Hindi (#3397)", () => {
  it("labels, helper text and country names are Hindi", () => {
    const { container } = render(<NoticesProvider words={{ locale: "hi", messages: hi.notices } as never}><BrandForm business={business} /></NoticesProvider>);
    const text = container.textContent ?? "";
    for (const k of ["nameLabel", "autofillFromWebsite", "verticalLabel", "descriptionLabel", "contactIntro", "phoneLabel", "emailLabel", "locationsLabel", "offersLabel"] as const) {
      expect(text).toContain(hi.notices.brandTexts[k]);
      expect(hi.notices.brandTexts[k]).not.toBe(en.notices.brandTexts[k]);
    }
    for (const english of ["Business name", "Autofill from website", "Industry / business type", "Locations served", "Afghanistan"]) expect(text).not.toContain(english);
    expect(text).toContain("भारत");
  });
});
