# Strategy

Part of the [Business handbook](../README.md). **As of:** 2026-12-25 · **Owner:** CEO.

## What AdBrain is for

AdBrain helps a small business get customers from ads without hiring an agency. The
product makes the ads, runs them on the business's own ad account and brings the
enquiries back ([How AdBrain works](../../product/how-adbrain-works.md)).

The strategy adopted on 2026-12-04 (#2905) says it plainly: **AdBrain is the
customer-getting system for local businesses, not an AI ad generator.** Its north
star is the rupee cost of a real enquiry, as logged by the business owner. It leans
on what Meta already does well (Advantage+, image animation) and builds where Meta
cannot see: what happens after the tap and offline. "Not now" in #2905: our own
targeting, more channels before Meta works, video or image quality for its own sake,
and outcome-based pricing. Its order after the outage: Meta access for outside
owners, owner interviews and chat classification, proof of the cost per real
enquiry, then partners.

Since December 2026 the same engine also powers done-for-you work: ad creative and
campaigns made by us for a client. The creative outbound line sells AI video and
photo packs to brands, which is close to the "AI ad generator" that #2905 rules out.
That conflict is part of D1.

## Where the strategy stands

AdBrain is trying four business lines at once
([Business lines](business-lines.md)): India self-serve, North America self-serve,
a partner-led service in Canada and founder-led creative outbound to US and Canadian
brands and agencies. None has recurring revenue yet. The first sale is one $150 demo
pack, sold through the Canada sales partner and in delivery on 2026-12-25.
The 2027 dates are fixed: product freeze on 2027-01-04, full-time Canada outreach from
2027-01-05 and a scale-or-stop review on 2027-06-30 ([2027 plan](plan-2027.md)).

The biggest open question is focus. The team's work filter and the roadmap were
written in October for India self-serve, and the business has since moved toward
Canada and done-for-you work. See [Open decisions](../decisions/open.md), D1 and D2.

## Principles in force

| # | Principle | Source |
| --- | --- | --- |
| 1 | The core loop (Brand, Create, Review, Launch, Manage) works in production before anything else, and no change may break it | [AGENTS.md](../../../AGENTS.md#engineering) |
| 2 | Work must pass the outcome filter: the core loop works in production, an outside pilot goes live, or cost per enquiry drops | Team board #580 (owner, Oct 30) |
| 3 | Customers pay the ad platform directly. AdBrain never holds ad spend, so it needs no money-transmitter licence | #718, [NA plan](../../plans/north-america-go-to-market.md#taking-money-from-outside-india) |
| 4 | Never show AdBrain's margin or a service-fee split to a customer | #1235 |
| 5 | Never promise results: sell a trial and let the results speak | adbrain.ca FAQ, [NA plan](../../plans/north-america-go-to-market.md#retention-and-economics) |
| 6 | No paid ads for AdBrain itself before three case studies | [Roadmap](../../roadmap.md) |
| 7 | Lean: build only what a customer or the founder needs now, and delete before you add | #1171, [AGENTS.md](../../../AGENTS.md#engineering) |
| 8 | A person approves every outbound message: no bulk WhatsApp, no cold-call lists, no auto-sent email | India playbook, [Creative outbound](../sales/creative-outbound.md) |
| 9 | Follow platform rules and local law: no TikTok workaround for Indian businesses (#1241), no clinic pilots in India (#1427), Special Ad Categories and Meta's AI label | Linked issues |
| 10 | Customer and partner data stays private; the repository is public | #1605 |
| 11 | Spend only inside approved caps: paid AI capped (#449), Meta spend only on CEO-approved capped runs, no Vercel upgrade | [Orchestration](../../team/orchestration.md), #580 |
| 12 | Proposed, not yet adopted: public pages claim only what is shipped (adbrain.ca lists TikTok, which is not built, #3449) | [Open decisions](../decisions/open.md) D5 |

## Current focus (2026-12-25)

- **Product:** finish what the Canada push needs before the 2027-01-04 freeze:
  hosting, billing and invoicing, a demo and onboarding. The Canadian pilot (#3514)
  missed its Dec 21 target and waits on test accounts in the owner batch on #580.
- **Sales:** the partner sells in Canada; the founder starts creative outbound with
  25 hand-picked US and Canadian prospects ([Sales](../sales/README.md)).
- **India:** the pilot gate (#679) stays closed until the founder does two owner-batch
  steps: a Meta dashboard read (#156, #3571) and a reply on #1481. Outside users can
  make ads but stop at Meta connect until App Review clears or they are added as
  Testers. No new India sales push is planned.
- **Engineering:** the team board (#580, CEO Dec 15) puts production signals and a QA
  walk of adbrain.ca first; Vercel CPU (#3687) and the stuck deploy train (#3690)
  are open on 2026-12-25.

## Pages

| Page | Answers |
| --- | --- |
| [Business lines](business-lines.md) | The four ways AdBrain is trying to make money, side by side, with shared assets and conflicts |
| [Customers](customers.md) | Who buys in each line, how to recognise them and who to avoid |
| [Competition](competition.md) | What customers use instead, prices, and AdBrain's edge in each line |
| [2027 plan](plan-2027.md) | The 2027 target, quarters, gates, the arithmetic and the assumptions behind it |
