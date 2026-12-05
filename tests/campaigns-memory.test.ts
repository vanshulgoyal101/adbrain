import { afterEach, describe, expect, it, vi } from "vitest";
import { audiencePlanKey, keptLeadForm, readLeadFormMemory, readSyncTime, refreshNotice, saveLeadFormMemory, saveSyncTime } from "@/lib/campaign/campaigns-memory";
import type { CampaignResult } from "@/lib/types";

function stubStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
  });
  return data;
}

afterEach(() => vi.unstubAllGlobals());

describe("sync time memory", () => {
  it("round-trips the time and reads 0 when nothing was saved", () => {
    stubStorage();
    expect(readSyncTime("k")).toBe(0);
    saveSyncTime("k", 1234);
    expect(readSyncTime("k")).toBe(1234);
  });

  it("reads 0 and does not throw when storage is unavailable", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
    expect(readSyncTime("k")).toBe(0);
    expect(() => saveSyncTime("k", 1)).not.toThrow();
  });
});

describe("lead form memory", () => {
  it("saves only a real form id and reads an empty string when none", () => {
    const data = stubStorage();
    expect(readLeadFormMemory("k")).toBe("");
    saveLeadFormMemory("k", null);
    saveLeadFormMemory("k", "");
    expect(data.size).toBe(0);
    saveLeadFormMemory("k", "f1");
    expect(readLeadFormMemory("k")).toBe("f1");
  });
});

describe("keptLeadForm", () => {
  const forms = [{ id: "a" }, { id: "b" }];
  it("keeps the current form while the Page still has it", () => expect(keptLeadForm("b", forms, "a")).toBe("b"));
  it("falls back to the last used form", () => expect(keptLeadForm("gone", forms, "a")).toBe("a"));
  it("chooses the only form", () => expect(keptLeadForm("", [{ id: "only" }])).toBe("only"));
  it("chooses nothing among several with no memory", () => expect(keptLeadForm("gone", forms, "also-gone")).toBe(""));
});

describe("refreshNotice", () => {
  const t = ((key: string, values?: { since?: string }) => values?.since ? `${key}:${values.since}` : key) as unknown as Parameters<typeof refreshNotice>[2];
  const result = (over: Partial<CampaignResult> = {}) => ({ impressions: 1, clicks: 1, fetched_at: "2026-12-01T00:00:00.000Z", ...over }) as CampaignResult;

  it("says nothing came back without a new result", () => expect(refreshNotice(result(), undefined, t)).toBe("notices.checkedNone"));
  it("says updated for a first result or changed numbers", () => {
    expect(refreshNotice(undefined, result(), t)).toBe("notices.updatedNow");
    expect(refreshNotice(result(), result({ clicks: 2 }), t)).toBe("notices.updatedNow");
  });
  it("says checked since when the numbers are the same", () => expect(refreshNotice(result(), result(), t)).toMatch(/^notices\.checkedSince:/));
});

describe("audiencePlanKey", () => {
  const base = { goal: "g", creativeIds: ["b", "a"], targeting: undefined, destination: "instant_form" } as unknown as Parameters<typeof audiencePlanKey>[0];
  it("ignores the order of the ads", () => expect(audiencePlanKey(base)).toBe(audiencePlanKey({ ...base, creativeIds: ["a", "b"] })));
  it("changes with the goal", () => expect(audiencePlanKey(base)).not.toBe(audiencePlanKey({ ...base, goal: "other" })));
});
