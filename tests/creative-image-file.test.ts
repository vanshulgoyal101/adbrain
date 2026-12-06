import { describe, expect, it } from "vitest";
import { hasCreativeImageFile } from "@/lib/creative/thumbnail";

describe("hasCreativeImageFile (#3439)", () => {
  const base = "https://x.supabase.co/storage/v1/object/public/creatives/b/g";
  it("rejects a URL that ends at the folder", () => {
    expect(hasCreativeImageFile(`${base}/`)).toBe(false);
    expect(hasCreativeImageFile("")).toBe(false);
    expect(hasCreativeImageFile(null)).toBe(false);
    expect(hasCreativeImageFile("not a url")).toBe(false);
  });
  it("accepts a URL with a file name", () => {
    expect(hasCreativeImageFile(`${base}/originals-v1/a.webp`)).toBe(true);
  });
});
