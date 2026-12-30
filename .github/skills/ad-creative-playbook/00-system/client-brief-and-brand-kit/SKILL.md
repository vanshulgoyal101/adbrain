---
name: client-brief-and-brand-kit
description: "What to collect from a client before making any ad, and how to store it as a brief and a brand kit. Use it at the start of every job, when onboarding a new client, when a brand's colours, fonts, logo or contact line are needed, or when it is unclear what to ask the client and what to decide alone."
---

# Client brief and brand kit

Two files describe a client: the **brand kit** (stable, reused on every job) and the **brief** (one per job). Templates: `templates/brand-kit.json` and `templates/client-brief.json`.

Two blocks were added for creative work. `research` in the brief holds competitors, real customer language, clichés to avoid and gaps (`competitor-and-market-research`). `creative` holds how bold the client wants to be, which real people are available and how AI may be used. In the brand kit, `brand_codes` records the colour, shape, character, phrase and sounds that make the brand recognisable without a logo, and `ban_list` records what this brand never does (`art-direction`, `creative-quality-gate`).

## Brand kit

| Field | What goes in | How to get it when the client does not hand it over |
|---|---|---|
| Name, one-line description | "Rooftop solar company, Mohali and Hisar" | the website header and about page |
| Logo files | colour, white, dark, icon. PNG with transparency or SVG | ask. Never redraw or regenerate a logo |
| Colours | hex for background, text, accent, plus the role of each | sample pixels from the website or from supplied posts |
| Fonts | heading, body, accent, with weights | read the site's CSS, or match by eye to the nearest free font and say it is a match |
| Tagline | exact wording and spelling | the logo lockup or site footer |
| Contact line | phone, address, handle, site, in the client's exact format | previous posts or the outro clip |
| Constant elements | what must look the same on every piece | ask once, then store |
| Outro or intro clip | the client's own, if there is one | ask. If it exists, use it |
| Voice | language, tone, words to use and to avoid | previous ads and captions |
| Standing preferences | every correction the client ever made | add after each round of feedback |
| Rights | which client work, logos and testimonials may be shown | ask, store the answer with the date |

Rules learned on real jobs:

- **Constant elements stay constant.** One client's rule: brand colours, logo, phone number and address are identical on every post. Creative ideas may come from references, the identity may not move.
- **One font system per brand.** A second "nicer" font was tried on one site and rejected. Stay with the brand's own fonts.
- **Use the client's logo file.** If a cut-out is needed, cut it from the supplied file. If only a video outro has the logo, take it from the outro.
- **If the client has an outro, use it.** Improving it is fine when asked: keep every word and element, raise the finish (see `01-craft/hooks-and-outros`).
- **Store corrections as preferences.** "1.25x felt too fast, use 1.15x" is a standing preference for that client, not a note for one video.

### Colour roles

Store roles, not just hex values. A kit with five colours and no roles gets used badly.

| Role | Example (solar brand) | Example (industrial AI brand) |
|---|---|---|
| Background | dark green `#04251A` | near-black navy `rgb(3,7,14)` with a soft blue glow |
| Text | white, cream | off-white `rgb(244,249,255)`, ice `rgb(178,216,240)` |
| Accent | sun yellow `#F7E08A` | cyan `rgb(22,172,242)` |
| Alert | red box behind key words | red `rgb(255,52,88)`, amber `rgb(255,176,72)` |

When a style reference uses other colours, keep the reference's layout and motion and swap in the client's colours. Give each idea one accent: red for loss or danger, gold for money, green for the safe step.

## Brief

| Field | Notes |
|---|---|
| Goal | sales, leads, messages, app installs, awareness. Decides the call to action |
| Platforms and placements | keys from `05-platform-specs/specs.json` |
| Audience | who, where, language. Plain description |
| Offer | exact wording, price, dates, conditions |
| Message | the one thing the viewer should remember |
| Proof | numbers, results, client names, each with a source |
| Call to action | one action: call, message, visit, book |
| Format wish | from the format table in `pipeline-overview` |
| Length | seconds, or "you decide" |
| Supplied assets | every file, with what it is |
| Reference | a video or post whose style is wanted, and what exactly is liked about it |
| Must show, must not show | faces, places, customer names, competitor names |
| Deadline and versions wanted | |
| Compliance block | category, claims list with evidence, AI disclosure, rights. Filled at pre-check |

## Assets to ask for, by format

| Format | Needed |
|---|---|
| Talking-head ad | the talking video, B-roll or product shots, logo, outro if any |
| Voice over ad | the voice file or the script, photos or clips, logo, reference |
| AI presenter | script of 70 to 85 words for 30 seconds, one clear photo for the look, logo, website link |
| Motion graphics film | website link, logo, copy for each scene, work clips |
| Brand explainer | scene-by-scene script, screen recordings, B-roll, outro |
| Tour or montage | all B-roll, a reference for pace, the section names |
| Image ads | logo, product or team photos, offer, previous posts |
| Audio ad | script or the offer, brand name pronunciation, voice preference |

## What to decide alone and what to ask

Decide alone, then report: font match, music style, shot order, transition style, which B-roll to drop, small copy that only labels what is on screen.

Ask before building, at most three questions in one message: the offer or price, any claim with a number, whether named customers may be shown, which platform, and anything that cannot be undone or costs hours to redo, such as a 4K pass.

If the client says "do it yourself" or "go ahead", proceed on the most reasonable reading and list every assumption in the delivery note.

## Reading a brand from its website

1. Open the site. Record background, text and accent colours by sampling pixels, not by guessing.
2. Record the fonts from the page's styles, with weights and letter spacing.
3. Download only what the client owns: logo, work clips, client logos shown on the site.
4. Note placeholders. One site still showed a dummy email and phone number. Those were left off the end card and reported.
5. Use only work that is on the site. No stock footage, no invented statistics.
