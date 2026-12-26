# Glossary

Part of the [Business handbook](README.md). **As of:** 2026-12-25.

Terms used across the handbook. Product terms (creative, campaign draft, plan hash)
are in the [docs index](../README.md#terminology). Legal and tax entries are plain
summaries for discussion, not legal or tax advice.

## People and roles

| Term | Meaning |
| --- | --- |
| Founder | The one human on the team. Team docs call him "the owner"; these pages say founder so "owner" can mean a customer's business owner |
| Business owner | The customer: the person who runs the business the ads are for |
| Sales partner | A Canada-based person who sells AdBrain's service locally (see [Partner channel](sales/partner-channel.md)); name and terms are private |
| Freelance producer | An outside person who currently produces AI video and photo deliverables; name and rates are private |
| AI team | The Copilot agent roles that build and run AdBrain: CEO, CTO, Dev 2, Dev 3, Dev 5, QA and DevOps ([Team](company/team.md)) |

## Business and sales

| Term | Meaning |
| --- | --- |
| Business line | One way of making money: a market, a buyer, an offer and a sales motion ([Business lines](strategy/business-lines.md)) |
| ICP | Ideal customer profile: the buyer a motion targets, with the signals that identify them |
| Beachhead | The first, narrow market won before expanding. India's was the Tricity area |
| Tricity | Chandigarh, Mohali and Panchkula in India |
| GTA | Greater Toronto Area |
| DTC brand | Direct-to-consumer brand selling online, usually on Shopify |
| White-label, wholesale | An agency resells AdBrain's creative under its own brand and pays a wholesale rate |
| Demo pack | The paid sample of 3 AI videos and 15 AI photos for $150 ([Offers](sales/offers-and-pricing.md)) |
| Retainer | A monthly fee for an ongoing service |
| Pilot | A first run with a real outside business under agreed checks and consent ([Pilots runbook](../operations/runbooks/pilots.md)) |
| Case study | Published results from a pilot, with consent level A (anonymous numbers) or B (named) |
| Creative fatigue | Results drop because the same ad has run too long to the same people |
| Creative velocity | How fast a brand can make and test new ad variations; the outbound pitch |
| Funnel | The stages a prospect or user passes through, with counts at each ([Pipeline](sales/pipeline.md)) |
| Enquiry, lead | A person who contacts the business from an ad: a WhatsApp chat, a call or a form |
| Open-to-message rate | Of the people who tap a WhatsApp ad, the share who send a message |
| Cost per enquiry | Ad spend divided by enquiries; India target ₹100 or less (#680) |

## Money and tax

| Term | Meaning |
| --- | --- |
| CAC | Customer acquisition cost: sales and marketing spend to win one paying customer |
| CAC payback | Months of gross profit needed to earn back the CAC |
| Gross margin | Revenue minus the direct cost of delivering it, as a share of revenue |
| LTV | Lifetime value: gross profit from a customer over the whole relationship |
| Churn | Share of paying customers who stop in a period |
| MoR | Merchant of record: a reseller (such as Dodo or Paddle) that sells our software to the customer and files their sales tax and VAT |
| GST | India's Goods and Services Tax. 18% is charged on Meta ads bought in India (the run caps include it). Whether AdBrain itself charges GST depends on its registration, which is still open |
| LUT | Letter of Undertaking, filed yearly under GST, to export services without paying tax up front (zero-rated) |
| e-FIRA | The bank's electronic proof that a foreign payment for an export was received |
| Zero-rated export | An export of services charged 0% GST, with input tax still claimable |
| Ad spend | Money paid to Meta (or another platform) to show ads. Customers pay it straight to the platform; AdBrain never holds it |

## Ad platforms

| Term | Meaning |
| --- | --- |
| Core loop | Brand, Create, Review, Launch and Manage working in production; the thing that must never break |
| Meta App Review | Meta's review that lets an app act for businesses that have no role on the app. AdBrain's submission (#156) went in on 2026-10-24 and is pending |
| Advanced Access | The permission level App Review grants; without it AdBrain can only serve people with a role on the app |
| Tester route | Adding a pilot's person to the app's Testers so AdBrain can use their ad account before App Review |
| Marketing API tier | Meta's rate limit level. The Limited tier gives about 60 points per ad account per 5 minutes; Full needs 500+ calls in 15 days with under 15% errors |
| Advantage+ | Meta's free automated campaigns and AI creative tools inside Ads Manager; the main free alternative |
| Special Ad Categories | Housing, employment, credit and social or political ads, which have targeting limits |
| Learning phase | Meta's tuning period; it ends after about 50 optimisation events in 7 days per ad set |
| Click-to-WhatsApp | An ad whose button opens a WhatsApp chat with the business |
| AI info label | Meta's label for photorealistic AI images and video |

## Compliance (summaries, not legal advice)

| Term | Meaning |
| --- | --- |
| CASL | Canada's anti-spam law. A commercial email needs consent (express, or implied in narrow cases), sender identification with a mailing address, and a working unsubscribe. Penalties reach CAD 10M |
| CEM | Commercial electronic message, the CASL term. An email that asks for permission to send more is itself a CEM |
| CAN-SPAM | The US commercial email law: honest headers and subject, identified as an ad, a valid postal address, and an opt-out honoured within 10 business days |
| DPA | Data processing agreement between AdBrain and a customer whose data it processes |
| CICC | College of Immigration and Citizenship Consultants: only its licensees, lawyers or notaries may give Canadian immigration advice |

## Engineering words that show up in business talk

| Term | Meaning |
| --- | --- |
| `next`, `main` | Work merges to `next`; the deploy train promotes a green `next` to `main` (production) at most every 2 hours (#461, [AGENTS.md](../../AGENTS.md#branches-and-deployments)) |
| Core smoke | The production check that runs after every deploy; a failure means roll back first |
| `core-approval` | The required review that holds Meta, launch, money and migration changes until QA or the CTO approves |
| Owner batch | The CEO's single list of steps only the founder can do (Meta dashboard, keys, sign-ins), on the Team board #580 |
