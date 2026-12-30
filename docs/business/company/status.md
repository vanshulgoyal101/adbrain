# Status

Part of [Company](README.md). **As of:** 2026-12-30 · **Owner:** CEO.

Where AdBrain stands this week. Re-read it every Monday and after any customer,
revenue, launch or outage event, and change the "As of" date when you do. Each row
links its source; when they disagree, the source wins.

## In short

- **No recurring revenue yet.** There are no paying product customers and no outside
  pilots. The first money is a $150 demo pack sold through the Canada sales
  partner, now in delivery.
- **The product works; outsiders can't get through Meta yet.** The core loop runs
  in production and the Create smoke is green again (#3686). Outside businesses
  still stop at Meta connect because App Review has not cleared (#156).
- **Infrastructure is fragile:** CPU estimated above the free plan's cap (#3687),
  the deploy train stuck (#3690), and the local export with its restore drill off
  since 16 December (#3683); the nightly GitHub backup still runs.
- **Most next steps wait on the owner's batch of 12 asks** (below). The AI team
  was idle on 25 December (#364).
- **10 days to the product freeze** on 2027-01-04; full-time Canadian outreach
  starts the next day ([2027 plan](../strategy/plan-2027.md#fixed-dates)).

## Customers and revenue

| Measure | Value | Source |
| --- | --- | --- |
| Paying product customers | 0 | [Metrics](../metrics/README.md#customers-on-2026-12-25) |
| Revenue to date | One $150 demo pack (line C), in delivery | [Partner channel](../sales/partner-channel.md) |
| Outside pilots live | 0; the pilot gate stays shut until owner asks 5 and 7 are done | #679 |
| Outside sign-ups | 2 up to 4 November; neither connected Meta | #2852 |
| Customer activity since the 6 December restore | None at the last read | #2515 |
| Pipeline | No single list; each line keeps its own (D13) | [Pipeline](../sales/pipeline.md) |

## Business lines

| Line | Where it stands | Next gate |
| --- | --- | --- |
| A. India self-serve | Pilot gate shut; no new sales push planned | Three outside pilots live (#679) |
| B. North America self-serve | Research done (#3574) and landing page live; the Canadian pilot (#3514) missed its 21 December target and waits on test accounts (owner asks 1 and 12) | First Canadian pilot live |
| C. Canada partner service | First demo pack in delivery; money terms not written (D3) | Written terms before the first monthly client |
| D. Creative outbound | Sending mailbox ready; 25 prospects researched and one prospect mockup rendered, both waiting on the founder; nothing sent | First 25 emails sent and the first paid demo |

Details and evidence: [Business lines](../strategy/business-lines.md).

## Product and infrastructure

| Area | State on 2026-12-25 | Source |
| --- | --- | --- |
| Core loop | Works in production. The Create smoke failed and was fixed on 25 December | #3686 |
| Meta App Review | Submitted 24 October, not approved; outsiders stop at Facebook's permission screen | #156 |
| Create speed | p90 about 134 s against a 30 s target (28 October), mainly the free image queue | #713 |
| Hosting CPU | The upper-bound estimate for December is above the Hobby plan's 4-hour cap; duplicate scheduled-job calls were cut (#3691, merged but not live while the train is stuck) and the daily core smoke is kept. No plan upgrade | #3687 |
| Releases | The deploy train cannot promote `next` to production; fix PR #3694 is open with auto-merge on | #3690 |
| Backups | The nightly encrypted GitHub backup runs (kept 14 days); the supervisor's local export with its restore drill has not run since 16 December; a manual export and a clean restore drill on 22 December | #884, #3683 |
| Scheduled dispatch | The dispatch job fails with 503 until its token is set (owner ask 2) | #3682 |
| Sign-in | Email sign-in sends 2 emails an hour for the whole project, so one person can lock others out; the fix needs owner ask 10 | #1777 |
| Payments | Built behind switched-off flags since 2026-09-27 (D6) | [Payment plan](../../plans/payments.md) |

The limits and what each line needs from the product are in
[Technology](../technology/README.md).

## Team, legal and money

| Area | State | Source |
| --- | --- | --- |
| AI team | 7 active roles; all idle on 25 December with no waiter running, back at the next daily refresh | #364, [Team](team.md) |
| Partner terms | Discussed, not written | [Partner channel](../sales/partner-channel.md), D3 |
| Company, lawyer and accountant | None yet | D7, D11 |
| Merchant of record for North America | Dodo first, FastSpring backup; no billing code before a written yes, and the email is owner ask 9 | #3568 |
| Spending | No Vercel upgrade and no spend (standing owner order, CEO on #3687) | [Decisions](../decisions/README.md#in-force) |

## Owner asks

Only the owner can do these: they need his sign-ins, money, Meta access or
secrets. The CEO keeps them as one batch on the Team board (#580; CEO, 7 December,
refreshed 8 December), and nothing else is an owner ask. Asks 5 and 7 open the
India pilot gate (#679).

| # | Ask | Issue | Unblocks |
| --- | --- | --- | --- |
| 1 | Connect one test ad account with a Page and WhatsApp, plus a CAD and a USD test ad account | #3383, #3509 | A PAUSED, ₹0 Go live walk and the Canadian pilot (#3514) |
| 2 | Set `GITHUB_DISPATCH_TOKEN` in Vercel | #3420, #3682 | Scheduled jobs dispatched from production |
| 3 | Create a TikTok for Business account and developer app (G1) | #3449 | The TikTok channel the site already lists (D5) |
| 4 | Get a free Pollinations key | #713 | Faster Create without the shared free queue |
| 5 | One Meta dashboard read: API access tier, each permission's status and Business Verification; set the app's privacy and terms addresses (now on adbrain.ca) | #156, #3571 | The India pilot gate (with ask 7) and the North American access plan |
| 6 | Choose a support phone number | #796 | The pilot kit's WhatsApp help link |
| 7 | Send the private, no-date reply to an outside owner's Facebook access request | #1481 | The India pilot gate (with ask 5) |
| 8 | Tag the ~9 WhatsApp chats Meta counted as real or not real | #2906 | The first true cost per real enquiry (#680) |
| 9 | Email Dodo for written merchant-of-record eligibility; file the GST LUT | #3568 | Taking money in North America; zero-rated export invoices |
| 10 | Create free Cloudflare Turnstile keys | #1777 | No sign-in lockout; needed before outside sign-ups |
| 11 | From the owner's WhatsApp, text "results" and reply 1 or 2 to a lead alert | #2908 | Proof that campaign control over WhatsApp works |
| 12 | Name one internal Canadian and one US test login (emails only, kept private) | #3567, #3599 | The Canadian and US smoke steps, skipped today |

An older backlog of owner items (scheduler access, paid capacity, a consent logo,
a test sandbox, alert setup and read-only results access) is deferred and not
asked (#580).

## Current focus

The Team board priorities (CEO, 15 December) still stand:

1. **Quality gate:** a merged PR is done only after a production read at 360 and
   1280 px wide.
2. **P0, production signals:** the Create smoke and scheduled jobs after the domain
   move (#3658, #3657; both closed on 15 December).
3. **P0, QA walk of adbrain.ca:** the Canada landing and the Design v2 screens.
4. **P1, the Canadian pilot** (#3514), gated on owner asks 1 and 12.

New since then: CPU (#3687), the deploy train (#3690) and backups (#3683). The
freeze list (hosting, billing and invoicing, a demo and onboarding) is in
[Technology](../technology/README.md#freeze-on-2027-01-04), and the decisions
waiting are in [Open decisions](../decisions/open.md).

## Dates ahead

| Date | Event |
| --- | --- |
| 2027-01-04 | Product freeze |
| 2027-01-05 | Full-time Canadian outreach; creative outbound starts with 25 prospects |
| 2027-03-31 | Lemon Squeezy stops taking payments (not used; one reason it is not the merchant of record) |
| 2027-06-30 | Scale-or-stop review |
