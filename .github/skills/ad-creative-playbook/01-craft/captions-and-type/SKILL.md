---
name: captions-and-type
description: "Seven caption and on-screen type systems that were built and accepted, with fonts, sizes, positions, timing rules and safe zones. Use it when adding captions or titles to any video, choosing fonts for an ad, placing text for Reels, TikTok or Shorts, or when text looks too small, too thin, or sits under the app interface."
---

# Captions and type

Pick one system per video and hold it from the first frame to the last.

## The seven systems

### A. Word by word with a boxed keyword (voice-over ads; first built for Hindi and Hinglish, works in any language)

- Normal words: white, bold geometric sans (Montserrat Bold to ExtraBold, about 70 px on a 1080 px wide frame).
- Keyword or key phrase: inside a solid red box, set in a heavy italic serif. The exact face is **Playfair Display Black Italic**. A lighter weight (SemiBold) looked thin and was rejected.
- Numbers use lining figures, so "₹78,000" sits on one line.
- Words appear on their spoken time. The boxed phrase is the claim of that sentence: "band hone wali", "PM Surya Ghar", "₹78,000", "10% ka extra discount".
- Only the boxed words are serif. The rest stays sans.

### B. Small and low (live action with people in frame)

- The same style as A, about 25 percent smaller, placed 30 percent up from the bottom, so attention stays on the scene.
- Warning: the Reels interface covers roughly the bottom 35 percent. Captions at 30 percent sit inside that zone. Preview on a phone and move them up if the ad runs in Reels.

### C. Lead-in plus one big keyword (presenter reels)

- For each phrase: a small italic lead-in line and one big bold keyword, taken from the speech.
- The text sits above or beside the speaker. The speaker is resized or shifted to make room. The face is never covered.
- Everything enters with a soft blur, a fade and a slight rise, and leaves the same way.

### D. Product ad captions (talking-head and AI voice ads)

- Sans in two weights (Inter 600 and 700).
- Groups of 2 to 5 words, word-synced.
- List words become **big single-word captions**, one after another: "Mobility", "Coordination", "Rhythm", "Timing". Big line: 132 px, line height 1, letter spacing -0.04em, slightly wide, no wrap. Any line wider than 950 px is scaled down to fit.
- A small lead-in can sit above the big word ("Better" over "mobility").

### E. One phrase at the top (full-screen motion graphics reels)

- One short phrase at a time, centred, about 16 percent from the top.
- Words appear one by one with a blur in.
- Normal words in a medium sans (Poppins Medium). The key word in a very condensed heavy face (Anton squeezed to 68 percent width).

### F. Lower-left section titles (silent tours and brand films)

- Bottom-left: a small index ("03 / 08"), the section name, one line under it.
- Thin, premium sans (Montserrat at light weights). Minimal. No box.
- Rendered as transparent sprites in a browser for clean type, then composited.

### G. Labels, not subtitles (explainers on a canvas, technical films)

- On-screen text is a 2 to 8 word paraphrase of the point.
- Canvas explainer: heavy sans (Montserrat Black), sharp rectangles with a thin dark border and a hard offset shadow. Colour shows the role of the label.
- Technical explainer: left column, light sans (Montserrat 300, 28 px, 40 px line height on 1920x1080), pale ice colour on dark. Titles at 96 px weight 200 with a 31 px weight 300 subtitle and a 72 px accent line that grows in.

## Choosing

| Video | System |
|---|---|
| Voice-over ad with photos or B-roll | A |
| Dialogue or scene with people | B |
| Presenter on plain background | C |
| Talking-head product ad | D |
| Presenter mostly covered by motion graphics | E |
| Tour, montage, no voice | F |
| Long explainer, technical brand film | G |

## Font pairs that worked

| Job | Body | Emphasis |
|---|---|---|
| Solar ads | Montserrat Bold | Playfair Display Black Italic in a red box |
| Rope flow ads | Inter 600 | Inter 700, very large |
| Crypto reel | Poppins Medium | Anton at 68 percent width |
| Studio films | Inter | Archivo wide, 700 to 800, letter spacing about -0.04em; JetBrains Mono for timecode |
| Industrial brand | Montserrat 300 | Montserrat 200, large |
| Canvas explainer | Montserrat Black | DIN Alternate Bold for thesis and dates |
| Premium poster | Manrope | Cormorant Garamond |

When a client shows a screenshot of the type they want, match the exact family and weight, not just the category. Use the client's own brand fonts when they have them.

## Timing rules

- A word appears at its start time, never before.
- Break a group at a pause longer than about 0.3 s, or after 3 to 5 words.
- A caption clears before the next line starts.
- The last caption stops before the outro begins.
- After any pause trim or speed change, rebuild caption times from the new word times.

## Placement and safe zones

Design 9:16 text to the strictest zone, so one file serves Reels, Stories, TikTok and Shorts.

| Zone | Keep clear |
|---|---|
| Top | 14 percent |
| Bottom | 35 percent |
| Sides | 6 percent each |
| Lower right | the action button column on TikTok and Reels |

These are the Meta Reels figures quoted by current guides. TikTok publishes its own zone as files. Both are in `05-platform-specs/`. Check with `scripts/safe_zone_overlay.py frame.png meta_reels_video out.png` on a hook frame, a caption frame and the end card.

## Other languages and scripts

The sizes and word counts above were tuned on English and Hinglish in Latin script. For other scripts, right-to-left layouts, longer languages and local currency signs, follow `00-system/localisation-and-markets`: test glyph coverage, pick a companion font per script, mirror layouts for right-to-left languages, and size caption groups by time (1 to 1.5 s of speech) instead of by word count.

## Legibility

- On a 1080 px wide frame: running captions 56 to 72 px, keywords 96 to 132 px, nothing important under 40 px.
- Thin fonts only on dark, calm backgrounds, at large sizes.
- Over footage, give white text a soft shadow or a scrim under it. Boxed keywords carry their own contrast.
- No blur on text at rest.
- Check every scene for clipped or overlapping text on stills before rendering.
- Logo: high in a corner, fixed, inside the safe zone.
