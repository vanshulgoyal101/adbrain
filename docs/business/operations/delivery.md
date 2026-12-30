# Delivery

Part of [Operations](README.md). **As of:** 2026-12-25 · **Owner:** CEO.

How each offer reaches the customer, what "done" means and who does the work. The
product steps are documented for engineers in the
[runbooks](../../operations/runbooks/README.md); this page is the business view.

## By offer

| Offer | How it is delivered | Who | Written down? |
| --- | --- | --- | --- |
| India plan and pilot | An in-person visit or setup call: sign in with Google, Brand, Create, Review, connect Meta, go live with the owner's approval; then a Day 7 check | Founder, with the product | Yes: [pilot runbook](../../operations/runbooks/pilots.md), [prospect hand-over](../../operations/runbooks/prospect-handover.md) |
| Canadian free trial (worth CA$500) | AdBrain makes the ads and sets up the first campaign on the customer's own ad account | Founder, with the product and the partner | No: scope, length and ad money are open ([Offers, gap 2](../sales/offers-and-pricing.md#gaps-to-close-decision-d4)) |
| $150 demo pack | 3 AI videos and 15 AI photos for the client's product | Freelance producer, managed and checked by the founder | Partly: contents only |
| Monthly creative retainer or agency white-label | Fresh videos and photos every month | Not decided (producer, or AdBrain's own pipeline after Q2) | No ([Offers, gap 5](../sales/offers-and-pricing.md#gaps-to-close-decision-d4)) |
| "Full digital marketing" through the partner | Ads plus social media handling and more | Not decided | No ([Partner channel](../sales/partner-channel.md)) |

## Running a campaign for a customer

The rules that protect the customer's money apply to every line (#1530, #157):

- Ads run on the **customer's own** Meta ad account and payment method, with a spend
  limit set in Meta and one-tap pause (#157, #245).
- Self-serve runs default to 2 days at ₹300 a day (₹708 at most with Meta's GST);
  pilots run 7 days (₹2,478 at most). No edits in the middle of a run.
- Nothing goes live without the owner's approval in Review.
- Until Meta approves AdBrain's app, each owner must first be invited as a Tester on
  it ([pilot runbook](../../operations/runbooks/pilots.md)). North American customers
  need an ad account in CAD or USD; test accounts in those currencies are an open
  owner ask (#580).

## Demo packs and creative work

What to write down before the next pack (proposal):

| Item | Proposal |
| --- | --- |
| Brief | One page: product, audience, offer, the ad being replaced, formats, claims the client approves |
| Formats | 9:16 for Reels and Stories, 4:5 and 1:1 for feeds; a 15-second hook, body and call to action for videos |
| Turnaround | A date agreed with the producer before the client is promised one |
| Revisions | One round included; more at a set price |
| Quality check | The founder watches every video and sees every photo before it goes out: no glitches, no uncanny faces, correct product, spelling and claims |
| Hand-over | One shared folder per client, with files named by format and version |
| Rights | A written transfer from the producer to AdBrain, then a licence to the client (decision D9) |
| After delivery | Ask for feedback and the case-study consent ([Marketing](../sales/marketing.md#proof-and-case-studies)), then offer the retainer |

How the work is made and checked is written as agent skills in
[.github/skills](../../../.github/skills/SOURCES.md): the `ad-creative-playbook` kit
(brief, concepts, craft, platform specs, check scripts and case studies), its
ten-line scorecard (any zero on idea, picture craft, clarity or honesty rejects an ad;
under 21 of 30 is reworked; 26 or more leads), and `code-driven-ad-video` for films
built in code when AI generators are unavailable. A delivered version is never
overwritten, and a person listens to every ad before it goes out, because an AI editor
cannot hear.

## Capacity

- **Founder hours** go to sales, delivery management, quality checks and approvals
  across every line; nobody else can approve.
- **One producer:** if the producer is busy or unavailable, packs stop. A second
  producer or AdBrain's own pipeline removes that dependency (Q2 goal).
- **Time zones:** Canadian business hours fall in the Indian evening and night.
- **Free AI limits:** about 57 free images a day and 20 Gemini requests a day
  ([Costs](../finance/costs.md)).
