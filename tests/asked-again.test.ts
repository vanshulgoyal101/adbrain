import { describe, expect, it } from "vitest";
import { groupAskedAgain } from "@/lib/leads/asked-again";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import type { Lead } from "@/lib/types";

const lead = (id: string, phone: string | null, time: string): Lead =>
  ({ id, phone, created_time: time, created_at: time }) as unknown as Lead;

describe("asked again (#3297)", () => {
  it("groups one number written three ways into the newest row", () => {
    const rows = [
      lead("c", "+91 98765 43210", "2026-08-20T10:00:00Z"),
      lead("b", "09876543210", "2026-08-18T10:00:00Z"),
      lead("a", "9876543210", "2026-08-16T10:00:00Z"),
    ];
    const out = groupAskedAgain(rows);
    expect(out.leads.map((l) => l.id)).toEqual(["c"]);
    expect(out.askedCount).toEqual({ c: 3 });
  });

  it("keeps an enquiry from outside the 7-day window as its own row", () => {
    const out = groupAskedAgain([lead("new", "9876543210", "2026-08-20T10:00:00Z"), lead("old", "9876543210", "2026-08-10T10:00:00Z")]);
    expect(out.leads.map((l) => l.id)).toEqual(["new", "old"]);
    expect(out.askedCount).toEqual({});
  });

  it("never merges different numbers or rows without a usable number", () => {
    const out = groupAskedAgain([lead("a", "9876543210", "2026-08-20T10:00:00Z"), lead("b", "9123456780", "2026-08-20T09:00:00Z"), lead("c", null, "2026-08-20T08:00:00Z"), lead("d", null, "2026-08-20T07:00:00Z")]);
    expect(out.leads).toHaveLength(4);
  });

  it("does not change the input rows", () => {
    const rows = [lead("a", "9876543210", "2026-08-20T10:00:00Z"), lead("b", "9876543210", "2026-08-19T10:00:00Z")];
    groupAskedAgain(rows);
    expect(rows).toHaveLength(2);
  });

  it("says it in both languages", () => {
    expect(en.enquiries.lead.askedAgain).toBe("Asked again ({count})");
    expect(hi.enquiries.lead.askedAgain).toBe("दोबारा पूछा ({count})");
  });
});
