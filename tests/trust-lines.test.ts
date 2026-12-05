import { describe, expect, it } from "vitest";
import { campaignsTranslator } from "@/i18n/words";
import { firstEnquiryLine } from "@/lib/trust-lines";

describe("trust lines (#1292, CPO's exact words)", () => {
  it("at Activate and for the first enquiry", () => {
    expect(campaignsTranslator()("activation.trustLine", { daily: "₹300", cap: "₹600" })).toBe("₹300 a day, stops at ₹600. Pause any time.");
    expect(firstEnquiryLine("Rohit", "9:40 am")).toBe("Rohit tapped your ad at 9:40 am. Reply now; people often go with the first business that answers.");
    expect(firstEnquiryLine(null, "9:40 am")).toMatch(/^Someone tapped your ad/);
  });
});
