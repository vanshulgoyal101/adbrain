# Risks

Part of the [Business handbook](README.md). **As of:** 2026-12-25 · **Owner:** CEO.

What could stop AdBrain reaching paying, repeatable customers by the
[2027-06-30 review](strategy/plan-2027.md#fixed-dates), how likely it is, and what
limits it. Likelihood and impact are judged over the next six months: **High**,
**Medium** or **Low**. Review the register monthly, and add a risk the day it
appears.

## Highest now

1. **R9:** no paying customers by the review.
2. **R10:** everything runs through the founder's time and sign-ins.
3. **R1:** hosting goes down again at the free plan's limits.
4. **R15:** no company, lawyer or accountant before the first North American invoice.
5. **R2:** Meta App Review stays pending, so outside self-serve users can't connect.

## Platform and infrastructure

| # | Risk | Likelihood | Impact | Mitigation | Owner | Link |
| --- | --- | --- | --- | --- | --- | --- |
| R1 | Hosting stops at the free plan's CPU cap again, or Vercel enforces Hobby's non-commercial terms once customers pay | High | High | Fewer duplicate scheduled-job calls (#3691), CPU alerts at 2 hours (#2899), a plan decided before customers pay (D12) | DevOps; CEO for the plan | #3687, #2884 |
| R2 | Meta App Review is refused or stays pending, so outside businesses can't connect their ad accounts | High | High for lines A and B, low for C and D | Owner ask 5 reads the real status; the Tester route per pilot; lines C and D don't need it | Dev 2; owner | #156, #3571 |
| R3 | Meta restricts an ad account or the app over ad content, AI images or claims | Medium | High | The review preflight blocks risky claims; Special Ad Categories and Meta's AI label; every change validated before it goes live | CTO | [Legal](operations/legal-and-compliance.md#meta-platform) |
| R4 | Data is lost: the free database plan keeps no backups of its own, the only nightly copy is a GitHub backup kept 14 days, and the restore-drilled local export has not run since 16 December | Medium | High | Turn the supervisor's nightly export back on; a manual export before any migration; a paid database plan once a paying customer's data is stored | DevOps | #3683, [Costs](finance/costs.md) |
| R5 | Fixes can't reach production while the deploy train is stuck | High now | Medium | Land #3694; urgent fixes go straight to `main` | DevOps | #3690 |
| R6 | One person locks everyone out of sign-in: the mailer sends 2 emails an hour for the whole project | Medium | High once outside sign-ups start | Turnstile keys (owner ask 10) before outbound sends anyone to sign up | DevOps; owner | #1777 |
| R7 | Free AI limits slow or stop Create (a shared image queue, provider caps) | High | Medium | A free Pollinations key (owner ask 4); provider rotation; a capped paid budget | Dev 2 | #713, #449 |
| R8 | A Meta API version retires and Meta calls break | Low: on v27.0 since 4 December | High | The version watcher (it cannot read Meta's table today); upgrade 60 days before the published date | DevOps | #2915, #2922 |

## Business

| # | Risk | Likelihood | Impact | Mitigation | Owner | Link |
| --- | --- | --- | --- | --- | --- | --- |
| R9 | No paying, repeatable customers by the 2027-06-30 review | High | High | Choose a focus (D1); the weekly scorecard; the first 25 outbound emails; the Canadian pilot | CEO | [2027 plan](strategy/plan-2027.md) |
| R10 | The founder is the bottleneck: four lines, delivery and every owner gate run through one person, and 12 asks are waiting | High | High | Focus (D1); automate production (D9); keep owner asks in one batch | CEO | [Status](company/status.md#owner-asks) |
| R11 | The only revenue so far depends on one sales partner, without written terms | Medium | High | Written terms (D3); AdBrain's own outbound (line D) and pipeline (D13) | Owner | [Partner channel](sales/partner-channel.md) |
| R12 | All paid video and photo work depends on one freelance producer, with no written rights or confidentiality | Medium | Medium | A written licence and confidentiality terms, or in-house production (D9) | Owner | [Open decisions](decisions/open.md) |
| R13 | Leads and follow-ups are lost because there is no single pipeline | High | Medium | One private pipeline before the first outbound email (D13) | CEO | [Pipeline](sales/pipeline.md) |
| R14 | India stays stalled: the pilot gate shut, payments off and Meta access blocked | High | Medium | Continue, pause or hand off India (D10); collection and access (D6) | CEO | #679 |

## Legal and money

| # | Risk | Likelihood | Impact | Mitigation | Owner | Link |
| --- | --- | --- | --- | --- | --- | --- |
| R15 | The first North American client arrives before there is a company, a lawyer or an accountant, so invoices, tax and terms are improvised | High | High | D7 and D11; the pre-customer checklist (#3572) | Owner | [Legal](operations/legal-and-compliance.md#before-the-first-canadian-customer-3572) |
| R16 | Outbound email breaks Canada's anti-spam law or the US CAN-SPAM Act | Medium | High: fines up to CAD 10 million per violation | The compliance checklist before the first send (D8) | Owner | [Creative outbound](sales/creative-outbound.md#compliance-checklist-decision-d8) |
| R17 | North American self-serve can't take money without a merchant of record | High | High for line B | Owner ask 9: Dodo first, FastSpring as backup, a US company as plan B | Owner | #3568 |
| R18 | Public claims don't match delivery (TikTok is listed but not built) and erode trust | High: live now | Medium | Claim only what ships (D5) | CEO | [Marketing](sales/marketing.md#site-and-reality-gaps) |
| R19 | Prices are inconsistent across the site, the plan and quotes | Medium | Medium | One price ladder (D4) | CEO | [Offers](sales/offers-and-pricing.md#gaps-to-close-decision-d4) |
| R20 | Currency moves change rupee income from USD and CAD sales, or the cost of USD tools | Medium | Low | Price in the buyer's currency; review prices quarterly | CEO | [Unit economics](finance/unit-economics.md) |

## Operations

| # | Risk | Likelihood | Impact | Mitigation | Owner | Link |
| --- | --- | --- | --- | --- | --- | --- |
| R21 | Customer or partner data leaks into this public repository | Medium | High | Private data only in `vbrain-private`, opaque keys in issues, a secrets scan in CI, a privacy read of every docs PR | CTO | #1605 |
| R22 | The AI team stalls when chats end or the Mac sleeps (7 of 7 roles idle on 25 December) | High | Medium | The daily refresh, a stocked ready pool, the product freeze | CTO | #364, [Team](company/team.md) |
| R23 | The web address breaks: adbrain.ca must meet CIRA's Canadian presence rule, and site buttons still point at the old address | Medium | High | Confirm how adbrain.ca qualifies (D11); point the buttons at adbrain.ca and keep the old address renewed | Owner for the domain; CTO assigns the button fix | [Marketing](sales/marketing.md#site-and-reality-gaps) |
| R24 | Decisions are made on stale pages (the roadmap dates from October) | High | Medium | "As of" dates, the weekly status read, the 30-day rule; a new roadmap (D2) | CEO | [Keeping it current](README.md#keeping-it-current) |

## Closed or accepted

| Risk | Why it is off the list |
| --- | --- |
| Lemon Squeezy stops taking payments on 2027-03-31 | AdBrain doesn't use it and won't (#3568) |
| A money-transmitter licence for holding ad spend | Customers pay Meta directly; AdBrain never holds ad money (#718) |
