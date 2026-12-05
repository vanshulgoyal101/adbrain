// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { clipGraphemes, graphemeCount, nfc } from "@/lib/text/graphemes";
import { generateRequestSchema } from "@/lib/creative/generate-request";
import { SETUP_FIELD_LIMITS } from "@/lib/brand/setup-fields";

const solar = "सोलर पैनल";
const region = "क्षेत्र";
const hinglish = "Ghar ke liye solar panel, 25 saal warranty ke saath";
const decomposed = "ज\u093C\u0930"; // ज + nukta, as some keyboards send it
const base = { businessId: "b1", sourceFacts: [] as string[] };

describe("Hindi and Hinglish typed into Brand and Create (#3298)", () => {
  it("counts what the owner sees: a conjunct or matra is not extra length", () => {
    expect(graphemeCount(region)).toBeLessThan(region.length);
    expect(graphemeCount(solar)).toBeLessThan(solar.length);
    expect(graphemeCount(hinglish)).toBe(hinglish.length);
  });

  it("clips on a visible-character boundary, never inside क्ष or a matra", () => {
    const clipped = clipGraphemes(region, 2);
    expect(graphemeCount(clipped)).toBe(2);
    expect(region.startsWith(clipped)).toBe(true);
    expect(clipped.endsWith("\u094D")).toBe(false);
    expect(clipGraphemes(hinglish, 1000)).toBe(hinglish);
  });

  it("keeps the Create brief and facts equal to the input (NFC) and shows them back intact", () => {
    const parsed = generateRequestSchema.parse({ ...base, brief: `${solar}, ${region}, ${hinglish}`, sourceFacts: [solar, hinglish] });
    expect(parsed.brief).toBe(`${solar}, ${region}, ${hinglish}`);
    expect(parsed.sourceFacts).toEqual([solar, hinglish]);
    expect(generateRequestSchema.parse({ ...base, brief: decomposed }).brief).toBe(nfc(decomposed));
  });

  it("limits the brief by visible characters: 2000 Hindi characters fit, 2001 do not", () => {
    const fits = region.repeat(2000 / graphemeCount(region));
    expect(fits.length).toBeGreaterThan(2000);
    expect(generateRequestSchema.safeParse({ ...base, brief: fits }).success).toBe(true);
    expect(generateRequestSchema.safeParse({ ...base, brief: region.repeat(2001) }).success).toBe(false);
  });

  it("limits each Brand field by visible characters", () => {
    for (const [key, max] of Object.entries(SETUP_FIELD_LIMITS)) {
      const typed = region.repeat(max);
      expect(typed.length).toBeGreaterThan(max);
      const kept = clipGraphemes(typed, max);
      expect(graphemeCount(kept), key).toBe(max);
      expect(typed.startsWith(kept), key).toBe(true);
    }
  });
});
