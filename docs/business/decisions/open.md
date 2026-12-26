# Open decisions

Part of [Decisions](README.md). **As of:** 2026-12-25 · **Owner:** CEO.

The questions that need an answer, roughly in the order they block the
[2027 plan](../strategy/plan-2027.md). Each has the question, why it matters now, the
options, the evidence and a starting point for the discussion. **None of the starting
points is decided.** When one is decided, record it on its issue, add it to
[Decisions in force](README.md#in-force) and delete it here.

## Summary

| # | Question | Blocks | Owner | Suggested by |
| --- | --- | --- | --- | --- |
| D1 | Which lines get the founder's time in 2027, and what counts as net profit | Every other decision; the team's work filter | CEO with the owner | 2027-01-04 |
| D2 | Roadmap and work filter for 2027 | What the AI team builds after the freeze | CTO drafts, CEO approves | 2027-01-04 |
| D3 | Written terms with the Canada sales partner | The first monthly client | Owner | Before the first monthly client |
| D4 | North American prices, trial terms and one price ladder | The Canadian pilot; "pick a plan" on adbrain.ca | CEO | Before the Canadian pilot (#3514) |
| D5 | Public claims that match what is delivered | Trust in the site and in outbound | CEO | 2027-01-04 |
| D6 | When to collect money in India, and how outside users get Meta access | Revenue from line A | CEO; the owner reads Meta | With D10 |
| D7 | A merchant of record in writing, plus a lawyer and an accountant | North American billing; the legal gate (#3572) | Owner | January 2027 |
| D8 | Outbound email compliance | The first outbound email | Owner | Before the first send |
| D9 | Freelance producer or in-house production, and who owns the work | Line D margin; licences to clients | CEO with the owner | Before the first retainer |
| D10 | Continue, pause or hand off India | Founder time from 2027-01-05 | CEO | 2027-01-04 |
| D11 | Company, invoicing, currency and tax | Invoices to North American clients | Owner with a CA | Before the first monthly invoice |
| D12 | Hosting plan and an AI cost cap, against the no-spend order | Production staying up; commercial use | CEO | Now |
| D13 | One private place for the sales pipeline | Follow-ups; the weekly scorecard | CEO | Before the first outbound email |

## D1. Focus across the four lines

- **Question:** how the founder's time and the AI team's work split across lines A–D
  in 2027 ([Business lines](../strategy/business-lines.md)), and what "net profit"
  means for the ₹5–10 lakh target ([working definition](../strategy/plan-2027.md)).
- **Why now:** full-time Canadian outreach starts on 2027-01-05. The adopted strategy
  (#2905) says "not an AI ad generator", while line D sells AI video and photo packs
  and line C bundles social media work.
- **Options:** (1) services first (C and D) for cash, with the product kept
  reliable but not extended; (2) product first (A and B), with services only as paid
  pilots that create proof; (3) one Canadian front door for B and C, with D as a
  founder side channel and A paused (D10).
- **Evidence:** C and D are closest to cash and do not wait on App Review; B sits behind
  three outside gates; A would need about 500 paying customers at ₹999 for the target
  ([first reading](../strategy/business-lines.md#comparing-them),
  [arithmetic](../strategy/plan-2027.md#the-arithmetic)). The only sale so far is one
  $150 demo pack.
- **Starting point:** score the lines with the seven criteria on
  [Business lines](../strategy/business-lines.md#comparing-them), then either amend
  #2905 so services are part of the strategy or label C and D as cash-flow experiments
  ending at the 2027-06-30 review.

## D2. Roadmap and work filter for 2027

- **Question:** what replaces the October roadmap and the team's work filter ("the
  core loop works in production, an outside pilot goes live, or cost per enquiry
  drops", #580).
- **Why now:** both were written for India self-serve. Invoicing, the line D demo
  and the freeze list ([Technology](../technology/README.md#freeze-on-2027-01-04))
  fail the filter as written, so the team either idles or works around it.
  [docs/roadmap.md](../../roadmap.md) is out of date.
- **Options:** (1) keep the filter and add "helps a paying customer in any line";
  (2) one filter per line; (3) each quarter's goal from the 2027 plan becomes the
  filter.
- **Starting point:** option 3 after D1, with the core-loop rule kept as a floor
  ([AGENTS.md](../../../AGENTS.md#engineering)).

## D3. Partner terms

- **Question:** roles, money, client ownership and exit with the Canada sales
  partner. Values stay private.
- **Why now:** there is a paying client and no written terms. The 2027 plan wants
  signed terms by the end of Q1.
- **Checklist:** eight items in [Partner channel](../sales/partner-channel.md#terms-to-write-down-decision-d3).
- **Starting point:** one short written agreement before the first monthly client,
  with separate rules for one-off deals, monthly clients and clients from AdBrain's own
  channels, and a review date of 2027-06-30.

## D4. North American prices and trial

- **Question:** confirm the test prices (#3569; the record is garbled), write the
  trial's terms and pick one price ladder.
- **Why now:** adbrain.ca offers a "CA$500" trial that ends in "pick a plan", with no
  plan shown and no way to pay.
- **Evidence:** [Offers and pricing](../sales/offers-and-pricing.md#gaps-to-close-decision-d4),
  [NA price research](../../plans/north-america-go-to-market.md#price-hypothesis).
- **Starting point:** confirm the figures in a fresh comment on #3569; write what
  the trial includes, its length (the NA plan assumes 2–4 weeks), the ad money the
  customer commits and the guardrails (#3573); decide what the trial customer is
  offered on its last day.

## D5. Public claims that match delivery

- **Question:** keep, reword or remove claims that are ahead of the product.
- **Claims:** TikTok on the adbrain.ca home page (not built, #3449); the studio credit
  on example ads (#3628); outbound copy that calls AdBrain a software pipeline for AI
  video ([Creative outbound](../sales/creative-outbound.md#compliance-checklist-decision-d8)).
- **Evidence:** [Site and reality gaps](../sales/marketing.md#site-and-reality-gaps).
- **Starting point:** adopt the proposed principle "public pages claim only what is
  shipped, or mark it 'coming'" ([Strategy](../strategy/README.md), principle 12), then
  apply it claim by claim. The studio credit also depends on D9.

## D6. Collecting money in India, and Meta access

- **Question:** when to switch on payments (built behind flags, off since
  2026-09-27), and how outside owners get past Meta's access gate.
- **Why now:** a pilot that ends its free month cannot pay. Every outside user who
  tried to connect Meta stopped at the permission screen (#2538, #2852).
- **Before collecting:** the four steps in
  [Payments and tax](../finance/payments-and-tax.md#india-razorpay).
- **Meta options:** wait on App Review (#156, in review since 2026-10-24); read the
  dashboard and resubmit if needed (owner ask 5); invite each pilot as a Tester
  ([Legal and compliance](../operations/legal-and-compliance.md#meta-platform)).
- **Starting point:** do the dashboard read now, since it costs minutes and unblocks
  the pilot gate (#679); switch collection on only when a pilot nears the end of its
  free month.

## D7. Merchant of record, lawyer and accountant

- **Question:** which merchant of record says yes in writing, and who are AdBrain's
  lawyer (Canada) and accountant (India).
- **Why now:** no North American billing code until a written yes (#3568); the
  Canadian pilot's gate is a legal review (#3572).
- **Evidence:** [Payments and tax](../finance/payments-and-tax.md#north-america-merchant-of-record);
  the counsel checklist in [Legal and compliance](../operations/legal-and-compliance.md#before-the-first-canadian-customer-3572).
- **Starting point:** the owner writes to Dodo and FastSpring describing the product
  and the services (demo packs, retainers); sets a budget for one Canadian lawyer
  review and one CA consultation.

## D8. Outbound email compliance

- **Question:** sender address, opt-out line and which addresses may be emailed.
- **Why now:** the first emails are planned for 2027-01-05, and the current sign-off
  fails both Canadian and US rules.
- **Gaps:** six, in
  [Creative outbound](../sales/creative-outbound.md#compliance-checklist-decision-d8).
- **Starting point:** a postal address (a virtual mailbox keeps a home address
  private), "Reply 'stop' and I won't write again", only self-published addresses for
  Canadian recipients, the consent basis recorded per contact (D13) and the lawyer's
  check (D7).

## D9. Production and ownership of creative work

- **Question:** keep a freelance producer, bring production in-house or automate it,
  and who owns what is made.
- **Why now:** clients need a licence to use the work, which AdBrain can grant only if
  it holds the rights. The Q2 margin goal depends on cheaper production.
- **Evidence:** [Delivery](../operations/delivery.md); [Unit economics](../finance/unit-economics.md).
- **Starting point:** a written producer agreement now (rights to AdBrain,
  confidentiality, turnaround, rate); client terms that license the work after
  payment; the in-house pipeline as the Q2 project.

## D10. India: continue, pause or hand off

- **Question:** what happens to line A while Canada takes the founder's time.
- **Evidence:** no outside pilot live (#679); ₹ per real enquiry not yet proven
  (#680); `/in` still invites sign-ups ([India pilots](../sales/india-pilots.md)).
- **Options:** (1) pause outreach but keep the product open and answer sign-ups;
  (2) run three pilots through the Tester route with little founder time; (3) hand
  India to a local partner (#2911, parked).
- **Starting point:** option 1, plus the two owner asks that open the pilot gate
  (5 and 7), because India holds most of the product evidence.

## D11. Company, invoicing, currency and tax

- **Question:** which legal form invoices clients, in which currency, and with what
  tax treatment; how adbrain.ca meets CIRA's Canadian presence rule.
- **Options and questions:** [Payments and tax](../finance/payments-and-tax.md#company-and-invoicing).
- **Starting point:** take the five questions to a CA before the first monthly
  invoice; settle the partner's invoicing in the same pass (D3).

## D12. Hosting plan and AI cost cap

- **Question:** stay on the free Vercel plan under the no-spend order (#3687), or
  upgrade when a trigger fires; and whether to set a monthly AI cost cap (#1722).
- **Why now:** going over the free plan's limits took production down from
  5 November to 6 December (#2884); December may reach about 6 of 4 CPU hours; the
  free plan's terms exclude commercial use.
- **Starting point:** keep cutting CPU, and adopt the upgrade triggers in
  [Costs](../finance/costs.md) so the switch happens before the first payment through
  the product.

## D13. One place for the sales pipeline

- **Question:** where every prospect, client and follow-up lives.
- **Options:** a private spreadsheet, a private GitHub project in `vbrain-private`, or
  a free CRM (a new place where contacts' personal data is stored).
- **Starting point:** a private sheet or GitHub project with the fields in
  [Pipeline](../sales/pipeline.md); revisit after 100 active rows.
