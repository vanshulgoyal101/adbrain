# Business handbook

The business side of AdBrain in one place: what the company is, which markets and
offers it is trying, how sales come in, the money, how the work runs, the technology
in business terms, the numbers that matter and the decisions waiting. Read it before
a decision discussion, or give it to an assistant as context.

**As of:** 2026-12-25 · **Owners:** CEO for strategy, sales, finance and decisions;
CTO for [technology](technology/README.md) · **Tracking issue:**
[#3692](https://github.com/vanshulgoyal101/adbrain/issues/3692). A bare `#123` on
these pages is an issue or PR in `vanshulgoyal101/adbrain`.

## Public and private

This repository is public (#1605). These pages hold only what is safe to publish:
structure, published prices, plans, rules, counts and links. The private
`vbrain-private` repo holds:

- names, emails, phone numbers and Meta ids of customers, prospects and partners;
- deal terms, revenue or profit splits, real costs per deliverable and margins;
- the founder's personal plans and finances;
- prospect lists, pilot records and case-study drafts.

A page points at the private note by path, for example
`vbrain-private: projects/adbrain-unit-economics.md`, and never copies it. If a fact
needs a name or an amount agreed with a named person, write "private" and the path.
Evidence for a public issue uses an opaque key (see the
[support replies](../product/support-replies.md) rule).

| Private note (in `vbrain-private`) | Holds |
| --- | --- |
| `projects/adbrain.md` | The private hub: status, the Canada plan, open founder decisions and an index of the notes below |
| `projects/adbrain-unit-economics.md` | The offer and its economics: the current deal, packages, production cost, split, partner terms |
| `projects/adbrain-outbound.md` | The creative outbound plan, prospect list, message templates and checklist |
| `projects/adbrain-video-production.md` | Mockup and client video production: specs, checks and tool limits |
| `projects/adbrain-sales-playbook.md` | India playbook: scripts, objections, visit routine |
| `projects/adbrain-pilot-kit.md`, `adbrain-reply-guide.md`, `adbrain-case-study.md` | Pilot kit, reply guide and case-study template |
| `projects/adbrain-pilot-prospects.md` | The researched India prospect list (personal data) |
| `projects/adbrain-history.md` | Dated checkpoints, decision logs and superseded plans, August to December 2026 |
| `projects/adbrain-ca-site.md` | The Canada site: what it is, how it was made, open points |
| `projects/adbrain-orchestration.md`, `adbrain-orchestration-automations.md` | The AI-team runbook, machine limits and the full automation prompts |
| `projects/adbrain-evidence/` | Read-only production evidence with customer data |
| `projects/adbrain-sources/` | Raw imported sources, such as AI-chat exports, kept as received |

The founder's personal planning behind the 2027 dates also stays private; these
pages carry only the business dates and gates.

## Start here

| If you have | Read |
| --- | --- |
| 5 minutes | [Status](company/status.md), then [Open decisions](decisions/open.md) |
| 30 minutes | Add [Business lines](strategy/business-lines.md), [Sales](sales/README.md) and the [2027 plan](strategy/plan-2027.md) |
| A decision to make | Its row in [Open decisions](decisions/open.md), the page it links, then [Risks](risks.md) |
| A new role or assistant | [Company](company/README.md), the [Glossary](glossary.md), then each folder below in order |

## Map

| Section | Answers |
| --- | --- |
| [Company](company/README.md) | What AdBrain is, where it stands today, who does what, how it got here |
| [Strategy](strategy/README.md) | Principles, the four business lines, customers, competition, the 2027 plan |
| [Sales](sales/README.md) | Every sales motion, offers and prices, the pipeline, playbooks and marketing |
| [Finance](finance/README.md) | How money comes in and goes out, unit economics, costs, payments and tax |
| [Operations](operations/README.md) | How the business runs and delivers, tools and vendors, legal and compliance |
| [Technology](technology/README.md) | What is built and what is not, limits, what each business line needs |
| [Metrics](metrics/README.md) | North-star numbers, funnels, current values and where they are measured |
| [Decisions](decisions/README.md) | Decisions in force, how to raise one, and the [open agenda](decisions/open.md) |
| [Risks](risks.md) | The risk register: likelihood, impact, mitigation and owner |
| [Glossary](glossary.md) | Business, sales, tax and ad-platform terms used here |

## How it fits with the other docs

These pages explain the business and link to the source of truth; they do not copy
it. When they disagree, the linked source wins and this page gets fixed.

| For | Source of truth |
| --- | --- |
| What the product does | [How AdBrain works](../product/how-adbrain-works.md) and [Features](../product/README.md) |
| North America research and decisions | [North America go-to-market](../plans/north-america-go-to-market.md) (#3507) |
| India payments design | [Payment plan](../plans/payments.md) and [payment safety](../plans/payments-safety.md) |
| Meta App Review | [Meta approval](../plans/meta-approval.md) and [App Review](../architecture/channels/meta-app-review.md) |
| Who works on what this week | [Worker orchestration](../team/orchestration.md) and the Team board #580 |
| Pilot and prospect runbooks | [Pilots](../operations/runbooks/pilots.md), [prospect hand-over](../operations/runbooks/prospect-handover.md), [activation funnel](../operations/runbooks/activation-funnel.md) |
| Product roadmap (stale since October; see [open decisions](decisions/open.md)) | [Roadmap](../roadmap.md) |

## Keeping it current

- Change the page in the same PR or session as the change it describes: a new
  offer, price, channel, vendor, partner term (as a private note plus a public
  "private" pointer), decision or risk.
- [Status](company/status.md) is re-read weekly, on Monday, and after any customer,
  revenue, launch or outage event. Its "As of" date says when.
- A decision moves from [Open decisions](decisions/open.md) to the "In force" table
  in [Decisions](decisions/README.md) the day the CEO makes it, with the date and the
  issue that records it.
- Every page carries an "As of" date. Re-check a page older than 30 days before
  relying on it.
- Docs rules apply: `npm run docs:check` must pass, pages stay under 300 lines and
  every folder's README links its pages.
