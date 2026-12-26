# Tools and vendors

Part of [Operations](README.md). **As of:** 2026-12-25 · **Owner:** CEO.

Every system the business runs on, what it is for and who can get in. Prices and
free-tier limits are in [Costs](../finance/costs.md); settings and secrets are in the
engineering [configuration docs](../../operations/configuration.md), never here.

## Product

| System | Used for | Who can get in | Notes |
| --- | --- | --- | --- |
| GitHub `adbrain` (public) | Code, issues, PRs, CI; the team's work queue | Owner and the agent team | Public: no customer data (#1605) |
| GitHub `vbrain-private` | Customer data, deal terms, prospect lists, evidence | Owner and the agent team | The private half of this handbook |
| GitHub `adbrain-ca` (private) | Source of the adbrain.ca home page | Owner and the agent team | Copied into the product by a script (#3605) |
| Vercel | Hosting adbrain.ca | Owner | Hobby plan; deploys from `main` |
| Supabase | Database, sign-in, files, scheduled jobs | Owner | Free plan; nightly encrypted GitHub backup (#884); local export with its restore drill off since 16 December (#3683) |
| Meta: AdBrain's app and Business | Connecting customers' Pages, ad accounts and WhatsApp; Marketing API | Owner | App Review and access tier pending (#156, #517, #3571); dashboard URLs still name the old address |
| Cloudflare | Free ad images; the sign-in bot check (planned, #1777) | Owner | |
| AI providers | Text: OpenRouter, Gemini, Groq, Cerebras. Images: Cloudflare, Pollinations, OpenRouter | Owner (keys) | Routing: [AI pipeline](../../architecture/ai-pipeline-routing.md) |
| Google sign-in | The main way customers sign in | Owner | Avoids the 2-emails-an-hour cap (#1777) |

## Money

| System | Used for | State |
| --- | --- | --- |
| Razorpay | Indian checkout, payment links and refunds | Live account, switched off in the product ([Payments and tax](../finance/payments-and-tax.md)) |
| Dodo Payments | Merchant of record for North America | Chosen first; waiting for a written answer (owner ask 9) |
| Bank account | Razorpay settlements; foreign payments | Owner's; details private |

## Sales and support

| System | Used for | State |
| --- | --- | --- |
| Sending mailbox on adbrain.ca (Hostinger, sent through Gmail) | Outbound email and replies | Ready; SPF and DKIM active, DMARC monitoring only ([Creative outbound](../sales/creative-outbound.md#sending-setup)) |
| WhatsApp | Talking to Indian owners; the product sends enquiries there | A support number for customers is not set (#796, owner ask 6) |
| Meta Ad Library | Finding ads that have run 30+ days (outbound signal) | Free, public |
| LinkedIn, Upwork | Planned outbound channels | Not set up for AdBrain |
| Pipeline or CRM | Tracking prospects and deals | **None** (decision D13; [Pipeline](../sales/pipeline.md)) |
| Shared client folders | Briefs, files and approvals for packs and retainers | Not set up ([Delivery](delivery.md)) |

## Single points of failure

- **The owner holds every account.** Meta, Vercel, Supabase, Razorpay, the domain and
  the mailbox all need the owner to sign in, approve or pay. If the owner is
  unavailable, nothing that needs one of them can move. Keep recovery codes safe and
  decide who else may get access ([Risks](../risks.md)).
- **One public repo for everything technical.** Anything pasted into an issue is
  public; private evidence goes to `vbrain-private` with an opaque key.
- **One mailbox and one domain.** A spam problem on adbrain.ca would hit both
  outbound email and the product's address; a second sending domain is planned past
  30–50 emails a day.
