# North America

Part of [Sales](README.md). **As of:** 2026-12-25 · **Owner:** CEO.

Line B: Canadian, then US, small businesses using the app on their own ad account,
opened by a free done-with-you trial. Research, sources and confidence levels live
in the [North America go-to-market plan](../../plans/north-america-go-to-market.md)
(epic #3507, research log #3574); this page is the sales view of it.

## Decisions in force

| Decision | Date | Source |
| --- | --- | --- |
| Markets in order: Canada, then the US, then the UK, Australia and the UAE once 2 North American customers pay | 2026-12-07 | #3507 |
| A market is data in the product, not a separate code branch; ad money follows the ad account's currency | 2026-12-07 | #3507 |
| Outside India, customers use their own ad account and own billing; AdBrain holds no money for them | 2026-12-07 | #3507 |
| North American leads come through a Meta Instant Form with an unticked consent box | 2026-12-07 | #3507, #3511 |
| First niche: home services (roofing, HVAC, cleaning, landscaping) run by South Asian owners in the GTA, Surrey and Calgary; real estate as backup; no compliance-heavy niches at first | 2026-12-08 | #3570 |
| Merchant of record: Dodo first, FastSpring as backup, Paddle only with a written product-specific yes; no billing code before a written answer | 2026-12-08 | #3568 |
| Three test prices (figures garbled in the record; see [Offers](offers-and-pricing.md#north-american-test-prices-3569)) | 2026-12-08 | #3569 |

## Milestones

| Milestone | Means | State |
| --- | --- | --- |
| M1. Canadian trial | One Canadian business runs the free trial end to end on its own CAD ad account (#3514) | Blocked; the Dec 21 target was missed |
| M2. Self-serve North America | Strangers sign up, connect and pay without help | Waits on App Review access (#3571), billing (#3512) and legal review (#3572) |
| M3. Next markets | UK, Australia, UAE | After 2 paying North American customers |

## The front door

- **adbrain.ca** is the production home since 2026-12-14 and shows the Canada landing
  page: "Free trial worth CA$500", "You pay $0", example ads and an FAQ (#3605, #3658).
  The owner chose its wording on 2026-12-12.
- **Country at sign-up and CAD prices** are not live; they wait on billing (#3513).
- **Terms and privacy** were updated on 2026-12-07 for Canadian privacy law (PIPEDA)
  and consent rules (CASL in Canada, TCPA in the US) (#3559).
- Mismatches between the site and what is built are listed in
  [Marketing](marketing.md#site-and-reality-gaps).

## The first Canadian pilot (#3514)

| | |
| --- | --- |
| Who | A home-services business in the chosen niche (#3570) |
| What | The free trial: we make the ads and run the first campaigns on the customer's own CAD ad account; the customer pays Meta |
| Expected | 8–15 leads at about CA$30–60 each (estimate, #3514); never promised to the customer |
| Then | One US pilot, then self-serve |
| Blocked on | CAD and USD test ad accounts (owner ask 1; #3509, #3448); internal Canadian and US test logins for the first-timer walks (ask 12; #3567, #3599); a check of the lead form with a Canadian Page token (#3511) |

## What must be true before charging

1. A merchant of record says yes in writing (#3568, owner ask 9).
2. Billing is built on it (#3512) and prices show on the site (#3513).
3. A Canadian privacy and anti-spam lawyer has reviewed the privacy policy, a
   customer data agreement, consent wording and the breach plan (#3572). The CTO's
   note: "the launch gate is legal review, not an engineering checkbox".
4. Meta access: Business Verification and Advanced Access through App Review; Full
   Access needs 500+ Marketing API calls in 15 days with under 15% errors. The app has
   0 testers, and its Dashboard privacy and terms links point at the old host (#3571).
5. Trial guardrails: one trial per business, phone and payment method, and a cap on
   free generations (#3573).

## How it is measured

The North American scoreboard (#3573), by market, excluding test accounts: weekly
active campaigns with at least one real lead, time to first lead, trial to paid,
churn, cost to acquire a customer and payback, gross margin after AI cost, and Meta
learning progress. Benchmarks to compare against: trial to paid 4–15% without a card;
Meta's learning phase ends at about 50 results in 7 days. See [Metrics](../metrics/README.md).

Open: test prices and the trial's terms (D4), merchant of record and lawyer (D7),
entity, invoicing and tax (D11), in [Open decisions](../decisions/open.md).
