import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

const keys = (o: Record<string, unknown>, prefix = ""): string[] =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`]));

describe("owner screen words (#3195)", () => {
  it("has every pages and notices.labels key in Hindi, not copied from English", () => {
    for (const group of [["pages"], ["notices", "labels"]]) {
      const pick = (m: unknown) => group.reduce((o: any, k) => o[k], m);
      const e = pick(en), h = pick(hi);
      expect(keys(h).sort()).toEqual(keys(e).sort());
      for (const k of keys(e)) expect(k.split(".").reduce((o: any, p) => o[p], h)).not.toBe(k.split(".").reduce((o: any, p) => o[p], e));
    }
  });
});
