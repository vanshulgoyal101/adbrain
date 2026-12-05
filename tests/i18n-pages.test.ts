import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

const keys = (o: Record<string, unknown>, prefix = ""): string[] =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`]));

type Tree = { [key: string]: string | Tree };
const at = (tree: unknown, path: string[]) => path.reduce((o, k) => (o as Tree)[k], tree) as Tree;

describe("owner screen words (#3195)", () => {
  it("has every pages and notices.labels key in Hindi, not copied from English", () => {
    for (const group of [["pages"], ["notices", "labels"]]) {
      const e = at(en, group), h = at(hi, group);
      expect(keys(h).sort()).toEqual(keys(e).sort());
      for (const k of keys(e)) expect(at(h, k.split("."))).not.toBe(at(e, k.split(".")));
    }
  });
});
