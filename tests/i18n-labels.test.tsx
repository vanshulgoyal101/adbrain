// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AdFilters } from "@/components/studio/ad-filters";
import { BrandBasicsCard } from "@/components/brand-basics-card";
import { SampleViewer } from "@/components/sample-viewer";
import { NoticesProvider } from "@/i18n/notices";
import hi from "../messages/hi.json";

const words = { locale: "hi", messages: hi.notices } as never;

afterEach(cleanup);

describe("Brand and Create labels in Hindi (#3184)", () => {
  it("shows the ad search placeholder in Hindi", () => {
    render(<NoticesProvider words={words}><AdFilters filter="all" onFilter={() => {}} search="" onSearch={() => {}} total={1} reviewCount={0} approvedCount={0} /></NoticesProvider>);
    expect(screen.getByPlaceholderText(hi.notices.labels.searchAds)).toBeTruthy();
  });

  it("shows the business name placeholder in Hindi and English by default", () => {
    const props = { fields: { name: "", website: "", vertical: "", description: "" } as never, set: () => {}, errors: {}, autofilling: false, pending: false, autofill: async () => {}, autofillOnBlur: () => {}, websiteLink: null, autofillError: null, autofillNote: null };
    render(<NoticesProvider words={words}><BrandBasicsCard {...props} /></NoticesProvider>);
    expect(screen.getByPlaceholderText(hi.notices.labels.businessName)).toBeTruthy();
    cleanup();
    render(<BrandBasicsCard {...props} />);
    expect(screen.getByPlaceholderText("Your business name")).toBeTruthy();
  });

  it("shows the sample viewer buttons in Hindi (#3185)", () => {
    render(<NoticesProvider words={words}><SampleViewer ads={[]} onClose={() => {}} /></NoticesProvider>);
    expect(screen.getByLabelText(hi.notices.labels.close)).toBeTruthy();
  });
});
