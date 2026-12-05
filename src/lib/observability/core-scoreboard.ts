/**
 * Daily core scoreboard (#681): one row per core step with the current number and its Nov 2 target,
 * from `product_events` and `llm_usage_events`, with the production smoke left out (by its auth user
 * id and the businesses it owns). Pure: the cron route fetches the rows, this turns them into numbers.
 * Create is split by image path: internal accounts make free images (Cloudflare, then Pollinations) (spend-policy.ts),
 * customers the paid route, and only the customer path is held to the target.
 * Output is aggregate only (counts, rates, seconds, error codes) because it is posted publicly.
 */

import { istDay, fmtPct, median, p90, percent, plural } from "./scoreboard-math";
import { northStarRows, type NorthStarData } from "./core-scoreboard-northstar";
import { pilotRows, type PilotData } from "./scoreboard-pilots";

export { RESULTS_PAGES, median, p90 } from "./scoreboard-math";
export { lastIstWeek, northStarRows, type NorthStarData } from "./core-scoreboard-northstar";
export { PROSPECT_HANDED_OVER, pilotData, pilotRows, type PilotData } from "./scoreboard-pilots";

/** #1468: the rupee rate the CEO uses for AI money ($5 ≈ ₹420 on #1129); for reading, never billing. */
const INR_PER_USD = 84;

export type ScoreEvent = {
  name: string;
  outcome: string;
  user_id: string | null;
  business_id: string | null;
  duration_ms: number | null;
  attributes: Record<string, unknown> | null;
  created_at: string;
};

export type ScoreAiCall = {
  route: string;
  status: string;
  user_id: string | null;
  business_id: string | null;
  request_id: string | null;
  latency_ms: number | null;
  created_at: string;
};

/** One launch attempt (`campaign_operations`): the create itself, not the reads that share its Meta purpose. */
export type ScoreLaunch = { business_id: string; state: string; created_at: string };

/** An active, Meta-bound campaign and its newest `campaign_results.fetched_at` in the window (null: none). */
export type ScoreActiveResult = { business_id: string; fetched_at: string | null };

/** Newest result per active campaign, from `campaign_results` rows read for the window. */
export function newestResults(campaigns: Array<{ id: string; business_id: string }>, results: Array<{ campaign_id: string; fetched_at: string }>): ScoreActiveResult[] {
  const newest = new Map<string, string>();
  for (const row of results) {
    const seen = newest.get(row.campaign_id);
    if (!seen || Date.parse(row.fetched_at) > Date.parse(seen)) newest.set(row.campaign_id, row.fetched_at);
  }
  return campaigns.map((campaign) => ({ business_id: campaign.business_id, fetched_at: newest.get(campaign.id) ?? null }));
}

export type ScoreRow = { step: string; now: string; target: string; met: boolean | null };

export type Scoreboard = {
  hours: number;
  since: string;
  until: string;
  excluded: { events: number; aiCalls: number };
  rows: ScoreRow[];
  markdown: string;
  manage: ManageSnapshot;
};

export const SCOREBOARD_EVENT_NAMES = [
  "business.create",
  "business.update",
  "brand.autofill",
  "campaign.plan",
  "creative.batch",
  "campaign.review",
  "meta.create_paused",
  "campaign.refresh",
  "meta.read_insights",
  // #1242 north-star baselines (#1226).
  "campaign.resume",
  "page.view",
  "ui.action",
  "ui.tap",
] as const;
/** #1284 weekly return: the screens where an owner sees results and enquiries. */
export const SCOREBOARD_PLAN_ROUTE = "/api/campaigns/plan";
export const SCOREBOARD_AI_ROUTES = ["brand.autofill", "creatives.generate", "creatives.regenerate", "creatives.assistant"] as const;


function topCodes(events: ScoreEvent[], limit = 2): string {
  const counts = new Map<string, number>();
  for (const event of events) {
    const code = typeof event.attributes?.errorCode === "string" ? event.attributes.errorCode : "no code";
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit)
    .map(([code, n]) => `\`${code}\` ×${n}`).join(", ");
}

/** A request succeeds when any of its AI calls succeeded (retries and fallbacks are one request). */
function requestOutcomes(calls: ScoreAiCall[]) {
  const requests = new Map<string, { ok: boolean; start: number; end: number }>();
  calls.forEach((call, index) => {
    const key = call.request_id ?? `call-${index}`;
    const end = Date.parse(call.created_at);
    const start = end - (call.latency_ms ?? 0);
    const ok = call.status !== "error";
    const current = requests.get(key);
    requests.set(key, current
      ? { ok: current.ok || ok, start: Math.min(current.start, start), end: Math.max(current.end, end) }
      : { ok, start, end });
  });
  return [...requests.values()];
}

const hoursOf = (input: { since: Date; until: Date }) => Math.round((input.until.getTime() - input.since.getTime()) / 3_600_000);

/** #1543: what each scheduled run stores about Manage (count = active campaigns, failedCount = with no results). */
export type ManageSnapshot = { count: number; failedCount: number; worstMinutes: number; p90Minutes: number };
export type ScoreManageSnapshot = { created_at: string; attributes: Partial<ManageSnapshot> | null };

export function buildScoreboard(input: {
  events: ScoreEvent[];
  aiCalls: ScoreAiCall[];
  launches: ScoreLaunch[];
  /** Active campaigns now (#992): Manage scores how old their newest results are, not when someone last read them. */
  activeResults: ScoreActiveResult[];
  /** Users whose ads use free images (`freeImagesOnly`): internal accounts not exempt. */
  freeImageUserIds: string[];
  excludedUserIds: string[];
  /**
   * #1136: owners of the window's new businesses. Team accounts (`isInternalUser`) are left out of the Brand row,
   * and a new owner's clock starts at sign-up: setup collects the Brand before it creates the business.
   */
  brandOwners?: { id: string; signedUpAt: string | null; internal: boolean }[];
  excludedBusinessIds: string[];
  /** #1242: the north-star rows' own reads; without them those rows are left out. */
  northStar?: NorthStarData;
  /** #1697: the pilot funnel's facts (counts only). */
  pilots?: PilotData;
  /** #1543: earlier runs' Manage snapshots (`scoreboard.manage` events), so past days can be judged. */
  manageHistory?: ScoreManageSnapshot[];
  since: Date;
  until: Date;
}): Scoreboard {
  const users = new Set(input.excludedUserIds);
  const businesses = new Set(input.excludedBusinessIds);
  const kept = (row: { user_id: string | null; business_id: string | null }) =>
    row.user_id ? !users.has(row.user_id) : !(row.business_id && businesses.has(row.business_id));
  const events = input.events.filter(kept);
  const aiCalls = input.aiCalls.filter(kept);
  const named = (name: string) => events.filter((event) => event.name === name);
  const ai = (route: string) => aiCalls.filter((call) => call.route === route);
  const rows: ScoreRow[] = [];

  {
    const owners = new Map((input.brandOwners ?? []).map((owner) => [owner.id, owner]));
    const allCreates = named("business.create");
    const creates = allCreates.filter((create) => !(create.user_id && owners.get(create.user_id)?.internal));
    const team = allCreates.length - creates.length;
    // #1136: minutes from sign-up (if within 24 h) or else business creation, to its first save Prepare can use (brand/usable.ts).
    const saves = [...creates, ...named("business.update")];
    const measured = saves.some((event) => typeof event.attributes?.brandUsable === "boolean");
    const minutes = creates.flatMap((create) => {
      const created = Date.parse(create.created_at);
      const signedUp = Date.parse(owners.get(create.user_id ?? "")?.signedUpAt ?? "");
      const start = signedUp <= created && created - signedUp <= 24 * 3_600_000 ? signedUp : created;
      const usable = saves.filter((save) => save.business_id === create.business_id && save.attributes?.brandUsable === true
        && Date.parse(save.created_at) >= created).map((save) => Date.parse(save.created_at));
      return usable.length ? [(Math.min(...usable) - start) / 60_000] : [];
    });
    const slowestUsable = p90(minutes);
    const usable = !creates.length ? "" : !measured ? " (usable: not measured yet)"
      : `: ${fmtPct(Math.round(percent(minutes.length, creates.length)))} usable${slowestUsable === null ? "" : `, p90 ${slowestUsable.toFixed(1)} min`}`;
    // #1025: the route's own event counts first-setup autofills (no business yet, so no usage row).
    const autofill = named("brand.autofill");
    const failed = autofill.filter((event) => event.outcome !== "success").length;
    const slowest = p90(autofill.filter((event) => event.outcome === "success" && typeof event.duration_ms === "number").map((event) => event.duration_ms!));
    rows.push({
      step: "Brand",
      now: `${plural(creates.length, "new business", "new businesses")}${team ? ` (${team} team left out)` : ""}${usable}; autofill ${plural(autofill.length, "call")} (${failed} failed${slowest === null ? "" : `, p90 ${(slowest / 1000).toFixed(1)} s`})`,
      target: "sign-up to a usable business (name, category, area, phone or website, offer) in < 2 min on a phone",
      met: creates.length && measured ? slowestUsable !== null && slowestUsable < 2 : null,
    });
  }

  {
    const plans = named("campaign.plan");
    const failed = plans.filter((event) => event.outcome === "failed");
    const partial = plans.filter((event) => event.outcome === "partial").length;
    const rate = percent(plans.length - failed.length, plans.length);
    // #821: the plan event's own duration once it carries one; the plan route's request time before that.
    const planned = plans.filter((event) => typeof event.duration_ms === "number").map((event) => event.duration_ms as number);
    const ms = p90(planned.length ? planned : named("http.request")
      .filter((event) => event.attributes?.route === SCOREBOARD_PLAN_ROUTE && typeof event.duration_ms === "number")
      .map((event) => event.duration_ms as number));
    rows.push({
      step: "Prepare",
      now: plans.length
        ? `${plural(plans.length, "run")}: ${fmtPct(rate)} planned (${partial} partial, ${failed.length} failed${failed.length ? `: ${topCodes(failed)}` : ""}); p90 ${ms === null ? "n/a" : `${(ms / 1000).toFixed(1)} s`}`
        : "no runs",
      target: "≥ 95% success, p90 < 8 s",
      met: plans.length ? rate >= 95 && ms !== null && ms < 8000 : null,
    });
  }

  const free = new Set(input.freeImageUserIds);
  const onFreePath = (row: { user_id: string | null }) => Boolean(row.user_id && free.has(row.user_id));
  for (const [step, freePath] of [["Create (customers, paid images)", false], ["Create (internal, free images)", true]] as const) {
    const batches = named("creative.batch").filter((event) => onFreePath(event) === freePath);
    // #2499: a batch is full when it saved what it asked for (`expected`, else 3); a `fallback` call saved its
    // picture on the next provider, so it is recovered, not failed. #1468: median estimated AI cost per Create.
    const full = batches.filter((event) => event.outcome === "success" && Number(event.attributes?.count ?? 0) >= Number(event.attributes?.expected ?? 3)).length;
    const rate = percent(full, batches.length);
    const calls = ai("creatives.generate").filter((call) => onFreePath(call) === freePath);
    const failedCalls = calls.filter((call) => call.status === "error").length;
    const fellBack = calls.filter((call) => call.status === "fallback").length;
    const seconds = p90(requestOutcomes(calls).map((request) => (request.end - request.start) / 1000));
    const costs = batches.map((event) => event.attributes?.costUsd).filter((usd): usd is number => typeof usd === "number").sort((a, b) => a - b);
    const median = costs.length ? costs[Math.floor((costs.length - 1) / 2)] : null;
    const cost = median === null ? "" : `; median $${median.toFixed(4)} (≈₹${(median * INR_PER_USD).toFixed(2)}) per Create`;
    rows.push({
      step,
      now: batches.length
        ? `${plural(batches.length, "batch", "batches")}: ${fmtPct(rate)} saved every ad asked; AI calls ${failedCalls}/${calls.length} failed${fellBack ? ` (${fellBack} fell back)` : ""}; p90 ${seconds === null ? "n/a" : `${Math.round(seconds)} s`}${cost}`
        : "no batches",
      target: freePath ? "not a target: free images, internal only" : "≥ 95% of batches give 3 usable ads, p90 < 30 s",
      met: freePath || !batches.length ? null : rate >= 95 && seconds !== null && seconds < 30,
    });
  }

  for (const [step, route] of [["Regenerate", "creatives.regenerate"], ["Creative assistant", "creatives.assistant"]] as const) {
    const requests = requestOutcomes(ai(route));
    const rate = percent(requests.filter((request) => request.ok).length, requests.length);
    rows.push({
      step,
      now: requests.length ? `${plural(requests.length, "request")}: ${fmtPct(rate)} succeeded` : "no requests",
      target: "≥ 95%",
      met: requests.length ? rate >= 95 : null,
    });
  }

  {
    const reviews = named("campaign.review");
    const rejected = reviews.filter((event) => event.outcome === "rejected");
    rows.push({
      step: "Review",
      now: reviews.length
        ? `${plural(reviews.length, "review")}: ${reviews.length - rejected.length} passed, ${rejected.length} rejected${rejected.length ? ` (${topCodes(rejected)})` : ""}`
        : "no reviews",
      target: "every rejection names the fix; no real user stuck (walk)",
      met: null,
    });
  }

  {
    // Settled launches only: a running one is neither a success nor a failure yet.
    const launches = input.launches.filter((launch) => !businesses.has(launch.business_id));
    const settled = launches.filter((launch) => !["pending", "running"].includes(launch.state));
    const succeeded = settled.filter((launch) => launch.state === "succeeded").length;
    const states = new Map<string, number>();
    for (const launch of settled) if (launch.state !== "succeeded") states.set(launch.state, (states.get(launch.state) ?? 0) + 1);
    const rate = percent(succeeded, settled.length);
    // `create_paused` is also the purpose of Prepare, lead-form, preflight and WhatsApp-status reads (#615): context, not the score.
    const calls = named("meta.create_paused");
    const failedCalls = calls.filter((event) => event.outcome !== "success");
    const running = launches.length - settled.length;
    rows.push({
      step: "Launch",
      now: `${settled.length ? `${plural(settled.length, "launch", "launches")}: ${fmtPct(rate)} succeeded${states.size ? ` (${[...states].map(([state, n]) => `${state} ×${n}`).join(", ")})` : ""}` : "no launches"}${running ? `, ${running} running` : ""}; Meta calls under \`create_paused\` ${failedCalls.length}/${calls.length} failed${failedCalls.length ? ` (${topCodes(failedCalls)})` : ""}`,
      target: "≥ 99.5%",
      met: settled.length ? rate >= 99.5 : null,
    });
  }

  let manage: ManageSnapshot = { count: 0, failedCount: 0, worstMinutes: 0, p90Minutes: 0 };
  {
    const refreshes = named("campaign.refresh");
    const reads = named("meta.read_insights");
    const failed = [...refreshes, ...reads].filter((event) => event.outcome !== "success").length;
    // #992: the age of the data on screen (newest `fetched_at` per active campaign), the oldest one scored.
    const live = input.activeResults.filter((campaign) => !businesses.has(campaign.business_id));
    const missing = live.filter((campaign) => campaign.fetched_at === null).length;
    const oldest = Math.max(0, ...live.filter((campaign) => campaign.fetched_at !== null)
      .map((campaign) => Math.floor((input.until.getTime() - Date.parse(campaign.fetched_at as string)) / 60_000)));
    const age = !live.length ? "no active campaigns"
      : missing ? `${plural(live.length, "active campaign")}: ${missing} with no results in ${hoursOf(input)} h`
        : `${plural(live.length, "active campaign")}: oldest results ${oldest} min old`;
    rows.push({
      step: "Manage",
      now: `${age}; ${plural(refreshes.length, "sync")}, ${plural(reads.length, "results read")} (${failed} failed)`,
      target: "results ≤ 15 min old, always say when",
      met: live.length ? missing === 0 && oldest <= 15 : null,
    });
    const ages = live.filter((campaign) => campaign.fetched_at !== null)
      .map((campaign) => Math.floor((input.until.getTime() - Date.parse(campaign.fetched_at as string)) / 60_000));
    manage = { count: live.length, failedCount: missing, worstMinutes: oldest, p90Minutes: Math.max(0, p90(ages) ?? 0) };
    if (input.manageHistory?.length) rows.push(manageTrendRow(input.manageHistory));
  }

  if (input.northStar) rows.push(...northStarRows(events, input.northStar));
  if (input.pilots) rows.push(...pilotRows(input.pilots));

  const hours = hoursOf(input);
  const excluded = { events: input.events.length - events.length, aiCalls: input.aiCalls.length - aiCalls.length };
  const mark = (met: boolean | null) => (met === null ? "—" : met ? "✅" : "❌");
  const measured = rows.filter((row) => row.met !== null);
  const markdown = [
    `**Core scoreboard** (production, ${hours} h to ${input.until.toISOString().slice(0, 16)}Z; smoke excluded: ${excluded.events} events, ${excluded.aiCalls} AI calls)`,
    "",
    "| Step | Now | Target | Met |",
    "|---|---|---|---|",
    ...rows.map((row) => `| ${row.step} | ${row.now} | ${row.target} | ${mark(row.met)} |`),
    "",
    `${measured.filter((row) => row.met).length} of ${measured.length} measured rows meet target; — means no data or judged by walks.`,
  ].join("\n");
  return { hours, since: input.since.toISOString(), until: input.until.toISOString(), excluded, rows, markdown, manage };
}

/** #1543: one cell per IST day from the stored snapshots, each day judged by its worst run. */
function manageTrendRow(history: ScoreManageSnapshot[]): ScoreRow {
  const days = new Map<string, ManageSnapshot>();
  for (const snapshot of history) {
    const a = snapshot.attributes ?? {};
    const value = { count: a.count ?? 0, failedCount: a.failedCount ?? 0, worstMinutes: a.worstMinutes ?? 0, p90Minutes: a.p90Minutes ?? 0 };
    const day = istDay(snapshot.created_at);
    const seen = days.get(day);
    const worse = !seen || value.failedCount > seen.failedCount || (value.failedCount === seen.failedCount && value.worstMinutes > seen.worstMinutes);
    if (worse) days.set(day, value);
  }
  const label = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const cells = [...days].sort(([a], [b]) => a.localeCompare(b)).map(([day, value]) => {
    if (!value.count) return { text: `${label(day)} none active`, met: null };
    const met = value.failedCount === 0 && value.worstMinutes <= 15;
    const what = value.failedCount ? `${value.failedCount} with no results` : `${value.worstMinutes} min`;
    return { text: `${label(day)} ${what} ${met ? "✅" : "❌"}`, met };
  });
  const measured = cells.filter((cell) => cell.met !== null);
  return {
    step: "Manage, 7 days",
    now: cells.map((cell) => cell.text).join(" · "),
    target: "every day ≤ 15 min (oldest results at the daily run)",
    met: measured.length ? measured.every((cell) => cell.met) : null,
  };
}
