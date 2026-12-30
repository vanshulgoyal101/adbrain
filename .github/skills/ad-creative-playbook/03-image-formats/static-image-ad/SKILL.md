---
name: static-image-ad
description: "Recipe for single image ads and posts for Meta feeds and Stories: sizes, anatomy, layout archetypes that were built, type rules, brand constants, building artboards as HTML rendered at exact size, and checks. Use it for any single image ad, social post, offer creative or the companion image of an audio ad."
---

# Static image ad

One picture, one message, one action. If it needs a paragraph, it should be a carousel or a video.

## Sizes

| Placement | Size | Notes |
|---|---|---|
| Feed, 4:5 | 1080x1350 (Meta recommends 1440x1800) | the main format |
| Feed, 1:1 | 1080x1080 | also carousel cards and audio companion images |
| Stories and Reels, 9:16 | 1080x1920 | keep top 14 percent and bottom 20 percent clear on Stories, 35 percent on Reels |

JPG at quality 92 or PNG, sRGB. Limits are in `05-platform-specs/specs.json`. Check with `scripts/validate_export.py`.

## Anatomy

| Element | Rule |
|---|---|
| Visual | one subject: a person, the product, an object that stands for the idea |
| Headline | 3 to 8 words, the largest thing on the image |
| Support | one short line, or three chips |
| Brand strip | logo, phone, address or handle, the same on every post |
| Action | one, short |

Put the fuller message in the ad's primary text and headline fields, not on the image.

## Archetypes that were built

All at 1080x1350.

1. **Presenter and promise (dark).** Large cut-out of the presenter, headline with one word in a condensed heavy face ("Your seed phrase is the MASTER KEY."), three mint chips for the steps. Background navy black, accents gold, red, mint.
2. **Do-not list (light).** Presenter in a dark rounded window, headline, three white cards each with a red X ("Random websites", "Screenshots", "Fake support"), a closing line.
3. **Object and premium serif (dark, no person).** A drawn gold coin, a serif headline (Cormorant Garamond), three numbered lines in a clean sans (Manrope), a closing line in italic. Black, ivory and gold with a thin gold frame.
4. **Vintage print.** Aged paper texture, a drawn safe with halftone shading, a block headline ("12 WORDS. ONE SAFE.", Archivo Black), typewriter notes (Space Mono), a rust-red stamp.
5. **Bright metaphor.** Drawn clouds on blue, headline "NOT IN THE CLOUD.", a taped paper card with handwritten sample words (Caveat), one line under it.
6. **Offer card.** The number is the hero: amount or percent very large, the condition small, brand strip at the bottom.
7. **Proof card.** One approved testimonial or one true number, with the person's name and role, and the logo.

Archetypes 3 to 5 were made after the client asked for "just the subject and information with a premium font", then showed two posters by other designers and asked for "something like this". The answer was original designs in a similar spirit, not copies.

## Type

- Brand fonts first. One font system per brand.
- Headline at least 90 px on a 1080 px wide image. Nothing important under 32 px.
- One emphasised word per headline: a heavier face, a colour or a box.
- Check the image shrunk to 400 px wide. If the headline cannot be read, it is too small.

## Brand constants

Colours, logo, phone number and address look the same on every post of a brand. Creative ideas may change every day. The identity does not.

## Building

1. Write each artboard as an HTML page at the exact pixel size, with local fonts.
2. Render with headless Chrome at that window size (for example 1080 by 1350) to PNG.
3. Illustrations: draw them as SVG or in code. Convert SVG pieces with a renderer when needed.
4. People and products: cut out with a matting model from an upscaled still, restore the face, check the edges at full size.
5. Textures (paper, halftone, clouds): generate them in code. No stock, no third-party images.
6. Keep all artboards of a set on one canvas, so the set can be reviewed together.

## References

- Take the layout idea, the mood and the type contrast. Not the artwork, not the text.
- Reference posts with actors or TV and game characters are never copied. Make an original version in that style for the client's brand.
- Say what is and is not possible: no true 3D renders, and photo-to-illustration filters are not hand-drawn art.

## AI images

Use the client's real product and people. Generated images are for backgrounds and mood. Flag them (`00-system/generative-asset-prompts`).

## Checks

- [ ] One message, one action
- [ ] Brand strip identical to the brand kit
- [ ] Every number and offer confirmed
- [ ] Readable at 400 px wide
- [ ] Safe zone respected for 9:16
- [ ] File passes the placement validator

## Prompt for an AI designer

> Design a single image ad, 1080x1350, for [brand]. Message: "[one sentence]". Headline of at most 8 words with one emphasised word. One visual: [subject]. Support: [one line or three chips]. Use the brand colours [hex list], the fonts [names], the attached logo, and this strip unchanged on the bottom: [phone, address, handle]. Style: [archetype]. Make it original. If I attach references, take the idea and the mood, not the artwork or the text. Do not invent numbers or offers. Give me a PNG and tell me which text you wrote yourself.
