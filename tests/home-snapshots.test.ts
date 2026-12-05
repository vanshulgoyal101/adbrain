import { describe, expect, it } from "vitest";
import { readCampaignSnapshots, snapshotBefore } from "@/lib/home/campaign-snapshots";
import { loadYesterday } from "@/lib/home/yesterday";
import { stalledSpend } from "@/lib/home/needs-you";

const NOW = new Date("2026-12-05T09:30:00Z");

type Row = { campaign_id: string; fetched_at: string; spend: number; conversations: number; whatsapp_opens: number; leads: number };
/** A fake client that counts every query and answers `.in()`, `.eq()`, `.gte()`, `.lt()`, `.order()` and `.limit()` from rows. */
function fake(rows: Row[]) {
  let queries = 0;
  const from = () => {
    queries += 1;
    let result = [...rows];
    let max = Infinity;
    const builder = {
      select: () => builder,
      in: (_column: string, ids: string[]) => { result = result.filter((row) => ids.includes(row.campaign_id)); return builder; },
      eq: (_column: string, id: string) => { result = result.filter((row) => row.campaign_id === id); return builder; },
      gte: (_column: string, at: string) => { result = result.filter((row) => row.fetched_at >= at); return builder; },
      lt: (_column: string, at: string) => { result = result.filter((row) => row.fetched_at < at); return builder; },
      order: (column: string, options: { ascending: boolean }) => { if (column === "id") return builder;
        result.sort((a, b) => (options.ascending ? 1 : -1) * a.fetched_at.localeCompare(b.fetched_at)); return builder; },
      limit: (count: number) => { max = count; return builder; },
      range: (first: number, last: number) => { result = result.slice(first, last + 1); return builder; },
      then: (resolve: (value: { data: Row[]; error: null }) => unknown) => resolve({ data: result.slice(0, max), error: null }),
    };
    return builder;
  };
  return { client: { from } as never, count: () => queries };
}

const campaignsOf = (n: number) => Array.from({ length: n }, (_, index) => ({ id: `c${index + 1}`, created_at: "2026-11-01T00:00:00Z", destination: "whatsapp" as const, objective: "" }));
const rowsFor = (id: string): Row[] => [
  { campaign_id: id, fetched_at: "2026-11-20T18:00:00Z", spend: 100, conversations: 1, whatsapp_opens: 2, leads: 0 },
  { campaign_id: id, fetched_at: "2026-11-28T18:00:00Z", spend: 400, conversations: 4, whatsapp_opens: 8, leads: 0 },
  { campaign_id: id, fetched_at: "2026-12-03T18:00:00Z", spend: 700, conversations: 6, whatsapp_opens: 12, leads: 0 },
  { campaign_id: id, fetched_at: "2026-12-04T18:00:00Z", spend: 1000, conversations: 10, whatsapp_opens: 20, leads: 0 },
];

describe("one shared read of campaign results (#3341)", () => {
  it.each([1, 5])("reads once for %i campaigns and gives each its own rows", async (n) => {
    const campaigns = campaignsOf(n);
    const { client, count } = fake(campaigns.flatMap((campaign) => rowsFor(campaign.id)));
    const snapshots = await readCampaignSnapshots(client, campaigns, NOW);
    expect(count()).toBe(1);
    expect([...snapshots.keys()].sort()).toEqual(campaigns.map((campaign) => campaign.id));
    expect(snapshots.get("c1")?.map((row) => row.spend)).toEqual([100, 400, 700, 1000]);
  });

  it("gives the same figures as reading each campaign alone", async () => {
    const campaigns = campaignsOf(5);
    const all = campaigns.flatMap((campaign) => rowsFor(campaign.id));
    const shared = await readCampaignSnapshots(fake(all).client, campaigns, NOW);
    const alone = await readCampaignSnapshots(fake(rowsFor("c3")).client, [campaigns[2]], NOW);
    expect(shared.get("c3")).toEqual(alone.get("c3"));
    expect(loadYesterday(shared, campaigns, NOW)).toEqual({ spend: 1500, enquiries: 20, each: 75 });
    expect(loadYesterday(alone, [campaigns[2]], NOW)).toEqual({ spend: 300, enquiries: 4, each: 75 });
    for (const at of ["2026-11-23T00:00:00Z", "2026-11-30T00:00:00Z", "2026-12-04T18:30:00Z"]) {
      expect(snapshotBefore(shared.get("c3"), at)).toEqual(snapshotBefore(alone.get("c3"), at));
    }
    expect(snapshotBefore(shared.get("c3"), "2026-11-30T00:00:00Z")?.spend).toBe(400);
    expect(stalledSpend(shared.get("c3") ?? [], NOW, campaigns[2])).toBeNull();
  });

  it("an old campaign with no row before the window costs one extra read; a young one costs none", async () => {
    const rows = [{ campaign_id: "old", fetched_at: "2026-11-01T00:00:00Z", spend: 50, conversations: 1, whatsapp_opens: 2, leads: 0 },
      { campaign_id: "old", fetched_at: "2026-12-04T18:00:00Z", spend: 150, conversations: 2, whatsapp_opens: 4, leads: 0 },
      { campaign_id: "new", fetched_at: "2026-12-04T18:00:00Z", spend: 20, conversations: 0, whatsapp_opens: 0, leads: 0 }];
    const campaigns = [{ id: "old", created_at: "2026-10-01T00:00:00Z" }, { id: "new", created_at: "2026-12-01T00:00:00Z" }];
    const { client, count } = fake(rows);
    const snapshots = await readCampaignSnapshots(client, campaigns, NOW);
    expect(count()).toBe(2);
    expect(snapshots.get("old")?.map((row) => row.spend)).toEqual([50, 150]);
    expect(snapshots.get("new")).toHaveLength(1);
  });

  it("pages through hourly results: 3 campaigns x 21 days equals reading each alone", async () => {
    const campaigns = campaignsOf(3);
    const hourly = (id: string, scale: number): Row[] => Array.from({ length: 24 * 21 }, (_, hour) => ({
      campaign_id: id, fetched_at: new Date(Date.parse("2026-11-14T10:00:00Z") + hour * 3_600_000).toISOString(),
      spend: (hour + 1) * scale, conversations: hour + 1, whatsapp_opens: hour + 1, leads: 0,
    }));
    const all = campaigns.flatMap((campaign, index) => hourly(campaign.id, index + 1));
    const { client, count } = fake(all);
    const shared = await readCampaignSnapshots(client, campaigns, NOW);
    expect(count()).toBe(2);
    for (const [index, campaign] of campaigns.entries()) {
      const alone = await readCampaignSnapshots(fake(hourly(campaign.id, index + 1)).client, [campaign], NOW);
      expect(shared.get(campaign.id)).toEqual(alone.get(campaign.id));
      expect(shared.get(campaign.id)).not.toHaveLength(0);
    }
  });

  it("reads nothing for no campaigns, and throws when the read fails", async () => {
    const { client, count } = fake([]);
    expect((await readCampaignSnapshots(client, [], NOW)).size).toBe(0);
    expect(count()).toBe(0);
    const failing = { from: () => ({ select: () => ({ in: () => ({ gte: () => ({ order: () => ({ order: () => ({ range: () => Promise.resolve({ data: null, error: { message: "x" } }) }) }) }) }) }) }) };
    await expect(readCampaignSnapshots(failing as never, campaignsOf(1), NOW)).rejects.toThrow("Results could not be read.");
  });
});
