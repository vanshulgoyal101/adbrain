---
name: ad-art-direction
description: "How to give each ad concept a deliberate, ownable look and sound: writing a look bible, choosing a visual language (handmade, collage, kinetic type, tactile 3D, native phone, cinematic, interface, documentary, game), composing for vertical screens, using colour, type and one bold choice, and keeping concepts in a set visually different. Use it after a concept is chosen and before any asset is generated or shot, or when work looks generic, glossy or like everyone else's."
---

# Art direction

The look is a set of decisions made once and held. Without them, every tool falls back to its average, and the average is what people call slop.

## The look bible

One page per concept, written before any asset exists. Template: `templates/look-bible.md`.

| Decision | Write down |
|---|---|
| World | where we are, what time, what it smells like. One sentence |
| Visual language | one from the list below, or a named mix of two |
| The bold choice | the one thing a viewer would describe to a friend |
| Palette | three colours and one accent, with roles. What is never used |
| Light | source, direction, hardness, colour. The same in every shot |
| Lens and camera | focal feel, distance, height, movement, how steady |
| Texture | grain, paper, dust, print, glass. What surface things sit on |
| Type | faces, weights, how words arrive, where they sit |
| Motion signature | how things enter and leave, one transition, one rhythm |
| Sound signature | voice, room, the two or three sounds that belong to this world, music |
| Brand codes | colour, shape, character, phrase or sound that appear in the first seconds |
| Never | three things this concept refuses |

Every prompt, every shot and every graphic is checked against this page.

## Visual languages

Pick one per concept. Mixing three reads as none.

| Language | Feels like | Use when | How to make it truthfully |
|---|---|---|---|
| Native phone | a person, a real room, daylight, small mistakes | TikTok, Reels, trust, testimonials | film it. Real people. Light captions |
| Handmade | drawing, paint, clay, paper, stop motion at 12 frames a second | warmth, craft, standing apart from AI gloss | make the pieces by hand or in code with real scanned textures. Never call it handmade if it is not |
| Collage | cut-outs, torn paper, halftone, tape, mixed photos and drawing | energy, culture, fashion, music | cut real photos, add paper edges and shadows, animate on twos |
| Kinetic type | words as the picture | a strong line, no footage, audio-led pieces | one or two faces, big scale changes, cuts on syllables |
| Tactile 3D | soft, weighty objects with real materials and one light | products, apps, abstract ideas | 2.5D in code or generated plates. Add surface, shadow, wear |
| Cinematic | a shot film: depth, motivated light, real grain | premium brands, story | shoot, or generate only what cannot be shot and finish it properly |
| Interface as stage | the product's own screens, enlarged, as characters | software, services | real screens, cropped tight, with cursor and hands |
| Documentary | real work, real place, real sound | B2B, makers, tours | available light, long lens details, natural audio |
| Game or retro | pixel, low-poly, arcade, old broadcast | younger audiences, explaining systems | built in code, with original art |
| Data as picture | a number that becomes a shape, a place, a queue | proof, savings, scale | real figures only, drawn at human scale |

Trend reports for 2026 and 2027 point the same way: imperfect and human motion, hand-drawn and handcrafted animation, mixed-media collage, kinetic type, tactile 3D, sound-led identity. They are a menu, not a mandate. A trend used without a reason is the next cliché.

## One bold choice

Every memorable ad has one thing done further than is comfortable: a single colour filling everything, a 30-second unbroken take, a ridiculous scale, total silence, one object for the whole film. Choose it and protect it. Three half-bold choices cancel out.

## Composing for a vertical phone screen

- One subject, large. If it reads at thumbnail size, it reads.
- Depth: something near, something far. Flat backdrops look generated.
- Faces in the upper middle. Hands and product in the centre. Text clear of the interface zones.
- Use the full height: a tall move, a drop, a rise, a stack.
- Leave something off-centre, cropped or leaning. Perfect symmetry reads as synthetic.
- First frame: highest contrast of the whole ad, with the brand's colour in it.

## Colour

- Three colours and an accent. The accent means one thing.
- Skin and product colours are sacred. Grade around them.
- A brand's own colour, used large and early, is a brand code worth more than a logo.
- Avoid the default looks: teal and orange, purple-blue gradient, grey-beige minimalism, unless the brand owns one.

## Type as image

- One display face with character, one quiet text face.
- Size carries meaning: the key word is three to five times the rest.
- Words arrive on the voice. A word that sits still for long gets ignored.
- Hand lettering, stamps, labels, tape and print marks add life when they fit the world.
- Check the script of the market (`localisation-and-markets`).

## Motion and sound signatures

- One entrance, one exit, one transition per concept. Variety comes from timing, not from a library of effects.
- Motion with weight: start slower, overshoot a little, settle. Real things do not move at constant speed.
- Animate on twos (12 new drawings a second) for handmade and collage looks.
- A sonic logo of two or three notes, and one "brand sound" from the product itself: a click, a pour, a zip, a swish.

More: `01-craft/motion-and-transitions`, `01-craft/sound-design`, `01-craft/finishing-and-texture`.

## Keeping a set different

Lay the look bibles of a set side by side. No two may share world, language, palette and format. If two do, one changes. Confirm with `scripts/variant_similarity.py` on the first renders.

## Honesty

- Do not imitate a named living artist, studio or another brand's campaign.
- Do not present AI-made work as hand-made.
- References show a direction. The work must not reproduce them.

## Sources for the trend notes

Trend roundups from motion design publishers read in December 2026, Adobe's 2026 Creative Trends report, and eMarketer's coverage of the "made by humans" campaigns: https://www.emarketer.com/content/made-by-humans--ads--claims--catches--coverage

The table of visual languages and the composition advice are craft judgement, not research findings.
