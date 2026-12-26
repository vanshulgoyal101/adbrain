# Team

Part of [Company](README.md). **As of:** 2026-12-25 · **Owner:** CEO.

Who does the work: one founder, a team of AI agents, a sales partner and a freelance
producer. This is the business view. The working rules are in
[AGENTS.md](../../../AGENTS.md) and [Worker orchestration](../../team/orchestration.md),
which win on any conflict.

## People

| Who | Does | Limits and open points |
| --- | --- | --- |
| The founder (owner) | Sets direction, sells (India and creative outbound), manages delivery and is the only one who can sign in to providers, spend money, set secrets and change production settings | His hours are the binding constraint ([Business lines](../strategy/business-lines.md#what-the-lines-share)); 12 asks wait on him ([Status](status.md#owner-asks)) |
| Canada-based sales partner | Sells line C and is the client-facing local presence in Canada | Terms discussed, not written (D3); name and terms are private |
| Freelance producer | Makes the paid AI video and photo work for demo packs | Paid per job; rights and confidentiality not in writing (D9) |
| AI team | Plans, builds, tests, releases and runs the product | Seven active roles, below |

There is no employee, lawyer, accountant or support person (D7).

## AI roles

Every role is an AI chat with its own lane. The active roster since 4 December
(#2927):

| Role | Owns |
| --- | --- |
| CEO | Priorities and dates, money and budgets, decisions, the owner's batch of asks, the Team board (#580) and pilots |
| CTO | Technical direction and briefs, assigning work, CI and production health, reviews of high-risk changes, publishing lessons |
| Dev 2 | Create and Go live, Create speed (#713) and Meta App Review (#156) |
| Dev 3 | Brand screens and website and app ads (#2595) |
| Dev 5 | Owners' own photos and videos (#744) |
| QA | The single `core-approval` reviewer, production walks and red tests; the CTO is the second reviewer for money and migrations |
| DevOps | Releases, database migrations, secrets, production settings, rollback and the production guard |

Parked roles have no chat and get no work: Reviewer, Dev 4, Speed, CPO and every
other role used before (QA 2, Dev 6, Janitor, Scout and more).

## How work flows

- **GitHub is the work channel.** Each item has one `owner:<role>` label; a hand-off
  is that label plus a one-line `→ Role:` comment. PR titles start with the issue
  number. Comments only hand off, give a verdict, record a decision or add a new
  fact.
- **Pull, don't wait.** An idle role runs `node scripts/wait-for-work.mjs --me <role>`,
  which wakes it for new work or offers the oldest `ready` item in its lane.
- **One owner end to end.** The author takes an issue from code to production and
  hands off only at a hard gate: money, Meta writes, migrations, secrets, production
  settings or `core-approval`.
- **Shipping.** PRs go to `next` and merge on green checks (build, test, core and
  secrets). The deploy train promotes `next` to production at most every 2 hours.
  Changes to Meta, launch, money or migrations need one approval, or two for money
  and migrations. The core smoke runs after every deploy, and a core break rolls back
  first.
- **The outcome filter.** Work must make the core loop work in production, get an
  outside pilot live or lower the cost per enquiry (#580). Whether that filter fits
  2027 is decision D2.
- **Lessons** go on the closed issue as a `Lesson:` line; the CTO publishes them to
  the shared skills repo.

## Machinery and limits

| Limit | Effect |
| --- | --- |
| One shared Mac | All chats, worktrees and jobs share it; one heavy job (full test suite, build, dev server, browser) per worker, and type checks and full suites run in CI |
| The Mac must be on | Chats stop when it sleeps or VS Code restarts (#2620). A daily refresh at 08:30 IST renews every chat; between refreshes an ended chat stays down |
| Supervisor | A job every 10 minutes starts at most one headless run for a role with work: 40 minutes, 150 AI credits, 8 useful runs a day. Code stops these runs from releasing, migrating, writing to Meta or changing secrets (#1513) |
| One GitHub login | All chats share 5,000 API calls an hour (#2021), and approvals are PR comments because GitHub refuses self-approval |
| Model | All chats run on Copilot Fusion (#2876); the subscription is the owner's (see [Costs](../finance/costs.md)) |
| The owner's gates | Sign-ins, money, Meta writes, secrets and production settings wait for the founder |

When every chat has ended, as on 25 December (#364), nothing moves until the next
daily refresh or until the owner starts one by hand.

## Size over time

| Date | Change | Why | Source |
| --- | --- | --- | --- |
| 2026-10-25 | Reviewer and QA 2 added | CTO review p90 was 11.5 hours; QA had 121 hand-offs in 48 hours | #575 |
| 2026-11-01 | Five roles added (Dev 5, Dev 6, Speed, Janitor, Scout) | More parallel work | #2488 |
| 2026-11-02 | Workers made independent chats | Deleting a stalled CEO chat ended 19 worker chats started inside it | [Incident](https://github.com/vanshulgoyal101/skills/blob/main/incidents/adbrain-nested-session-handover.md) |
| 2026-11-06 | Whole team paused | Production outage (#2884) | #2884 |
| 2026-12-03 | 22 chats restarted, then cut to 11 | Restart after the outage; p90 PR time was 39 hours and 22 chats strained one Mac | #2927 |
| 2026-12-04 | Roster of 7, one approval per gated PR, a comment cap | "Run like a startup… minimum blockers" (owner, 3 December) | #2927 |
| 2026-12-08 | Chat watchdog switched off | All 12 of its automatic resumes failed and only spent credits | [Orchestration](../../team/orchestration.md) |

## Output

| Measure | Value | Source |
| --- | --- | --- |
| Merged PRs per month | September 52, October 1,286, November 284, December 447 (to the 25th) | GitHub search |
| Issues | 1,530 opened, 88 open on 2026-12-25 | GitHub search |
| Baseline week | 1,031 merged PRs in the 7 days to 30 October, 4.4 comments per PR, 11% of changes failed | #2360 |
| Customer result of that output | 0 outside pilots and 0 paying customers so far | [Status](status.md) |

Volume is not progress: on 30 October the owner noted that 1,071 contributions on
29 October had moved the core loop very little, which led to the outcome filter.
Per-role numbers: `npm run team-metrics`.
