import { describe, expect, it, vi } from "vitest";
import { MetaError } from "@/lib/meta/errors";
import { validateLeadForm } from "@/lib/meta/client/lead-form-write";
import { leadFormSpec } from "@/lib/meta/lead-form-spec";

const spec = leadFormSpec({ name: "F", country: "CA", privacyUrl: "https://x.test/privacy", businessName: "Acme" });
const ctx = (graph: ReturnType<typeof vi.fn>) => ({ creds: { adAccountId: "act_1", pageId: "42" }, graph, getPageAccessToken: async () => "tok" }) as never;

describe("validateLeadForm (#3511)", () => {
  it("posts to the Page's leadgen_forms with validate_only and JSON-encoded fields", async () => {
    const graph = vi.fn().mockResolvedValue({ success: true });
    expect(await validateLeadForm(ctx(graph), spec)).toEqual({ ok: true });
    const [path, opts] = graph.mock.calls[0];
    expect(path).toBe("42/leadgen_forms");
    expect(opts.method).toBe("POST");
    expect(opts.form.execution_options).toBe('["validate_only"]');
    expect(JSON.parse(opts.form.custom_disclaimer).checkboxes).toHaveLength(1);
    expect(opts.form.name).toBe("F");
  });
  it("returns only status, code and subcode when Meta refuses; no message or payload", async () => {
    const graph = vi.fn().mockRejectedValue(new MetaError("secret text", 400, 100, 1234));
    expect(await validateLeadForm(ctx(graph), spec)).toEqual({ ok: false, status: 400, code: 100, subcode: 1234 });
  });
  it("rethrows non-Meta errors", async () => {
    await expect(validateLeadForm(ctx(vi.fn().mockRejectedValue(new Error("net"))), spec)).rejects.toThrow("net");
  });
});
