# North America go-to-market

Part of [Plans](README.md).

**Status:** active: epic [#3507](https://github.com/vanshulgoyal101/adbrain/issues/3507); research log [#3574](https://github.com/vanshulgoyal101/adbrain/issues/3574).

This page holds the current conclusions and what is still unverified before AdBrain
takes US and Canadian customers. Evidence and sources are in the linked issues;
when an open check is answered, change the line here and close the check.

Most numbers below come from secondary sources, and several primary sources were
unreachable when this was researched. Confidence is marked on each row. Nothing here
is legal or tax advice.

## Decisions waiting

Decided on 2026-12-08 and now in the [business decision register](../business/decisions/README.md#in-force):
the first niche is home services, with real estate as backup (#3570); test prices
were chosen, but the posted figures are garbled and need confirming
([open decision D4](../business/decisions/open.md#d4-north-american-prices-and-trial));
the merchant-of-record order is Dodo first, FastSpring as backup and Paddle only with
a written yes (#3568).

| Decision | Who | Issue |
| --- | --- | --- |
| Get Dodo Payments' written answer that an AI ad-creation and campaign tool is accepted (owner ask 9 on #580). No billing code until answered. | Owner, then CEO | [#3568](https://github.com/vanshulgoyal101/adbrain/issues/3568) |
| Confirm the test prices in a fresh comment (hypothesis below) | CEO | [#3569](https://github.com/vanshulgoyal101/adbrain/issues/3569) |
| Appoint a Canadian privacy/CASL lawyer and an Indian CA ([open decision D7](../business/decisions/open.md#d7-merchant-of-record-lawyer-and-accountant)) | CEO | [#3572](https://github.com/vanshulgoyal101/adbrain/issues/3572) |

## Taking money from outside India

- An Indian entity, GST registration and a yearly LUT make software sold abroad a zero-rated export. A foreign-currency account issues an e-FIRA for each payment. A CA confirms the purpose code and that payments through a merchant of record keep the zero-rating. (high on the rule, CA to confirm the details)
- A merchant of record (MoR) collects and files US sales tax, Canadian GST/HST/QST and VAT for us. Without one we would register in each US state past its nexus threshold and for Canadian GST/HST and Quebec QST ourselves.
- Options verified from the providers' own policy pages: Paddle (5% + $0.50) is a likely reject: its policy bars advertising services, automated social-media marketing, message-app marketing and human-like faces in generated content, and puts AI content and marketing tools under enhanced review. Polar bars advertising, lead generation and automated outreach: poor fit. Dodo (4% + 40c, India accepted, subscriptions and credits supported) does not name advertising in the items read (1–23 of its list) and is the best candidate; get written confirmation. Lemon Squeezy takes no new sign-ups and stops payments 2027-03-31. Stripe Managed Payments does not support Indian entities (route: a US entity via Stripe Atlas). Razorpay International pays out in INR but is not an MoR. Creem (3.9% + 40c), FastSpring and 2Checkout policies could not be read.
- When asking an MoR, describe the product precisely: software that makes ad creative and drafts Meta campaigns; customers pay Meta directly; we send no marketing messages (their leads message them).
- We never hold customers' ad spend: they pay Meta directly. Keep it that way, so we need no money-transmitter licence.

## Price hypothesis

| Market | Range | Evidence |
| --- | --- | --- |
| US | $39-59 a month, optional $79-99 Pro | Pure creative tools cost $19-79; ad-spend-tiered optimisers $38-280; agencies $500-1,500 plus a $1-3k minimum spend (medium) |
| Canada | C$55-80 a month | USD range with a small CAD premium |
| India | ₹999 | unchanged |

No competitor found combines brand, AI creative, Meta launch and management, and WhatsApp
leads in one flat self-serve plan. Meta's own Advantage+ is free and is the main alternative.
Test three price points in the trial funnel. A video ad costs us about $35, so plans need
included-generation caps or paid video to hold gross margin near 70-90% (inference).

## First pilot niche

Home services (roofing, HVAC, cleaning, landscaping) owned by South Asian operators in the
GTA, Surrey and Calgary. Reasons: no special ad category, high job value, fast quote requests
that fit a 2-4 week CAD 500 trial, seasonal urgency. Backup: real estate agents (Housing
special category limits targeting). Later, once the tool warns on regulated claims:
immigration consultants (only licensed CICC members, lawyers or notaries may advise or
advertise, and outcomes cannot be guaranteed) and dental/medical. Poor trial fits: solar,
restaurants, accountants. Cost-per-lead ranges for every niche are unverified estimates; the
pilot replaces them (#3514).

## Meta access

Serving other businesses' ad accounts needs a Verified Business, Advanced/Full Access for
ads_management and ads_read through App Review, and for leads, leads_retrieval and
pages_manage_ads. Full Access needs 500+ Marketing API calls in 15 days with under 15% errors.
There is no separate Tech Provider application, and the Partner badge is optional co-marketing.
Special Ad Categories are mandatory on every campaign. Check live: data-deletion and privacy
fields, Verified Advertiser rules for US accounts, Click-to-WhatsApp in a US test account, lead
form consent text, health/immigration policy text, our current tier
(`X-Ad-Account-Usage`). Tracked in [#3571](https://github.com/vanshulgoyal101/adbrain/issues/3571).

## Compliance before the CAD pilot

Seven must-haves ([#3572](https://github.com/vanshulgoyal101/adbrain/issues/3572)): privacy policy with
processor role and India/US transfers; customer DPA; express opt-in before any WhatsApp, SMS or
email (CASL penalties reach CAD 10M); breach runbook; warning before publishing in regulated
niches; Meta "AI info" label on AI photorealistic images and no invented testimonials; Terms with
liability limits and customer responsibility for lead consent. Later: CCPA addendum, 10DLC (only
if SMS is added), insurance, WCAG on our own app. To confirm with a lawyer: the status of the
US one-to-one consent rule (vacated in Jan 2025), Quebec transfer assessments, current CICC rules.

## Retention and economics

Instrument: weekly active campaigns with at least one lead (north star), time to first lead,
trial to paid, monthly churn, CAC payback, gross margin net of AI cost, credits used against
allowance, campaigns stuck in learning over 7 days, net revenue retention
([#3573](https://github.com/vanshulgoyal101/adbrain/issues/3573)). Meta's learning phase exits at about 50
optimisation events in 7 days per ad set, so a CAD 500 trial may stay in learning: never promise
results. Benchmarks (medium): SaaS annual logo churn 3-4%; trial to paid 4-15% without a card,
25-60% with; CAC payback 12-18 months early on. Trial guardrails: cap free generations, one trial
per business, phone and payment method. Why small businesses quit ad tools, and which retention
levers work, are unverified; learn them from the pilots.
