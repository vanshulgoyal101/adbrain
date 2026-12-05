import { medianReplyMinutes } from "@/lib/leads/first-reply";
import type { ScoreEvent, ScoreRow } from "./core-scoreboard";
import { IST_MS, RESULTS_PAGES, fmtPct, istDay, median, percent, plural } from "./scoreboard-math";

const DAY = 86_400_000;

/** The last complete Monday 00:00 – Sunday 23:59 IST week before `now`, as instants. */
export function lastIstWeek(now: Date): { start: number; end: number } {
  const ist = now.getTime() + IST_MS;
  const midnight = Math.floor(ist / DAY) * DAY;
  const weekday = (new Date(midnight).getUTCDay() + 6) % 7; // Monday = 0
  const thisMonday = midnight - weekday * DAY - IST_MS;
  return { start: thisMonday - 7 * DAY, end: thisMonday };
}

/** #1242 / #1284: what the north-star rows read beyond the window's events (the script and cron fetch it). */
export type NorthStarData = {
  /** Accounts (`auth.users`) created since the last full week began; internal ones are filtered here. */
  signUps: Array<{ id: string; created_at: string }>;
  businesses: Array<{ id: string; owner_id: string }>;
  /** `audit_log` campaign.resume / campaign.pause / spend.auto_paused rows (entity_id = campaign), oldest first. */
  campaignChanges: Array<{ campaign_id: string; business_id: string; action: string; created_at: string }>;
  /** Current status, for campaigns with no change on record (synced or older ones). */
  campaigns: Array<{ id: string; business_id: string; status: string }>;
  /** `page.view` rows on the results pages during the last full week. */
  pageViews: Array<{ user_id: string; route: string; created_at: string }>;
  /** `ui.action` taps on Help on WhatsApp (`help.whatsapp`) since the cohort week began. */
  helpTaps: Array<{ user_id: string; created_at: string }>;
  /** Leads created in the trailing 7 days (forms and logged WhatsApp chats), Meta test leads and internal businesses left out. */
  leads: Array<{ created_time: string | null; created_at: string; first_contacted_at: string | null }>;
  internalUserIds: string[];
  now: Date;
};

const shortDate = (at: number) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(at);
const duration = (minutes: number) => minutes < 120 ? `${Math.round(minutes)} min` : minutes < 2 * 24 * 60 ? `${(minutes / 60).toFixed(1)} h` : `${(minutes / 1440).toFixed(1)} days`;

/**
 * #1242: #1226's north-star rows, exactly as the CPO defined them on #1284 (QA 2 mapped them to columns). Owners only:
 * internal, demo and smoke accounts and their businesses are left out. Weeks run Monday–Sunday IST.
 */
export function northStarRows(events: ScoreEvent[], data: NorthStarData): ScoreRow[] {
  const internal = new Set(data.internalUserIds);
  const businesses = data.businesses.filter((business) => !internal.has(business.owner_id));
  const ownerOf = new Map(businesses.map((business) => [business.id, business.owner_id]));
  const week = lastIstWeek(data.now);
  const rows: ScoreRow[] = [];
  const firstLive = new Map<string, number>();
  for (const change of data.campaignChanges) {
    const owner = ownerOf.get(change.business_id);
    if (owner && change.action === "campaign.resume" && !firstLive.has(owner)) firstLive.set(owner, Date.parse(change.created_at));
  }
  const cohort = data.signUps.filter((user) => !internal.has(user.id) && Date.parse(user.created_at) >= week.start && Date.parse(user.created_at) < week.end);
  const label = `week of ${shortDate(week.start)}`;
  const matures = week.end + 14 * DAY;

  {
    // A campaign is created paused, so the owner's first resume is the activation; counted up to 14 days after sign-up.
    const minutes = cohort.flatMap((user) => {
      const start = Date.parse(user.created_at);
      const live = firstLive.get(user.id);
      return live !== undefined && live >= start && live - start <= 14 * DAY ? [(live - start) / 60_000] : [];
    });
    const middle = median(minutes);
    rows.push({
      step: "Sign-up → first campaign live",
      now: cohort.length
        ? `${label}: ${plural(cohort.length, "sign-up")}, ${fmtPct(Math.round(percent(minutes.length, cohort.length)))} live${middle === null ? "" : `, median ${duration(middle)}`}${data.now.getTime() < matures ? ` (counting until ${shortDate(matures - 1)})` : ""}`
        : `${label}: no sign-ups`,
      target: "median ≤ 10 min (#1226)",
      met: middle === null ? null : middle <= 10,
    });
  }

  {
    const owned = events.filter((event) => event.user_id && !internal.has(event.user_id)).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
    const by = (user: string, test: (event: ScoreEvent) => boolean) => owned.filter((event) => event.user_id === user && test(event));
    const users = [...new Set(owned.filter((event) => event.name === "creative.batch").map((event) => event.user_id!))];
    const measured = owned.some((event) => event.name === "ui.tap");
    const taps = users.flatMap((user) => {
      const batch = by(user, (event) => event.name === "creative.batch")[0];
      const start = by(user, (event) => event.name === "page.view" && event.attributes?.route === "/create"
        && Date.parse(event.created_at) <= Date.parse(batch.created_at)).at(-1) ?? batch;
      const end = by(user, (event) => event.name === "campaign.resume" && event.outcome === "success" && Date.parse(event.created_at) >= Date.parse(batch.created_at))[0];
      if (!end) return [];
      return [by(user, (event) => event.name === "ui.tap" && event.created_at >= start.created_at && event.created_at <= end.created_at).length];
    });
    const middle = median(taps);
    rows.push({
      step: "Taps, Create → live",
      now: !measured ? "not measured yet (`ui.tap` events start with #1242; QA's release walk meanwhile)"
        : taps.length ? `${plural(taps.length, "owner")} reached live: median ${Math.round(middle!)} taps` : `no owner reached live (${plural(users.length, "owner")} made ads)`,
      target: "≤ 12 taps (#1226)",
      met: measured && middle !== null ? middle <= 12 : null,
    });
  }

  {
    // Setup calls logged on #796 aren't in the data; this row counts the in-app help taps only.
    const helped = cohort.filter((user) => {
      const live = firstLive.get(user.id) ?? Infinity;
      return data.helpTaps.some((tap) => tap.user_id === user.id && Date.parse(tap.created_at) < live);
    }).length;
    rows.push({
      step: "Owners needing help",
      now: cohort.length ? `${label}: ${helped} of ${plural(cohort.length, "new owner")} tapped Help on WhatsApp before going live (#796 calls not counted)` : `${label}: no new owners`,
      target: "≤ 1 in 3 pilots (#1226)",
      met: cohort.length ? helped * 3 <= cohort.length : null,
    });
  }

  {
    const contacted = data.leads.filter((lead) => lead.first_contacted_at).length;
    const middle = medianReplyMinutes(data.leads);
    rows.push({
      step: "Time to first contact",
      now: data.leads.length
        ? `${plural(data.leads.length, "enquiry", "enquiries")} in 7 days: ${fmtPct(Math.round(percent(contacted, data.leads.length)))} contacted${middle === null ? "" : `, median ${duration(middle)}`}`
        : "no enquiries in 7 days",
      target: "median ≤ 15 min (#1226)",
      met: middle === null ? null : middle <= 15,
    });
  }

  {
    // Active in the week: active at its start (last earlier change a resume, or none and active now), or resumed in it.
    const changesOf = new Map<string, typeof data.campaignChanges>();
    for (const change of data.campaignChanges) changesOf.set(change.campaign_id, [...(changesOf.get(change.campaign_id) ?? []), change]);
    const activeOwners = new Set(data.campaigns.filter((campaign) => {
      const changes = changesOf.get(campaign.id) ?? [];
      if (!changes.length) return campaign.status === "active";
      const before = changes.filter((change) => Date.parse(change.created_at) < week.start).at(-1);
      const during = changes.some((change) => change.action === "campaign.resume" && Date.parse(change.created_at) >= week.start && Date.parse(change.created_at) < week.end);
      return before?.action === "campaign.resume" || during;
    }).map((campaign) => ownerOf.get(campaign.business_id)).filter((owner): owner is string => Boolean(owner)));
    const days = [...activeOwners].map((owner) => new Set(data.pageViews.filter((view) => view.user_id === owner
      && (RESULTS_PAGES as readonly string[]).includes(view.route)
      && Date.parse(view.created_at) >= week.start && Date.parse(view.created_at) < week.end).map((view) => istDay(view.created_at))).size);
    const middle = median(days);
    rows.push({
      step: "Weekly return (results views)",
      now: activeOwners.size ? `${label}: ${plural(activeOwners.size, "owner")} with a live campaign: median ${middle} ${middle === 1 ? "day" : "days"}` : `${label}: no owner outside the team had a live campaign`,
      target: "≥ 3 days a week (#1226)",
      met: middle === null ? null : middle >= 3,
    });
  }
  return rows;
}
