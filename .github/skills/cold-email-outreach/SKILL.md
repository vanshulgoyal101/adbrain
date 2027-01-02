---
name: cold-email-outreach
description: "Use this skill when an agent researches prospects, builds a lead list, qualifies brands or agencies from their advertising, or drafts first-touch B2B cold emails, especially to the US or Canada or when sending from Canada."
---

<!-- Generated from vanshulgoyal101/skills@5babacc skills/cold-email-outreach.md; edit upstream, then re-run scripts/sync-own-skills.mjs. -->

# Cold Email Outreach

## Trigger

Use this skill when an agent researches prospects, builds a lead list, qualifies brands or agencies from their advertising, or drafts first-touch B2B cold emails, especially to the US or Canada or when sending from Canada.

## Invariant

Every fact in a prospect row has a source URL and a status (verified, tracker-reported, guessed or missing). Nothing is sent until the owner approved the list and the wording, each email carries the sender's identity, a postal address and a working opt-out, and any artwork mentioned in the email already exists and is approved.

## Failure pattern

- **Blocked primary source.** Meta's Ad Library refuses automated reading (`robots_disallowed`); an agent that silently falls back to trackers then cites tracker data as if it were Meta's.
- **Organic counted as paid.** Tracker category pages mix organic social rankings and "creative counts" with paid-ad data.
- **Self-reported proof.** Directory listings and agency case studies are often the company's own claims.
- **Guessed addresses treated as found.** A guessed `firstname@` bounces and damages the sending domain.
- **Insulting the winner.** Calling a 1,000-day ad "tired" when it is probably the brand's best performer.
- **Promised assets that do not exist.** "I mocked up a video for you" sent when only one brand's mockup was made, and it was not yet approved.
- **One law for two countries.** CASL is not CAN-SPAM with Canadian spelling, and it covers mail sent from Canada to other countries.
- **Fetch budgets.** Agent web fetchers rate-limit (one hit 100 per hour) mid-research, leaving half-checked rows.

## Recommended method

1. Define the segments separately (for example product brands and agencies); their budgets and buying motives differ, so their offers and emails differ.
2. Qualify brands by sustained paid activity: an ad running for months, the same creative over 30 days, 5–20+ live ads. Treat longevity as a hypothesis (it may be a winner or a narrow audience), not proof. Qualify agencies by relevant services and named client work.
3. Use several trackers when the ad library is blocked, and mark tracker figures as tracker-reported with the date. Open the live ad before naming it in an email.
4. Find addresses on official contact, legal and terms pages and company case studies before directories. Record each as published, guessed or missing; treat missing as a qualification signal, not a reason to guess.
5. Put every row in a table with source URLs, tier, proof signal, offer angle and an approval field. Get the owner's approval of the table before drafting.
6. Draft short, specific emails: lowercase 3–5 word subject, one observation about their real ad, one offer (fresh variations of what already works), no links or attachments in the first email; send the sample as a link after a reply.
7. Add identity, a valid postal address, an honest subject, an ad disclosure where required, and an opt-out honoured within 10 business days (US). For Canada, record the consent basis, such as a conspicuously published business address with no "no solicitation" note and a message relevant to the person's role, with dated evidence.
8. Send manually at low volume from a dedicated, authenticated (SPF, DKIM, DMARC) and warmed domain. Watch bounces and complaints before scaling. Keep a do-not-contact list.

## Discriminating checks

- Each row: source URL per fact, email status, tracker date, live-ad check date.
- Count rows by email status; guessed rows are flagged or excluded.
- Each draft contains the postal address and opt-out line and makes no claim missing from the row.
- Any email that mentions a sample links to a file that exists, opens without sign-in and carries the owner's approval.

## Common traps

- Inferring company size, revenue or ad spend from a tracker's guess.
- Pitching an agency and a brand with the same email.
- Assuming the home country's law applies; check both the sender's and the recipient's.
- Storing prospect contact details in a public repository; keep them in a private store and reference them by key.

## Evidence

Distilled from building a 25-row US and Canada prospect list (15 product brands, 10 agencies; 20 published addresses, 1 guessed, 4 missing) where the ad library was blocked, trackers mixed organic and paid data, and a second model's email plan lacked an address, an opt-out and a truthful sample claim. Sources for the legal points: FTC CAN-SPAM compliance guide; CRTC CASL guidance and FAQ. Not legal advice. Related: [spec-ad-mockups](../spec-ad-mockups/SKILL.md), [external-api-error-contracts](../external-api-error-contracts/SKILL.md).
