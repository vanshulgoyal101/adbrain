# Marketing

Part of [Sales](README.md). **As of:** 2026-12-25 · **Owner:** CEO.

How people find AdBrain, what they see when they do, and what we can honestly show
them. AdBrain does not advertise itself; the owner's current order is no new spend
(#3687).

## Sites and pages

All on **adbrain.ca**, the production address since 2026-12-14 (#3658). The old
address, adbrain.vanshul.com, and www.adbrain.ca redirect to it permanently.

| Page | For | What it says | Where it comes from |
| --- | --- | --- | --- |
| `/` (home) | Canadian small businesses | "Free trial worth CA$500. You pay $0 to start." AdBrain makes the ads, runs them and brings customers; example ads; FAQ; "pick a plan" after the trial | A static page built in the private `adbrain-ca` repo and copied in by [sync-ca-site.sh](../../../scripts/sync-ca-site.sh) (#3605) |
| `/in` | Indian local businesses | "Ads that bring customers to your WhatsApp." Set up free with you in about 20 minutes, then ₹999 a month, first month free, no auto-debit | Price wording lives in [pricing-words.ts](../../../src/lib/pricing-words.ts) |
| `/for/solar`, `/for/ielts`, `/for/interiors` | Indian pilot prospects, left behind after a visit | A trade-specific pitch with the pilot offer and a WhatsApp button | #1565 |
| `/ideas` | Anyone | Three example ads per type of business, then "make your own" | Product page |
| `/guides` | Anyone searching | Ad creative and campaign guides (last updated 16 September 2026) | Product page |
| `/privacy`, `/terms` | Everyone | Updated 7 December 2026 for Canada and the US (PIPEDA, CASL, TCPA); no governing-law clause | [Legal and compliance](../operations/legal-and-compliance.md) |

Not built: a page for line D (creative work for brands and agencies; #3602, parked)
and a `/pricing` page. A full draft of a line D site exists outside the repo (2026-12-25,
not published, waiting for the founder's review): "Your ads get tired. We make fresh
ones.", the $150 paid demo, a brand plan from $1,000 a month (12 videos, 30 photos, a
monthly call), agency rates on request, no free trial, and an FAQ that promises no
sales results. Its text is kept in `vbrain-private: projects/adbrain-sources/`. No web analytics tool is in the code, so visits to these
pages are not measured ([Metrics](../metrics/README.md)).

## Brand

- **Design v2** (#3633, 2026-12-13) moved the whole product to the Canada page's
  look: navy text (`#14263f`), blue actions (`#0566c4`), Archivo for headings, DM Sans
  kept where ₹ and Indian scripts need it, and a new logo (a pink "ad" in a brain)
  in place of the green brain icon. The old design is kept at git tag `design/leaf-v1`.
- **Doc gap:** [Brand identity](../../team/brand-identity.md) still describes the old
  green design (last changed 2026-10-29). The CTO owns the refresh.
- **Name and claims:** "AdBrain" on every page and email. The words used for line D
  (video, studio, software) must match what is delivered (decision D5).

## Channels

| Channel | State on 2026-12-25 | Notes |
| --- | --- | --- |
| Founder's network and visits in India | Used in October and November; paused with the India pilots | [India pilots](india-pilots.md) |
| Canada-based sales partner | Active; first sale made | [Partner channel](partner-channel.md) |
| Cold email to brands and agencies | Starts 2027-01-05 | [Creative outbound](creative-outbound.md) |
| LinkedIn messages; Upwork and similar marketplaces | Planned with outbound | Marketplace buyers already have intent and a card on file |
| Public before-and-after examples, 1–2 a week | Planned | A real brand's ad needs that brand's permission |
| Referrals | Rule agreed (#1653), not used yet | The referrer earns one free month as credit, never cash, once the referred business goes live; at most 3 earned months in 12 months; asked in person after a good Day 7; no screen in the app |
| Search (guides, ideas, trade pages) | Live, not measured | No traffic target |
| Paid ads for AdBrain itself | Not now | No new spend (#3687). The older roadmap rule was no paid ads before 3 case studies |

## Proof and case studies

**Today there is no outside proof.** No outside business has run a campaign, so
there are no customer results, testimonials or logos to show. The only campaign data
comes from the founder's own business: ₹163–374 per WhatsApp chat in
early tests (#157, #1530) and ₹1,672 for 9 chats with 0 real enquiries (#2905, #2906).
That is a reason to fix the product, not proof to market.

The example ads on the site are AdBrain's own work (the home page credits "AdBrain's
in-house creative studio, Eyyditors", #3628). Present them as examples, never as
results.

**Rules for the first case study** (#1643; the full spec and one-page template are
private in `vbrain-private: projects/adbrain-case-study.md`):

1. **Consent**, asked on the visit after go-live and confirmed on WhatsApp so the
   reply is the written record: **A** = numbers only, business not named; **B** =
   name, logo and a quote the owner approves first; **No** is fine. It can be
   withdrawn at any time, and we take it down within a day.
2. **Five numbers:** days live; ad spend without Meta's GST; WhatsApp chats; real
   enquiries and ₹ per enquiry (owner-logged); customers won, as the owner reports.
3. **How to show them:** always the sample size; no extrapolation, no comparisons,
   no fees or margins (#1235); add "Results depend on the business, area and offer."
4. Drafts stay private until consent; no customer names in this repo (#1605).

Never invent testimonials, logos, results or "as seen on" badges: not on the site,
not in emails, not in the partner's material. For line D the proof is the work
itself: sample videos and mockups for the prospect's own product.

## Site and reality gaps

What the public pages promise compared with what exists on 2026-12-25. Each needs
an owner call; most belong to decision D5 (honest claims) in
[Open decisions](../decisions/open.md).

| # | The site says | The reality | Decision |
| --- | --- | --- | --- |
| 1 | Ads run on "Facebook, Instagram, TikTok and WhatsApp" (several places on the home page) | TikTok is not built (#3449 waits on the owner's gate G1). The owner chose to keep it listed | D5 |
| 2 | AdBrain makes the ads and runs them for any business | Until Meta grants Advanced Access through App Review and Business Verification (#156, #1481, #3571), only people with a role on AdBrain's Meta app can connect, so each pilot owner is first invited as a Tester ([pilot runbook](../../operations/runbooks/pilots.md)). The one outside user who tried without that saw "app not available" (#2538) | D6 |
| 3 | Example ads "made by AdBrain's in-house creative studio, Eyyditors" | The owner's wording (#3628). Keep it only if it matches how the work is done and who holds the rights | D5, D9 |
| 4 | "Like it? Pick a plan" | No plan prices on the page, no `/pricing` page and no way to pay in North America (#3513, #3568) | D4, D6, D7 |
| 5 | "Free trial worth CA$500. You pay $0" | The trial's work, length and ad money are not written down ([Offers, gap 2](offers-and-pricing.md#gaps-to-close-decision-d4)) | D4 |
| 6 | All 10 "Start" and "Sign in" buttons and the privacy, terms and data-deletion links | Point at adbrain.vanshul.com. They work through the redirect, but break if that domain lapses. Meta's app settings and Razorpay's approved website also still list the old address | Small fix |
| 7 | The home page pitches local businesses getting customers | Line D sells creative work to brands and agencies, so its prospects land on the wrong pitch (#3602 parked) | D1 |
| 8 | `/in` invites Indian businesses to start | India outreach is paused; someone still has to answer any sign-up | D10 |
