# Unit economics

Part of [Finance](README.md). **As of:** 2026-12-25 · **Owner:** CEO.

What one customer, pack or retainer costs and earns, written as formulas. Public
unit costs are below. What AdBrain actually pays the producer, the partner's share
and the resulting margins stay private (`vbrain-private: projects/adbrain-unit-economics.md`).
How many customers each line needs for the target is in the
[2027 plan](../strategy/plan-2027.md#the-arithmetic).

## Public unit costs

| Item | Cost | Source |
| --- | --- | --- |
| Text for one Create (Claude Haiku through OpenRouter) | About $0.006 | [AI routing](../../architecture/ai-pipeline-routing.md) |
| Reading one owner photo | About $0.001 | [AI routing](../../architecture/ai-pipeline-routing.md) |
| One paid image (OpenRouter) | About $0.017 | #1419, #2905 |
| Pictures for one Create of 3 ads, on paid images | About $0.10–0.30 | #1722 |
| Images from Cloudflare's free tier | $0, up to about 57 a day | #2413 |
| Meta's own image animation | ₹0 | #694 |
| One AI video ad from outside tools | ₹35–400 in Indian research; the North American plan assumes about $35 | #694, [NA plan](../../plans/north-america-go-to-market.md#price-hypothesis) |
| Merchant-of-record fee per payment | Dodo 4% + 40¢, Creem 3.9% + 40¢, Paddle 5% + 50¢ | #3568 |
| Meta's GST on Indian ad spend | 18%, charged by Meta to the customer, not by AdBrain | [pricing-words.ts](../../../src/lib/pricing-words.ts) |

**Video is the expensive part.** Text and images cost cents; a video costs dollars.
That is why the Q2 goal is to move video and photo production into AdBrain's own
pipeline, and why the North American plan calls for caps on included generations or
a separate price for video.

## Formulas by line

**A and B, product plans** (India ₹999 a month; North American test prices):

```text
contribution per customer-month =
    price
  - tax inside the price (if registered for GST)
  - payment or merchant-of-record fee
  - AI cost   (Creates × cost per Create, plus any video)
  - support   (founder minutes × value of a founder hour)
```

- AI cost per customer is small while ads are text and images: 20 Creates a month on
  paid images is about $2–6. A $3 a month cap per business was proposed and never set
  (#1722); North America proposes an alert when AI cost passes 15–30% of revenue
  (#3573).
- Hosting is free today, so the first paid tiers arrive as step costs, not per-customer
  costs ([Costs](costs.md)).
- At ₹999, founder support time is the real cost: an in-person setup of about 20
  minutes plus Day 7 follow-up already costs more than the AI does.

**C, partner services** (values private):

```text
AdBrain's share per deal =
    deal price
  - producer and AI tool costs
  - payment, currency and transfer fees
  - the partner's share (decision D3)
```

**D, creative outbound:**

```text
per demo pack  = $150 (₹13,932 at ₹92.88 per USD) - 3 videos - 15 photos - fees - revision time
per retainer   = monthly price - deliverables × unit cost - revisions - account time
to win a client = emails sent × minutes per email (research, brief, approval) + demo packs given
```

The plan's assumed rates give about 450 emails per retainer
([2027 plan](../strategy/plan-2027.md#the-arithmetic)); the founder's hours are the
main acquisition cost because no paid tools are assumed.

## Start tracking in Q1

These numbers do not exist yet. Each needs a weekly read (values in the private note):

1. Founder hours per deliverable, per client and per prospect.
2. Producer and AI cost per deliverable, and revisions per deliverable.
3. AI cost per business per month (the `llm_usage_events` ledger already records an
   estimated cost per call).
4. Cash invoiced, cash received, days to get paid, and currency and transfer fees.
5. Cost to win a client in each line: hours, packs given and any tools.

## Open questions

- Does ₹999 a month cover founder support time? ([Offers, gap 7](../sales/offers-and-pricing.md#gaps-to-close-decision-d4))
- What does a video cost once AdBrain makes it itself? This sets retainer margins.
- What share does the partner get for each type of deal? (D3)
- What counts as net profit for the target? (D1)
