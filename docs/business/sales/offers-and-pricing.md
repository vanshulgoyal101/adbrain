# Offers and pricing

Part of [Sales](README.md). **As of:** 2026-12-30 · **Owner:** CEO.

Every offer AdBrain makes or plans to make, what it costs the buyer and whether it
can be bought today. Today nothing can be paid for inside the product: India
payments are built but switched off, and North American billing waits for a merchant
of record ([Payments and tax](../finance/payments-and-tax.md)).

## Offer ladder

| Offer | Market | What the buyer gets | Price | Status | Source |
| --- | --- | --- | --- | --- | --- |
| First campaign setup | India | Three ads made and a first campaign launched together, in about 20 minutes | Free | Offered; no outside pilot live yet | #1315, `src/lib/pricing-words.ts` |
| AdBrain plan | India | The app: new ads, campaigns, results and enquiries on WhatsApp | ₹999 a month, first month free from the first Go live, no auto-debit | Decided (#718), **not collecting**: payments are parked (#1258) | #718 |
| Free trial | Canada | "We make your ads and run your first campaigns"; site says "worth CA$500" and "you pay $0" | Free | **On the site**; the trial itself has no written terms | #3605, #3514 |
| Monthly plan | US, Canada | The app, self-serve | Test prices chosen 2026-12-08, but the recorded figures are garbled (below) | **Not on sale**: no merchant of record, no billing code (#3568, #3512) | #3569 |
| Demo pack | US, Canada | 3 AI videos and 15 AI photos | $150 | **Sold once** through the sales partner; in delivery | [Partner channel](partner-channel.md) |
| Creative retainer | US, Canada brands | A monthly flow of fresh AI video and photo ad variations | $1,000–1,500 a month (proposal) | Proposed; contents not defined; none sold | 2027 plan |
| Agency white-label | US, Canada agencies | The same, unbranded, for an agency's clients | $600–800 a month per client (proposal) | Proposed; none sold | 2027 plan |
| Partner service | Canada | "Full digital marketing": ads through AdBrain, social media and more | Per client, in CAD; not set | Scope and price open | [Partner channel](partner-channel.md) |

Ad money is never part of an AdBrain price. Customers pay Meta from their own ad
account: in India Meta adds 18% GST to ad spend, and the suggested start is ₹300 a
day. A self-serve first run defaults to 2 days (₹708 at most, including Meta's GST);
pilots run 7 days (₹2,478 at most). Both are paid to Meta, not to AdBrain (#1530).

## Rules in force

| Rule | Source |
| --- | --- |
| Show "₹999 a month"; make no GST claim on the plan until the GST question is answered | #718, #1845 |
| No auto-debit: a payment link each month; unpaid means running ads keep running and only new ads and campaigns pause; nothing is deleted | #718 |
| Refund: paid but no new campaign live that month → full refund on request; once a new campaign goes live that month, no refund | #1629 |
| Referral: the referrer gets one free month as credit (never cash) once the referred business goes live; at most 3 earned months per referrer in 12 months; asked in person after a good Day 7 | #1653 |
| Never show a margin, split or "service fee" next to ad spend | #1235, #1536 |
| AdBrain takes no cut of ad money ("Your ad money goes from your account straight to Meta") | `src/lib/pricing-words.ts` |
| No billing code for North America until a merchant of record says yes in writing | #3568 |
| North American prices are a hypothesis to test, not a launch promise | #3569 |

## North American test prices (#3569)

The CEO picked three test prices on 2026-12-08, but the decision text was mangled
by the shell when it was posted ("USD 9/9/9 and CAD C5/C0/C10"). It fits US $39 /
$59 / $79 and C$55 / C$80 / C$110, but that is a reading, not a record. Confirm it
(decision D4). The research behind it:

| Market | Research range | Comparison |
| --- | --- | --- |
| US | $39–59 a month, optional $79–99 Pro | Creative tools $19–79; ad optimisers $38–280; agencies $500–1,500 a month plus a minimum spend |
| Canada | C$55–80 a month | US range with a small CAD premium |
| India | ₹999 | Unchanged |

An AI video ad costs about $35 to make at today's prices, so any plan that includes
video needs a generation cap or a paid video add-on to keep its margin.

## Gaps to close (decision D4)

1. **The trial leads nowhere yet.** The Canadian trial ends with "pick a plan", but
   no plan price is shown and there is no way to pay (#3513 waits on #3512 and #3568).
   Decide what a trial customer is offered on its last day.
2. **"Worth CA$500" is only half defined.** The site says CA$500 is the value of the
   work AdBrain does in the trial and the customer pays $0; #3514 describes a
   CA$500 trial on the customer's own CAD ad account, with 8–15 leads at CA$30–60
   each. Write down what that work includes, who pays the ad money during the trial
   and how much, and the trial's length (the NA plan assumes 2–4 weeks).
3. **No trial guardrails are in place**: one trial per business, phone and payment
   method, and a cap on free generations (#3573).
4. **Four price stories for one North American buyer:** a free trial, a monthly plan,
   a $150 pack and $600–1,500 retainers. Decide which one each channel leads with,
   and show one ladder on the site. The 2026-12-25 service plan and the unpublished
   line D site draft lead brands and agencies with the paid demo and drop the free
   trial for them, because a free trial undercuts a $150 paid demo.
5. **Retainer contents** (videos and photos a month, revisions, turnaround, who runs
   the ads) are not written, so they cannot be quoted or costed. The 2026-12-25 plan
   suggests, as a starting point only: brands 12 videos, 30 photos and a monthly
   review call; agencies 8 videos and 20 photos under their own name; campaign
   management priced as an extra, since these clients often have an agency running
   their ads; and the $150 credited against the first month if a demo client starts
   within 7 days.
6. **Currency and tax for services.** The demo pack is priced in USD; Canadian
   clients may expect CAD and sales tax treatment is open (decision D11).
7. **Is ₹999 still right for India?** Indian marketing tools cost ₹1,350–3,000 a
   month and Indian agency entry tiers about ₹15,000 ([Competition](../strategy/competition.md)).
   ₹999 has never been charged, so it is untested, not proven too low.

## What a full ladder could look like

For the D4 discussion only:

| Step | India | North America self-serve | North American brands and agencies |
| --- | --- | --- | --- |
| Free | First campaign setup | Trial with written terms and caps | A mockup made for their own product |
| Paid entry | ₹999 a month | Monthly plan at the confirmed test price | $150 demo pack |
| Main | Same | Plan with a video add-on | Retainer, or per-client wholesale for agencies |
