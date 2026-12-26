# Metrics

Part of [Business handbook](../README.md). **As of:** 2026-12-25 · **Owner:** CEO.

What AdBrain measures to make decisions, the latest values, where each number lives
and what is not measured yet. Revenue, margins and client figures stay in the private
notes; this page holds the definitions and the public test figures.

## The number each line is judged by

| Line | Number | Target | Latest | Source |
| --- | --- | --- | --- | --- |
| A. India plan | ₹ per real enquiry: spend divided by chats the owner marks as real | ₹100 or less in two runs in a row (#680) | Not met. October tests: ₹163–374 per WhatsApp chat; later, ₹1,672 brought 9 chats and 0 real enquiries (#2906). No outside pilot live (#679) | [India pilots](../sales/india-pilots.md) |
| B. North America plan | Weekly active campaigns with at least one genuine lead, by market | First Canadian pilot live (#3514) | 0; the pilot is blocked on test accounts | #3573 |
| C. Partner services | Paying monthly clients, and founder hours per client | Three by the end of Q1 2027 (proposal) | One demo pack sold; no monthly client | [Partner channel](../sales/partner-channel.md) |
| D. Creative outbound | Positive replies per 100 emails; paid demo packs | 3% or more of the first 100 (proposal) | No emails sent | [Creative outbound](../sales/creative-outbound.md) |
| Company | Net profit a month ([definition](../strategy/plan-2027.md)) | ₹5–10 lakh a month by Q4 2027 | Not measured | Private notes |

Scale and stop signals per line: [Business lines](../strategy/business-lines.md#proposed-stop-and-scale-signals).

## Customers on 2026-12-25

| Measure | Value | Source |
| --- | --- | --- |
| Paying product customers | 0 | [Status](../company/status.md) |
| Outside pilots live | 0; the pilot gate stays shut until owner asks 5 and 7 are done | #679 |
| Outside businesses connected to Meta | 0; outsiders stop at Facebook's permission screen | #2852 |
| Customer activity after the 6 December restore | None at the last read | #2515 |

## Product health

Targets from the core review (#681) and the UX plan (#1226). The October baselines are
mostly test traffic: in that window no outside user had a single event.

| Measure | Target | Last measured | Source |
| --- | --- | --- | --- |
| Prepare a campaign plan | 95% succeed, p90 under 8 s | Unmeasured since early November; the earlier "0 of 89 succeeded" was a logging error, since fixed | #681 |
| Create | 95% of batches give 3 usable ads, p90 under 30 s | p90 about 134 s (28 October); 59 ads lost in two weeks with no recorded cause | #713, #2515 |
| Launch | 99.5% succeed | 10 failures in 1,549 (26 October) | #681 |
| Results | No more than 15 minutes old, and say when | Not tracked against the target | #681 |
| Sign-up to first campaign live | 10 minutes or less (median) | Not measured | #1226 |
| Taps from Create to live on Meta | 12 or fewer | About 25 (estimate) | #1226 |
| Phone pages | axe 0; LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 | axe 0 on the screens walked | #1226 |
| Core smoke after every deploy | Green | Runs on every production deploy | `npm run smoke:core` |

## Funnels

- **Activation** (#338): signed up → Brand saved → first ad → ad approved → Campaigns
  opened → asked to connect Meta → connected → top-up paid → campaign created → first
  lead or chat. `node scripts/funnel.mjs` shows where each sign-up stopped
  ([runbook](../../operations/runbooks/activation-funnel.md)).
- **Pilots** (#1697): prepared → handed over → live → day 7, on the core scoreboard.
- **Sales stages:** Live, Engaged, Proven, Won ([Sales](../sales/README.md#stages)).
- **North American scoreboard** (#3573, proposed for #3514, not built): by country and
  currency, without test accounts: weekly active campaigns with a genuine lead, time to
  first lead, trial to paid, monthly churn, months to earn back the cost of winning a
  customer, gross margin after AI cost, credits used against the allowance, campaigns
  stuck in Meta's learning phase over 7 days, and net revenue retention. Outside
  benchmarks (vendor data, medium confidence): 4–15% of no-card trials convert to
  paid; Meta's learning phase ends at about 50 results in 7 days.

## Where the numbers live

| Number | Where | Read with |
| --- | --- | --- |
| Product events: sign-ups, ads, launches, failures | `product_events`, kept about 90 days, then daily totals | `npm run stats` |
| AI cost per call, ad and Create run | `llm_usage_events` (estimated US dollars) | `npm run stats` |
| Core loop success and speed | Core scoreboard | `npm run core-scoreboard` |
| Phone experience | UX scoreboard | `npm run ux-scoreboard` |
| Activation funnel | `product_events` | `node scripts/funnel.mjs` |
| What each campaign taught | Campaign learnings | `npm run learnings` |
| Team delivery: PRs, cycle time, idle time | GitHub | `npm run team-metrics` |
| Hosting use against the plan's limits | Vercel usage, read by DevOps | #3687 |
| Revenue, margins, pipeline, client hours | Not in any system yet | Decision D13 |

These scripts read production and exclude internal and smoke accounts by default;
running them needs the production keys ([observability](../../operations/observability.md)).

## Not measured yet

1. **Website visits and where they come from:** the public pages on adbrain.ca have
   no visit analytics. Page views are logged only inside the signed-in product, and
   not for browsers that send Do Not Track or Global Privacy Control.
2. **The sales pipeline:** replies, calls, demos and conversion per channel (D13,
   [Pipeline](../sales/pipeline.md)).
3. **Revenue and profit per line and client:** no ledger; the 2027 plan needs a weekly
   read ([Unit economics](../finance/unit-economics.md)).
4. **Real enquiries after the click:** needs owners to tag chats (#2906) and WhatsApp
   results (#2908), both waiting on the owner.
5. **Founder hours per client and cost per creative deliverable** for lines C and D;
   the Q2 margin goal depends on both.

## Weekly scorecard (proposal)

Filled in every Monday from the sources above, one row per week. Rows with money go in
the private notes; the rest can live on the team board.

| Row | Definition | Source |
| --- | --- | --- |
| Outside sign-ups | New users, without internal and smoke accounts | `node scripts/funnel.mjs` |
| Meta connected and campaigns live | Outside businesses at each step | Funnel and core scoreboard |
| Real enquiries and ₹ per real enquiry | Owner-marked, per campaign | Pilot scoreboard (#2965) |
| Pipeline | Count per line and stage, new and lost this week | [Pipeline](../sales/pipeline.md) |
| Outbound | Emails sent, replies, positive replies, unsubscribes | Sending mailbox |
| Paying customers and monthly revenue per line | Private | Private notes |
| Cash in, costs out, net profit | Private | Private notes |
| Core health | Days the core smoke was green; Create p90 | `npm run core-scoreboard` |
| Hosting | CPU hours used against the 4-hour limit | #3687 |
| Owner asks waiting | Count on the team board | #580 |
