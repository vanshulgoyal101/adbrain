# Payments and tax

Part of [Finance](README.md). **As of:** 2026-12-25 · **Owner:** CEO.

How AdBrain could take money, what stops it today, and the tax and company questions
that come with it. Not tax or legal advice: every tax line here is research waiting
for an accountant (CA).

## How money moves today

| Flow | State |
| --- | --- |
| Customers' ad money | Paid by the customer straight to Meta from their own ad account. AdBrain never holds it and takes no cut |
| AdBrain's monthly fee (India) | Never charged. Checkout, payment links and refunds are built behind six `PAYMENTS_*` flags, off since 2026-09-27 ([payments API](../../api/payments.md), [settings](../../operations/configuration-payments.md)) |
| AdBrain's fee (North America) | No way to pay: no merchant of record yet and no billing code (#3512, #3568) |
| Partner deals and demo packs | Invoiced and paid outside the product. How the first demo pack is invoiced and received is not written down (decision D11) |

## India: Razorpay

- **Built and proven, then parked.** The Razorpay account is live with settlements
  active; a live verification payment was captured and settled (#48), and a signed
  replay proved the webhook path (#178, #190). The owner kept the flags and #1183
  withdrew the November 11 go-live date. Plan billing (a payment link 7 days before
  each due date, no auto-debit) waits in draft PRs #1433 and #1442, closed on
  2026-12-03 with their branches kept (#1258). History and decisions: [Payments plan](../../plans/payments.md).
- **Agreed rules** (#718, #1629): ₹999 a month, first month free from the first
  go-live, no auto-debit. If unpaid, running ads keep running and only new ads and
  campaigns pause; nothing is deleted. Refund in full on request if no new campaign
  went live that month.
- **Before switching on** (decision D6):
  1. Razorpay's approved website is still adbrain.vanshul.com; add adbrain.ca.
  2. The payment-operator grant for refunds and reconciliation expired on 24 October
     (#1312).
  3. GST position: show "₹999" only while unregistered (#718, #1845).
  4. Vercel Hobby's non-commercial terms (decision D12).

## North America: merchant of record

A merchant of record (MoR) sells on AdBrain's behalf, collects sales tax and pays out.
Checked on 2026-12-08 (#3568):

| Option | Fee | Fit |
| --- | --- | --- |
| Dodo Payments | 4% + 40¢ | Accepts Indian sellers; the items read (1–23 of its list) don't name advertising as barred, and written confirmation is still needed. **First choice** |
| FastSpring | Not recorded | **Backup** |
| Creem | 3.9% + 40¢ | Possible |
| Paddle | 5% + 50¢ | Its terms bar advertising services, automated marketing and AI human-like faces. Only with a written yes for this product |
| Polar | — | Bars advertising and lead generation |
| Lemon Squeezy | — | No new sign-ups; stops payments on 2027-03-31 |
| Stripe Managed Payments | — | Not for Indian businesses (would need a US company through Stripe Atlas) |
| Razorpay International | — | Not a merchant of record |

**CEO order:** no billing code until the owner records a written answer from the
chosen MoR (owner ask 9). Retainers and demo packs may not fit an MoR built for
software; ask Dodo about services too, or invoice them directly (D7).

## Tax questions for a CA

1. **GST registration** (#1845, research unconfirmed): 18% GST on software and
   advertising services; registration required above ₹20 lakh of service turnover.
   "₹999 + GST" is ₹1,178.82; "₹999 including GST" leaves ₹846.61. Which code, and
   inclusive or extra?
2. **Exports** (North America and the partner's clients): export of services can be
   zero-rated under a Letter of Undertaking (LUT), which needs GST registration first.
   Also the bank's proof of foreign income (e-FIRA and purpose code) and the US tax
   form (W-8BEN or W-8BEN-E, depending on the entity) (#3568).
3. **Canadian GST/HST** on services sold to Canadian clients, directly or through the
   partner; a merchant of record collects it for its sales.
4. **Do MoR payouts count as export of services**, and how are they invoiced?
5. **Which entity, and when** (below).

## Company and invoicing

- **Today:** no incorporated company, GST registration (GSTIN) or trademark. The Terms
  name "AdBrain and its operator".
- **Options to compare** (decision D11): stay a sole proprietor and register for GST;
  an Indian private limited company; a US company through Stripe Atlas (MoR plan B in
  #3568). The partner's role and the client-facing contract affect which fits (D3).
- **Invoices:** none issued through the product. A demo pack or retainer invoice
  needs the seller's legal name and address, the client, the currency, tax lines and,
  for exports, the LUT reference.
- **Domain rule:** a .ca domain needs a Canadian presence under CIRA's rules (#3602);
  check how adbrain.ca qualifies (decision D11).
