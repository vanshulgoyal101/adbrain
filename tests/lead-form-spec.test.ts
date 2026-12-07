import { describe, expect, it } from "vitest";
import { leadFormSpec } from "@/lib/meta/lead-form-spec";

const input = { name: "Form", privacyUrl: "https://adbrain.example/privacy", businessName: "Acme Roofing" };

describe("lead form spec (#3511)", () => {
  it("adds a required, unticked-by-Meta consent checkbox for CA and US", () => {
    for (const country of ["CA", "US"]) {
      const spec = leadFormSpec({ ...input, country }) as { custom_disclaimer: { checkboxes: { is_required: boolean; text: string }[] } };
      expect(spec.custom_disclaimer.checkboxes).toHaveLength(1);
      expect(spec.custom_disclaimer.checkboxes[0].is_required).toBe(true);
      expect(spec.custom_disclaimer.checkboxes[0].text).toContain("Acme Roofing");
    }
  });
  it("names CASL withdrawal for CA and TCPA automated contact for US", () => {
    expect(JSON.stringify(leadFormSpec({ ...input, country: "CA" }))).toContain("withdraw consent");
    expect(JSON.stringify(leadFormSpec({ ...input, country: "US" }))).toContain("automated means");
  });
  it("leaves India and unknown countries without a checkbox", () => {
    expect(leadFormSpec({ ...input, country: "IN" })).not.toHaveProperty("custom_disclaimer");
    expect(leadFormSpec({ ...input, country: undefined })).not.toHaveProperty("custom_disclaimer");
  });
  it("uses Meta's locale form", () => {
    expect(leadFormSpec({ ...input, country: "CA" }).locale).toBe("en_CA");
  });
});
