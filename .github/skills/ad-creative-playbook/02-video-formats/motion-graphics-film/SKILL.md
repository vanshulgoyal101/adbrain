---
name: motion-graphics-film
description: "Recipe for a short film made only of motion graphics, with no footage or voice: scene grid, per-scene structure, signature device, website-matched styling, looping, music written to the scene changes, and exports for social and for a website hero. Use it for brand intros, product explainers for software and services, promo films that play inside a phone mockup, and any 15 to 30 second animated ad."
---

# Motion graphics film

A film written as a web page and filmed frame by frame. It needs no shoot and no voice. It explains by showing interface moments and big words.

Built as: a 24 s studio brand film (16:9 and 4:3, 24 fps), and a 19.8 s product promo (9:16, 30 fps) that loops inside a phone on a website and also runs as a social ad with music.

Engine: `01-craft/render-pipeline/references/html-engine.md`. Starter: `templates/film-starter.html`.

## Plan

### 1. Scene grid

Fix the scene length first, then write to it.

| Film | Scenes | Length each |
|---|---|---|
| Fast product promo, about 20 s | 6 | 3.3 s (first one 3.0 s) |
| Brand film, 24 s | 7 or 8 | 2.5 to 5 s, the list scene longest |

A fixed grid makes chunked rendering and beat-synced music simple.

### 2. One job per scene

Each scene has: a small label, one visual event, one big line with one emphasised word. The big line arrives after the visual has started.

Product promo, as built:

| Time | Background | Event | Big words |
|---|---|---|---|
| 0 to 3.0 | sky | a giant pale word, three worry bubbles pop in at 0.25, 0.7, 1.15 s, then leave upward | "Ads feel *hard?*" at 1.7 s |
| 3.0 to 6.3 | cream | "Step 1": an input bar, a sentence types itself, a cursor presses the button | "Tell us about *your business.*" |
| 6.3 to 9.6 | blue | "Step 2": the mascot pops in, a ring fills, three ad cards fan out | "3 ads. *1 minute.*" |
| 9.6 to 12.9 | cream | "Step 3": the chosen ad, a control panel, a slider moves, a switch turns green, a tick | "You *approve.*" |
| 12.9 to 16.2 | blue | "Step 4": a phone with the ad, a LIVE pill, platform chips, three chat bubbles | "Customers on *WhatsApp.*" |
| 16.2 to 19.0 | navy | stars, the logo, the offer pill | the headline |
| 19.0 to 19.8 | sky | the first background slides back, so the loop has no jump | |

Brand film, as built:

| Scene | Content |
|---|---|
| 1 | countdown: giant ghost numerals 3, 2, 1 with "we design", "we create", "we build". Hard cut on each beat |
| 2 | a line types itself on a soft glow, the last words in the brand gradient |
| 3 | work reel: three vertical clips as framed cards, centre one larger, slow push in with parallax, captions popping in lower left |
| 4 | a huge headline types on with a horizontal blur whip, then settles and shrinks |
| 5 | "We already have" and a list of services arriving one by one |
| 6 | a question that leads to the action |
| 7 | end card: logo and tagline, the only scene that fades in |

### 3. Signature device

One motif that runs through the whole film and says what the brand does. The studio film carried an editor's timeline along the bottom: mono timecode at 24 fps, a glowing playhead crossing the film, a diamond keyframe at every cut. The playhead reaches the end half a second early and holds.

### 4. Style from the brand's own site

- Colours, fonts and logo exactly as on the site. Install the fonts as local files.
- One gradient or accent on one key word per scene.
- Alternate two or three background colours between scenes.
- A shaped edge on scene changes (a wave, a ring wipe in the logo's colours).

## Build

1. Write the page: scenes stacked, every element with an absolute start time.
2. Stills at the busiest moment of each scene. Fix overlaps and overflow.
3. Film in chunks, one per scene. Join without re-encoding.
4. Fix small overlaps by re-rendering only the scenes involved.
5. Exports:
   - social: 1080x1920 at 30 fps, rendered at that size, not scaled up
   - website hero: 540x960, CRF 25, no audio, about 820 KB, with a poster frame from the middle of the film
   - loop version keeps the return to the first background. The social version trims it and ends on the logo

## Music

Silent by default on a website. For social:

- write the track to the film: a beat on every scene change, a build over scene 1, the drop at scene 2, the biggest hit on the logo (score recipe 5, 145 BPM)
- small synced sounds on typing, button, cards, tick, LIVE, chat
- or ask for the client's track and time the cuts to its beats

## Another aspect ratio

Plan the layout again for the new frame, scene by scene. A 16:9 film rebuilt as 4:3 (1920x1440) kept the same seven scenes with new positions. Do not stretch or crop.

## Lessons

- A flat layered rebuild of a 3D reference is not a 3D match. Say so before the build and again in the note.
- A reference in a wide banner shape (1280x400, 11 s) was rebuilt as 1920x1080 and 24 s. State such changes.
- Use the brand's colours, not the reference's.
- Clips that do not fit the layout are left out (a 4:5 clip in a row of 9:16 cards).
- Site placeholders (dummy email, dummy phone) stay off the end card.
- List every place you departed from the brief: extra labels taken from the site, an element arriving half a second early because a wipe reveals it.
- Words and numbers in the film must match the page and the ad copy. When the offer changes, change the film in the same round.
- The cover frame for social is the logo scene, not the empty first frame.

## Master prompt

> Make a [length] second, [ratio] ([size], [fps] fps) pure motion graphics brand video for [brand], [one-line description]. The attached reference video sets the structure, pacing and energy. Match its rhythm, but use [brand] colours and fonts, not the reference's.
>
> ASSETS: Site: [link]. Read it for exact styling. Logo: the attached file. Do not redraw or invent the logo. Work clips: [list]. If any asset cannot be read, ask me to attach it.
> BRAND: Background [hex], deep [hex]. Accents [hex list]. Text [hex]. Signature gradient: [stops]. Use it on one key word per scene. Fonts: [headline font, weight, letter spacing], [body font], [mono font]. Easing everywhere: cubic-bezier(.2,.7,.2,1).
> SIGNATURE DEVICE (runs the whole video): [describe].
> SCENES: 1. [time range]. [content]. 2. ... (one line each, with exact on-screen copy in quotes)
> END CARD: logo, tagline, [contact details or none].
> RULES: No stock footage. No invented statistics. Only work that is on the site. Check a still from every scene for clipped or overlapping text before the full render. Deliver one MP4 and tell me where you departed from this prompt.
