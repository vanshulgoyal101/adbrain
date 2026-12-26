# Legal and compliance

Part of [Operations](README.md). **As of:** 2026-12-25 · **Owner:** CEO.

The rules AdBrain has to follow, what is in place and what is missing. **Not legal
advice:** no lawyer has reviewed any of it, and none is retained (#3572). The CTO's
position (2026-12-08): the North American launch gate is a legal review, not an
engineering checkbox.

## At a glance

| Area | State | Next step |
| --- | --- | --- |
| Privacy policy and Terms | Updated 7 December 2026 for Canada and the US; no governing-law clause | Counsel review (#3572) |
| India data law (DPDP Act 2023) | Audited (#1742, #1758); delete by enquiry or campaign shipped (#1761); exports encrypted (#1762, #3683). Retention period, breach play and grievance contact undecided (#1763 closed without a decision) | Decide before the first pilot needs it |
| Canada and US privacy | PIPEDA cross-border wording is in the policy. A Quebec Law 25 assessment and US state-law thresholds are not done | Counsel |
| Messages (CASL, CAN-SPAM, TCPA) | Terms cover consent for messages and calls; the North American plan uses instant forms with an unticked consent box (#3507). Outbound email has gaps ([Creative outbound](../sales/creative-outbound.md#compliance-checklist-decision-d8)) | Decision D8 before the first send |
| Ad content | Meta's special categories; health claims; regulated trades | Check per client (below) |
| AI content | Consent for uploaded photos is stored (#1245, #2625); telling viewers that an ad was edited with AI is not built (#790) | Confirm Meta's AI-label wording (#3572) |
| Meta platform | App Review pending (#156); outside users need a Tester invite | Owner reads the dashboard (owner ask 5) |
| Company, tax, trademark | None registered; no CA | Decision D11 ([Payments and tax](../finance/payments-and-tax.md)) |
| Contracts | Only the product Terms exist | Decisions D3 and D9 (below) |

## Public policies

- **Privacy** (`/privacy`): data may be processed outside the user's country,
  including the US, and AdBrain stays responsible under PIPEDA; lead details are never
  sent to AI providers; no selling data and no training of outside models; product
  events deleted after about 90 days, anonymised daily totals kept up to 2 years;
  export and deletion through Settings after checking ownership; the business is the
  controller of its leads; not for children under 16.
- **Terms** (`/terms`): acceptable use, AI content, ad spend, CASL consent for messages
  and TCPA for calls and texts, disclaimer and limit of liability.
- **Data deletion:** Meta's deauthorise and deletion callbacks revoke tokens and file a
  privacy request with a confirmation code ([privacy requests](../../operations/privacy-requests.md)).

## Ad content rules

| Rule | Applies to |
| --- | --- |
| Meta's special ad categories (housing, employment, financial products, social issues) restrict targeting and must be declared on every campaign | Every market (#3571) |
| Health and medical claims: no cures, guarantees or before-and-after promises the client cannot prove | Skincare and supplements (FTC in the US, Health Canada); Indian clinics are paused under the medical ethics code (#1427) |
| A licence under the Punjab Travel Professionals Act | IELTS and study-abroad centres in Punjab (#1315, #1427) |
| No invented testimonials, reviews, results or logos | Every ad, page and email |
| Permission to use a brand's name, product or ads | Spec work and public before-and-after examples |
| Client approves every claim before an ad runs | Every client |

## Contracts AdBrain does not have yet

1. **Partner agreement:** roles, money, clients, exit ([Partner channel](../sales/partner-channel.md), decision D3).
2. **Client services agreement** for demo packs and retainers: scope, revisions,
   payment terms, who owns the work, claims approval, cancellation, liability and
   governing law.
3. **Producer agreement:** rights transferred to AdBrain, confidentiality, turnaround
   and pay (decision D9).
4. **Data processing terms** for North American clients: AdBrain as their processor,
   transfers to India and the US, breach notice (#3572).
5. **Trademark:** "AdBrain" is not registered.

## Meta platform

| Item | State |
| --- | --- |
| App Review (#156) | Submitted 2026-10-24 for Pages, leads, business and ads permissions plus the Marketing API access tier. "Review in progress" at the last read on 2026-10-31; no resubmission (CEO, 2026-12-03) |
| Tech Provider verification (#517) | Submitted 2026-10-24; "In review" on 2026-10-31 |
| Full access for live advertisers (#3571) | Needs a verified business, App Review and 500+ Marketing API calls in 15 days with under 15% errors |
| Business Verification | Status unknown |
| App dashboard addresses | The privacy and terms addresses must point at AdBrain's pages on adbrain.ca; owner ask 5 (written before the move) still names the old host |
| Outside users | See "app not available" unless invited as a Tester (#1481, #2538); one access request waits for the owner's reply (owner ask 7) |

Engineering detail: [Meta approval plan](../../plans/meta-approval.md) and
[App Review](../../architecture/channels/meta-app-review.md).

## Before the first Canadian customer (#3572)

Counsel to confirm: privacy policy and processor terms, Quebec transfer steps, CASL
consent and unsubscribe wording, the current TCPA consent rule, breach-notice timing,
warnings for regulated trades, Meta's AI-label wording, and Terms indemnity and limits.
CASL penalties go up to CAD 10 million.
