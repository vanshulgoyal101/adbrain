import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

// #3440: the Brand h1 and the Meta connect dialog title were hard-coded English on Hindi accounts.
describe("Brand page and Meta connect dialog words (#3440)", () => {
  it.each([
    ["pages", "brandTitle"],
    ["notices.brandTexts", "dialogConnectTitle"],
    ["notices.brandTexts", "dialogConnectedTitle"],
  ] as const)("%s.%s has a Hindi translation", (group, key) => {
    const read = (messages: unknown) =>
      (group.split(".").reduce((node, part) => (node as Record<string, unknown>)[part], messages) as Record<string, string>)[key];
    const english = read(en);
    const hindi = read(hi);
    expect(english).toBeTruthy();
    expect(hindi).toBeTruthy();
    expect(hindi).not.toBe(english);
  });
});
