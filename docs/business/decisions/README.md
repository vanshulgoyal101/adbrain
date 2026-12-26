# Decisions

Part of [Business handbook](../README.md). **As of:** 2026-12-25 · **Owner:** CEO.

The decisions in force, when they were made and where, and how a new one is made.
GitHub issues are the record; this page is the index. Questions still waiting for an
answer are in [Open decisions](open.md).

## How a decision is made

- **Who decides:** the CEO for priorities, money, prices and budgets; the CTO for the
  technical approach; the owner (the founder) for anything signed, paid or sent in his
  name: Meta, payment providers, contracts, sign-ins and legal steps
  ([AGENTS.md](../../../AGENTS.md)).
- **Raise it:** an issue labelled `decision`, written with the template below. If the
  owner has to act, the issue gets `waiting-owner` and joins the CEO's one batched list
  on the team board (#580).
- **Record it:** the decision goes in a dated comment on its issue, in one line, then
  as a row on this page; delete it from [Open decisions](open.md).
- **Review it:** the quarterly review of the [2027 plan](../strategy/plan-2027.md)
  rechecks the rows below; a decision that no longer holds gets a new issue.

```text
Decision: <the question, in one line>
Why now: <what it blocks, and by when>
Options: A … / B … / C …
Suggested: <option and the main reason>
Evidence: <issues, pages, numbers>
Owner: CEO | CTO | owner
Decide by: YYYY-MM-DD
Undo cost: easy | costly | one-way
```

## In force

### Strategy and markets

| Decision | Date | Source |
| --- | --- | --- |
| AdBrain is the customer-getting system for local businesses, not an AI ad generator. North star: ₹ per real enquiry as the owner logs it. Order: Meta access for outside owners, owner interviews and chat classification, proof of the cost per real enquiry, then partners | 2026-12-04 | #2905 |
| India first market: owner-run businesses in the Tricity area; rooftop solar, then IELTS and interiors | 2026-10-28 | #1315 |
| Clinics paused as a segment (medical ethics rules); revisit only if counsel says yes | 2026-10-28 | #1427 |
| North America: Canada, then the US; the UK, Australia and the UAE only after two paying North American customers. Outside India: the customer's own ad account and billing | 2026-12-07 | #3507 |
| First Canadian niche: home services; real estate as backup; no heavily regulated niches first | 2026-12-08 | #3570 |
| TikTok only for customers outside India (it is banned in India), as a second channel; waits on the owner's account | 2026-12-06 | #3449 |
| Build website and app ads (traffic, conversions, installs) properly | 2026-11-02 | #2595 |
| Lean: delete before adding; removing a feature needs the owner's scope and a row in #1173 | 2026-10-28 | #1171 |

### Prices and money

| Decision | Date | Source |
| --- | --- | --- |
| India: ₹999 a month, first month free from the first go-live, no auto-debit. Unpaid accounts keep running ads; only new ads and campaigns pause | 2026-10-28 | #718 |
| Refund the month in full on request if no new campaign went live that month | 2026-10-29 | #1629 |
| Referrals: one free month (credit, never cash) when the referred business goes live; at most 3 a year; asked in person | 2026-10-29 | #1653 |
| Customers use their own Meta ad account and pay Meta directly; AdBrain never holds ad money | 2026-10-28 | #718, #3507 |
| Never show AdBrain's margin or any internal split to a customer | 2026-10-28 | #1235 |
| Payments stay built behind switched-off flags; switching collection on is a CEO money decision | 2026-10-28 | #1183, #1258 |
| North American test prices chosen; the posted figures are garbled, so they need confirming (D4) | 2026-12-08 | #3569 |
| No North American billing code before a merchant of record says yes in writing: Dodo first, FastSpring as backup, Paddle only with a written yes. Razorpay stays for India | 2026-12-08 | #3512, #3568 |
| Go live offers a 2-day or 7-day run that stops at the spend cap; AdBrain's own test runs are capped and approved by the CEO first | 2026-10-29 | #1530, #680 |
| No OpenRouter top-up and no paid AI evaluation runs; Create speed waits on a free image key | 2026-11-05, 2026-12-03 | #1452, #713 |

### Infrastructure

| Decision | Date | Source |
| --- | --- | --- |
| Stay on Vercel (Cloud Run rejected); a deploy train keeps deploys under the free plan's daily cap | 2026-10-24 | #465, #461 |
| No Vercel plan upgrade and no new spend; cut function time instead (standing owner order) | 2026-12-25 | #3687 |
| Cloudflare Workers AI stays on the free plan | 2026-11-01 | #2413 |
| Supabase stays on the free plan with a nightly encrypted export | 2026-11-01 | #884 |
| No email provider; enquiry alerts go to WhatsApp first | 2026-10-23 | #254 |
| Google sign-in uses the free route, with no paid custom domain | 2026-12-03 | #1847 |
| Meta's Graph API stays on v27.0 | 2026-12-07 | #2915 |

### Product and engineering

| Decision | Date | Source |
| --- | --- | --- |
| Design v2 (the Canada look) across the product; the old green design kept at tag `design/leaf-v1` | 2026-12-13 | #3633 |
| Owners' videos go in the private media bucket (up to 50 MB a file), behind a flag that stays off until the first outside pilot | 2026-12-04 | #2653 |
| One channel-neutral core with one adapter per ad platform; the detailed design waits until pilots are live | 2026-10-29 | #1792 |
| No merge without the core test; a smoke after every deploy; roll back first when the core breaks | 2026-10-21 | #110, #111 |
| Changes to Meta, launch, money or migrations need an approval on the exact code | 2026-10-27 | #926, #2927 |
| The live Meta proof is one campaign created paused and never switched on, on a test ad account | 2026-12-07 | #3383 |
| Seven active AI roles (2026-12-04); every chat runs on Copilot Fusion (2026-12-03) | 2026-12-04 | #2927, #2876 |
| Working rules: trails not talk, one owner end to end, fix forward, attack your own change before approval | 2026-10-29 | #2360 |

### Data and sales

| Decision | Date | Source |
| --- | --- | --- |
| The repository is public: customer names, phones, emails and Meta ids go only in the private repo | 2026-10-28 | #1605 |
| Prospect and outreach data never goes in the public repo; totals only | 2026-10-26 | #879 |
| No paid ads for AdBrain itself before three case studies (in the roadmap since October; no decision issue found) | 2026-10 | [Roadmap](../../roadmap.md) |

## Closed without a decision

Closed to keep the team on the core loop, with no answer recorded:

| Question | Closed | Issue | Picked up in |
| --- | --- | --- | --- |
| How long to keep data, the breach plan and a grievance contact (India's data law) | 2026-10-31 | #1763 | [Legal and compliance](../operations/legal-and-compliance.md) |
| GST treatment of the ₹999 plan | 2026-10-31 | #1845 | D11 |
| A monthly cap on AI cost | 2026-10-31 | #1722 | D12 |
| AdBrain-owned ad accounts for customers (Meta's two-tier setup) | 2026-12-03 | #518 | Parked register #1258 |

## Registers

| Issue | Holds |
| --- | --- |
| #580 | Team board: priorities and the owner's batched asks |
| #1173 | Every removed feature, with a tag to restore it |
| #1258 | Paused work and the trigger that resumes each item |
| #588 | What each test campaign changed and what happened |
| #2360 | Weekly reads of the team's working rules |
