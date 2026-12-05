import { beforeEach, describe, expect, it } from "vitest";
import { clearDraft, createFactsLine, readDraft, writeDraft, type Draft } from "@/lib/creative/assistant-draft";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    },
  });
});

const draft: Draft = { goal: "Diwali offer", started: true, turns: [{ role: "user", text: "hi" }], answers: [], phase: "chat" };

describe("assistant draft", () => {
  it("round-trips a settled draft per business", () => {
    writeDraft("b1", draft);
    expect(readDraft("b1")?.goal).toBe("Diwali offer");
    expect(readDraft("b2")).toBeNull();
    clearDraft("b1");
    expect(readDraft("b1")).toBeNull();
  });

  it("drops a malformed draft and clamps stored fields", () => {
    store.set("adbrain:assistant:b1", "{not json");
    expect(readDraft("b1")).toBeNull();
    store.set("adbrain:assistant:b1", JSON.stringify({ goal: "g", turns: [], generationId: "bad", generationCount: 9, referenceBrief: "x".repeat(3000) }));
    const read = readDraft("b1");
    expect(read?.generationId).toBeUndefined();
    expect(read?.generationCount).toBeUndefined();
    expect(read?.referenceBrief).toHaveLength(2000);
    expect(read?.phase).toBe("chat");
  });

  it("does not throw when storage is full", () => {
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: { setItem: () => { throw new Error("quota"); }, removeItem: () => { throw new Error("x"); }, getItem: () => null } });
    expect(() => writeDraft("b1", draft)).not.toThrow();
    expect(() => clearDraft("b1")).not.toThrow();
  });
});

describe("createFactsLine", () => {
  it("lists the first 3 areas, then the offer", () => {
    const line = createFactsLine({ locations: ["A", "B", "C", "D"], offers: ["10% off"], usps: ["proof"] });
    expect(line).toBe("Your 3 ads will use: A, B, C +1 more · offer: 10% off");
  });
  it("falls back to a proof point when there is no offer", () => {
    expect(createFactsLine({ locations: ["A"], offers: [], usps: ["Open 24x7"] })).toBe("Your 3 ads will use: A · proof: Open 24x7");
  });
});
