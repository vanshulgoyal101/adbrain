import { describe, expect, it } from "vitest";
import { listGroup, orderCampaigns, statusKey } from "@/lib/campaign/list-order";
import { campaignsTranslator } from "@/i18n/words";
import { namespaceMessages } from "@/i18n/locale";
import type { Campaign } from "@/lib/types";

const NOW = Date.parse("2026-12-05T10:00:00Z");
const row = (id: string, status: string, createdAt: string, raw: unknown = {}) => ({ id, status, created_at: createdAt, raw }) as unknown as Campaign;
const health = (kind: string) => ({ health: { checkedAt: "2026-12-05T09:00:00Z", activeSince: "2026-12-04T09:00:00Z", flags: [{ kind, reason: "x", since: "2026-12-05T08:00:00Z", key: "abcdef012345" }] } });

describe("Campaigns list order (#3304)", () => {
  const rows = [
    row("old-paused", "paused", "2026-11-01T00:00:00Z"),
    row("ended", "completed", "2026-12-04T00:00:00Z"),
    row("new-paused", "paused", "2026-12-01T00:00:00Z"),
    row("review", "active", "2026-11-20T00:00:00Z"),
    row("old-running", "active", "2026-11-02T00:00:00Z"),
    row("new-running", "active", "2026-11-30T00:00:00Z"),
    row("rejected", "active", "2026-10-01T00:00:00Z", health("rejected")),
  ];
  const reviews = { review: [{ state: "in_review" }] };

  it("puts what needs action first, then running, in review, paused, ended; newest first within a group", () => {
    const ids = orderCampaigns(rows, { reviews, now: NOW }).map((c) => c.id);
    expect(ids).toEqual(["rejected", "new-running", "old-running", "review", "new-paused", "old-paused", "ended"]);
  });

  it("treats a rejected ad review as needing action", () => {
    expect(listGroup(rows[3], { reviews: [{ state: "rejected" }], now: NOW })).toBe("needs_action");
  });

  it("says one short status word in English and Hindi", () => {
    const en = campaignsTranslator();
    const hi = campaignsTranslator({ locale: "hi", messages: namespaceMessages("hi", "campaigns") });
    const words = (t: typeof en) => ["needs_action", "running", "in_review", "paused", "draft", "ended"].map((g) => t(`card.status.${g}` as never));
    expect(words(en)).toEqual(["Needs action", "Running", "In review", "Paused", "Draft", "Ended"]);
    expect(words(hi)).toEqual(["ध्यान दें", "चल रहा है", "रिव्यू में", "रुका हुआ", "ड्राफ़्ट", "खत्म"]);
  });

  it("names a Meta-side deletion, archive or pause in the owner's language, not English on a Hindi page", () => {
    const deleted = row("deleted", "completed", "2026-10-26T00:00:00Z", { metaStatus: "DELETED" });
    const archived = row("archived", "completed", "2026-10-26T00:00:00Z", { metaStatus: "ARCHIVED" });
    const paused = row("meta-paused", "active", "2026-11-26T00:00:00Z", { metaPausedAt: "2026-12-05T08:00:00Z" });
    const keys = [deleted, archived, paused, row("d", "draft", "2026-12-01T00:00:00Z")].map((c) => statusKey(c, { now: NOW }));
    expect(keys).toEqual(["deletedInMeta", "archivedInMeta", "pausedInMeta", "draft"]);
    const en = campaignsTranslator();
    const hi = campaignsTranslator({ locale: "hi", messages: namespaceMessages("hi", "campaigns") });
    expect(keys.slice(0, 3).map((k) => en(`card.status.${k}` as never))).toEqual(["Deleted in Meta", "Archived in Meta", "Paused in Meta"]);
    expect(keys.slice(0, 3).map((k) => hi(`card.status.${k}` as never))).toEqual(["Meta में डिलीट", "Meta में आर्काइव", "Meta में रुका"]);
  });
});
