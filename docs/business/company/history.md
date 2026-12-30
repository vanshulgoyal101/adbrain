# History

Part of [Company](README.md). **As of:** 2026-12-30 · **Owner:** CEO.

How AdBrain got here, month by month, and what each phase taught. Dated release
checkpoints for August to October are private
(`vbrain-private: projects/adbrain-history.md`). The decisions still in force are in
[Decisions](../decisions/README.md).

## At a glance

| Period | Phase | What changed |
| --- | --- | --- |
| August–September 2026 | The base | Brand Brain, the ad studio, the first paused Meta launch and the first production Meta connection |
| October 2026 | Core-loop sprint in India | The core loop live in production, App Review submitted, the first capped real run, the ₹999 price and a fast-growing AI team |
| November 2026 | Outage | Production down for a month at the free hosting plan's CPU cap; team paused; strategy reset |
| December 2026 | Restart and a turn to North America | A 7-role team, the North America plan, adbrain.ca, Design v2 and the first sale through the Canada partner |

## August–September 2026: the base

- **2026-08-02:** the code starts as "Phase 0: Brand Brain + Creative Studio". The
  same day adds a paused Meta lead-campaign launch, results, campaign sync and the AI
  campaign planner.
- **2026-08-12:** real location targeting, a lead inbox with a WhatsApp-style digest,
  search pages and a guard against unsafe web fetches.
- **2026-09-07:** the first pull request (#1). **2026-09-08:** the first Meta
  connection in production, limited to the founder's own business (#2).
- **2026-09-26:** the first issues, including Razorpay checkout (#45) and ad-spend
  guardrails (#49).
- **2026-09-27:** payments built but switched off behind flags (#1183).
- **2026-09-29:** the core-loop epic (#74): Brand, Create 3 ads, review, launch a
  PAUSED campaign, then sync and pause.

## October 2026: the core-loop sprint

About 1,286 PRs merged, the busiest month by far.

- **10-21:** the first PAUSED campaign launched in production (#109); the core
  regression gate and the smoke-and-rollback after each deploy (#110, #111). Owner
  rule: develop fast, directly in production, without breaking the core.
- **10-22:** Meta App Review tracked (#156) and a safe first activation planned (#157).
- **10-23:** the core loop works in production (#74 closed). No email provider:
  enquiry alerts go to WhatsApp (#254).
- **10-24:** the free hosting plan's 100-deploys-a-day cap is hit, so a deploy train
  batches releases (#461); the team stays on Vercel (#465). App Review submitted
  (#156). Create's assistant fails about 1 call in 3 (#410), and the paid AI
  provider's spending limit is hit (#449).
- **10-25:** the Team board (#580); Reviewer and QA 2 added (#575); the learning
  ledger (#588).
- **10-26:** the first real run with a Meta-side cap: ₹815 of an ₹840 cap spent,
  then paused (#157). The pilots issue (#679), the ₹100-per-enquiry goal (#680), the
  core review sprint (#681) and the own-media epic (#744).
- **10-27:** `core-approval` becomes a required check (#926).
- **10-28:** the price set at ₹999 a month (#718); margins never shown (#1235); lean
  scope (#1171); the removed-features log (#1173) and the parked register (#1258);
  go-to-market made P0 (#1315); clinic pilots paused (#1427); a privacy audit of
  the public repo (#1605).
- **10-29:** the target architecture (#1792) and the operating experiments (#2360).
  The last WhatsApp test arm missed the ₹100 target at about ₹222 a chat (#588).
- **10-30 to 10-31:** the outcome filter (owner, 30 October), then off-core items
  closed (CEO, 31 October).

## November 2026: the outage

About 284 PRs merged.

- **11-01:** five more AI roles (#2488). The free Cloudflare (#2413) and Supabase
  (#884) plans are kept.
- **11-02:** website and app ads asked for (#2595). An outside pilot stops at Meta's
  app-access gate (#2538), and the pilot window moves to 5 November or 12–19
  November (#1315). Deleting a stalled CEO chat ends 19 worker chats
  ([incident](https://github.com/vanshulgoyal101/skills/blob/main/incidents/adbrain-nested-session-handover.md)).
- **11-05, about 12:00 UTC:** production goes down. Vercel answers 402 for every
  page and job after the Hobby plan's monthly CPU cap is used up (SEV1, #2884).
- **11-06:** the owner pauses the team.
- **11-09:** the strategy reset (#2905): AdBrain is the customer-getting system for
  local businesses, not an AI ad generator. Post-click enquiries (#2906) and
  WhatsApp control (#2908) open. The pilot evidence so far: of ₹1,672 spent, Meta
  counted 9 chats and none was logged as a real enquiry (#2906).
- **11-13 to 12-03:** the team is paused; only three issues are opened (#2915,
  #2916, #2917).

## December 2026: restart and North America

About 447 PRs merged to the 25th.

- **12-03:** the team restarts on Copilot Fusion: 22 chats, cut to 11 the same day
  (#2927).
- **12-04:** the roster of 7; #2905 adopted; Graph API v27 (#2922); the first video
  slice, Meta's image animation as an opt-in (#2974).
- **12-06:** production restored (#2884). The owner hits a bug on first use (#3379),
  which starts a deep bug scan (#3380).
- **12-07:** the North America plan (#3507) and the owner's batch of asks (#580).
- **12-08:** North America research and decisions: the home-services niche (#3570),
  test prices (#3569) and the merchant-of-record order (#3568). The chat watchdog is
  switched off.
- **12-10 to 12-12:** the Canada landing page (#3605); the owner takes a separate
  creative landing page on its own domain as his own project (#3602, parked).
- **12-13:** Design v2 across the product (#3633).
- **12-14:** adbrain.ca becomes the main address; the Create smoke breaks on the
  redirect and is fixed the next day (#3658, #3666).
- **12-16:** the supervisor's nightly export fails (#3683), and the scheduled dispatch job is found
  failing because its token was never set (#3682).
- **By late December:** the first sale, a $150 demo pack through the Canada-based
  sales partner, and a plan for creative outbound to US and Canadian brands.
- **12-25:** the Create smoke fixed (#3686); the CPU ceiling estimate above the cap
  (#3687); the deploy train stuck (#3690); this handbook (#3692).
- **12-25 to 12-30:** in a separate assistant project the owner settles lines C and D
  as a service that sells finished work (paid demo, then a retainer), not software
  subscriptions; a 90-file ad production playbook, 25 researched prospects, a line D
  site draft and the first prospect mockup follow. The playbook and its lessons reach
  `.github/skills` in #3701.

## What the history teaches

| Lesson | Evidence | What changed |
| --- | --- | --- |
| Free plans fail hard at their caps | A month down at Vercel's CPU cap (#2884) | CPU alerts at 2 hours (#2899), fewer scheduled jobs (#3691); the plan choice is D12 |
| Output is not outcome | 1,286 merged PRs in October and still 0 outside pilots | The outcome filter (#580) and the 7-role roster (#2927) |
| Platform gates set the pace | App Review pending since 24 October; every outside sign-up stopped at Meta connect (#2852) | Lines C and D, which don't need App Review (D1) |
| Count real enquiries, not the platform's count | Meta counted 9 chats from ₹1,672; none was logged as real (#2906) | Post-click work (#2906) and owner ask 8 |
| More agents means more coordination | Comments per PR rose from 4.4 to 8.2 between 30 October and 5 November as roles were added (#2360); one deleted chat took 19 workers with it | Independent chats, a comment cap and a smaller roster |
| Write terms down before money moves | The first client came before written partner terms | D3 |
