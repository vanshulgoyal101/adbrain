# Creative outbound

Part of [Sales](README.md). **As of:** 2026-12-30 · **Owner:** CEO.

Line D: the founder emails US and Canadian brands and small agencies, offering fast
AI video and photo ad variations as an add-on to whatever they use today. It exists
to win clients that do not depend on the sales partner. The plan was written on
2026-12-25; nothing has been sent yet. The working note with angles and the full
assistant prompt is private (`vbrain-private: projects/adbrain-outbound.md`).

## Positioning

Do not ask a brand to fire its agency. Pitch AdBrain as a **creative-speed add-on**:
fresh AI video and photo variations every week for the Meta ads they already run,
without booking a shoot. The plan contrasts this with traditional agencies at
$5,000–10,000 a month and 3–4 weeks per shoot; check those figures before using them
in an email (claims must be supportable).

| Segment | Who | Signal that they need it | Offer |
| --- | --- | --- | --- |
| Direct brands | US and Canadian online brands in skincare, supplements, apparel and home goods running 5–20+ Meta ads | The same image or video has run for 30+ days (creative fatigue), seen in Meta's Ad Library | A mockup for their product, then the $150 demo pack, then a $1,000–1,500 monthly retainer |
| Agencies | US and Canadian Shopify, email or Meta-buying agencies with 2–15 staff and existing clients | Case studies or services they advertise | Two sample links, then white-label work at $600–800 a month per client |

## The first experiment

| Step | Rule |
| --- | --- |
| Prospects | 25: 15 brands and 10 agencies. AI may research, find the signal and draft; the founder approves every prospect |
| Priority | The Top 10 get a 15-second video brief (hook, body, call to action, visual style); the other 15 get none until they reply |
| Email 1 | Plain text, under 75 words, no links, images, attachments or HTML signature. Names the specific live ad (brands) or their client work (agencies) and asks permission to send a mockup or two samples |
| Email 2 | Only after a "yes": the mockup or sample links, from a reviewed template |
| Sending | Never automatic. 5–10 a day at first, then 15–20 a day once the first batch behaves well |
| Quality | The founder watches every video before it goes out: nothing uncanny or glitchy |
| Record | Sends, replies, positive replies, mockups, demo packs, retainers, revenue, cost and hours |

After the first 25, the plan is 100+ emails by the end of Q1, judged against the
signals in [Business lines](../strategy/business-lines.md#proposed-stop-and-scale-signals).
Other channels to test alongside email: LinkedIn messages to small-agency owners,
Upwork and similar marketplaces (buyers there already have intent and a card on
file), and one or two public before-and-after examples a week.

## Sending setup

| Part | State (founder-reported 2026-12-25; verify before scaling) |
| --- | --- |
| Mailbox | The sending mailbox on adbrain.ca, hosted by Hostinger, sent through Gmail's "send mail as" |
| SPF and DKIM | Active |
| DMARC | Active in monitor mode (`p=none`). Add a reporting address, then tighten to quarantine after a few clean weeks |
| Volume | Under 20 a day. Past 30–50 a day, send from a second domain so the main domain's reputation is safe |
| Gmail's rule for all senders | Keep the spam-complaint rate under 0.3%, ideally under 0.1% |

## Compliance checklist (decision D8)

Not legal advice: the lawyer the plan already calls for (#3572) should confirm it
before the first send. The rules depend on where the **recipient** is.

| Rule | Canada (CASL) | US (CAN-SPAM) |
| --- | --- | --- |
| Permission to send at all | Needed. A cold email counts as implied consent only if the person published the address conspicuously, did not say "no unsolicited messages", and the email is about their role. An email that asks for permission is itself covered | Not needed, but every email must follow the rules below |
| Guessed addresses | Do not qualify for implied consent: no published address, no email | Generating addresses automatically from names and letters is an aggravated violation; guessed addresses also bounce |
| Who is sending | Name plus a mailing address, and a phone, email or web contact valid for 60 days | Honest "From" and subject line |
| Postal address | Required | A valid physical postal address (a registered PO box or private mailbox is allowed) |
| Opt-out | Easy to use, working for 60 days after sending, honoured within 10 working days | Clear opt-out working for 30 days after sending, honoured within 10 working days |
| Saying it is an ad | Not a separate rule | Required, clearly |
| Records | Keep proof of the consent basis for each address | Keep opt-outs; monitor anyone sending for us |
| Penalties | Up to CAD 10 million per violation for a business | Over $50,000 per email |

**Gaps in the current plan:**

1. The planned sign-off has no postal address and no
   opt-out. A plain-text fix keeps the no-links rule: one line with a postal address
   and "Reply 'stop' and I won't write again". Decide whose address to use; a
   virtual mailbox avoids publishing a home address.
2. The assistant prompt asks for a "verified or best-guess" email. For Canadian
   recipients, use only addresses they published themselves; for everyone, verify
   before sending.
3. The prompt describes AdBrain as a software pipeline that produces AI video. Today
   the product makes copy and still images and runs Meta campaigns; video is made
   with outside AI tools and a freelance producer. Describe what is delivered
   (decision D5).
4. Skincare and supplement ads carry health-claim rules (FTC in the US, Health
   Canada). The client approves every claim; we invent no testimonials or results.
5. Public before-and-after remakes of a real brand's ad need that brand's
   permission; use our own or invented products otherwise.
6. The producer's work needs a written transfer of rights so AdBrain can license it
   to clients (decision D9).

Privacy law: Canada's PIPEDA does not cover business contact details used to reach a
person about their work, but CASL still does.

## Mockups and research rules

Learned making the first list and mockup. Agent skills: `spec-ad-mockups`,
`cold-email-outreach` and the `ad-creative-playbook` kit in [.github/skills](../../../.github/skills/SOURCES.md).

- Every mockup says "Unofficial concept by AdBrain" on screen and shows no logo,
  packaging, reviews or results; it uses only claims from the brand's own product page.
- An email mentions a mockup only when that brand's mockup is finished and approved;
  it goes out as a link after a reply, never as an attachment.
- Do not call a long-running ad tired: it may be the winner, so offer fresh versions of it.
- Products that need no health claims go first.
- Meta's Ad Library blocks automated reading, so run times come from third-party
  ad trackers, which also mix in organic rankings. Open each live ad before naming it.
- Official contact and legal pages find addresses that home pages hide. Record each
  address as published, guessed or missing, with its source page.

## Status (2026-12-30)

- Mailbox and DNS ready (founder-reported).
- The 25-prospect table is built: 15 brands and 10 agencies, tiered Top 10 and
  Standard 15; 20 published addresses, 1 guessed, 4 not found. Names and contacts are
  private (`vbrain-private: projects/adbrain-outbound.md`). Waiting on the founder's
  choice of who gets the first emails (recommended: the Top 10, 6 brands and 4 agencies).
- One mockup is rendered: an 18-second clay-style concept for a dishwasher-detergent
  brand, waiting for the founder to watch it with sound. Two more wait on that verdict.
- The Top 10 video briefs and the email drafts are not written. No emails sent;
  nothing measured.
- Open before the first send (D8): the sending country (CASL also covers email sent
  from Canada to the US) and the postal address the emails will show.
