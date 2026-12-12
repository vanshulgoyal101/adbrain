---
name: animated-landing-site
description: Build a premium, animated, single-page marketing website from scratch the way the AdBrain site was built - a reference reel or site turned into colours and fonts, a phone in the hero that plays a custom motion graphics film, a pinned scroll story acted out by a rigged SVG character, a row of video ads that open in a small player, clear pricing, and a phone layout that is tested at eleven screen sizes. Use this skill whenever someone asks for a landing page, product website, agency site, "a website like this reel/reference", a scroll-animation site, a site that explains a product visually, a hero video or motion graphics film for a site, or asks to make an existing page smoother, more mobile friendly or more premium - even if they do not say "landing page".
---

# Animated landing site

This skill records, in full, how the AdBrain marketing site was designed, built, tested and delivered. Someone who reads these files can build the same kind of site from zero for any brand.

The result is one static `index.html` plus an `assets` folder. No framework, no build tools on the server, no outside requests. It opens from any static host.

## What the finished site contains

1. Fixed header: logo, glass pill navigation, one action. Its colours follow the section under it.
2. Hero: the promise in one headline, one input-like action, and a phone that plays a 9:16 motion graphics film made for the site. Pieces around the phone (typed text, a thinking mascot, a Live chip, chat bubbles) follow the film's clock.
3. Control section: one interactive object (a demo panel with a slider and a switch) and three short labels.
4. Story: the section pins to the screen and four steps play as the visitor scrolls. A rigged SVG character acts out each step.
5. Example work: an endless moving row of short silent video loops on desktop, a swipe row on phones. A click opens the full video with sound in a small player.
6. Pricing: one highlighted offer and three plain steps.
7. FAQ, closing card, footer with a giant wordmark.
8. Phone extras: slide-down menu, bottom action button, larger touch targets, lighter effects.

## Principles that shaped every decision

Keep these in mind before reading the details. Each one came from a real correction during the job.

- **Show, do not tell.** Each section has one picture that explains it and very little text. If a section needs a paragraph to make sense, redesign the picture.
- **One system.** Colours, fonts, radii, shadows and motion come from one small set of variables. Nothing is styled ad hoc. This is what makes the page read as premium.
- **The reference gives the look, not the content.** Take palette, type and layout rhythm from the reference. Never take its words, brand or pictures.
- **Honest content.** No invented prices, numbers, reviews or results. Demo parts say they are demos. Example work is labelled and credited. If the owner has not given a number, the page does not show one.
- **First glance test.** Read every headline and price as a stranger would in one second. "CA$500" in big type read as a charge, so it became "Free trial worth CA$500" with "You pay $0".
- **Phones first in testing.** Every change is checked at eleven screen sizes with a script before it is called done. Looking at screenshots is part of the check.
- **The page must work with scripts off and with reduced motion.** The HTML ships in its finished state; scripts add motion on top.
- **Small, safe edits.** Source files are changed with patch scripts that fail loudly when the text they expect is missing, and every round starts with a dated backup.

## Workflow

Follow the steps in order. Each step names the reference file that has the details.

| Step | What to do | Read |
|---|---|---|
| 1 | Take the brief. Collect logo, reference, facts, links, media. Ask only for what blocks the build. | `references/01-workflow.md` |
| 2 | Analyse the reference: frames, layout patterns, palette, font. | `references/02-reference-analysis.md` |
| 3 | Fix the design system: variables, type scale, shapes, motion. | `references/03-design-system.md` |
| 4 | Set up the folder and the build script. | `references/04-build-pipeline.md` |
| 5 | Prepare media: fonts, logo cut-outs, mascot, video posters, loops and full clips. | `references/08-media.md` |
| 6 | Build the page section by section. | `references/05-page-sections.md` |
| 7 | Build the scroll story and the character. | `references/06-story-and-characters.md` |
| 8 | Write the script behaviours. | `references/07-javascript.md` |
| 9 | Make the hero film and tie the page to its clock. | `references/09-motion-film.md` |
| 10 | Write and check the words. | `references/11-copy-and-honesty.md` |
| 11 | Make it smooth and phone friendly. | `references/10-mobile-performance-a11y.md` |
| 12 | Test in a real browser at all sizes. | `references/12-testing.md` |
| 13 | Publish a preview, build the zip, report. | `references/13-publish-and-deliver.md` |
| Any time | Check the list of mistakes already made once. | `references/14-lessons.md` |

Read `01-workflow.md` and `03-design-system.md` in full before writing any code. Read the others when the step arrives.

## The example

`example/` holds the complete, working source of the AdBrain site as delivered. Treat it as the reference implementation: when a reference file describes a part, the exact code is there.

```
example/
  site/
    build/build.py      markup as Python strings, writes ../index.html
    build/style.css     all styles (523 lines)
    build/app.js        all behaviour (202 lines)
    assets/fonts        Archivo variable fonts (normal and italic, with width axis)
    assets/img          logo for light and dark pages, icons, mascot body
    README.md           the short guide that ships inside the delivered zip
  film/
    film.py             writes film.html, the 19.8 s motion graphics film as a web page
    render.py           films film.html frame by frame into mp4 chunks
  tools/
    serve.py            local server that supports video seeking
    check.py            browser checks at 11 sizes, phone behaviour, player, reduced motion
    encode_ads.sh       makes poster, loop and full clip for each video
    logo_cutout.py      example of turning a logo on black into transparent PNGs
```

Video and photo files are not bundled, because they are large and belong to the job. `build.py` still runs without them; the page then shows empty media boxes. To see the page complete, use the delivered site zip.

To run the example:

```bash
cd example/site && python3 build/build.py          # writes index.html
python3 ../tools/serve.py . 8795 &                 # serve it
python3 ../tools/check.py http://127.0.0.1:8795/index.html shots
```

## Starting a new site from this one

1. Copy `example/site` to a new folder. Keep `style.css` and `app.js` whole at first.
2. Change the variables at the top of `style.css` to the new palette and font (see `03-design-system.md`, "Changing the brand").
3. Replace the constants at the top of `build.py` (links, list of media ids).
4. Rewrite the `PAGE` text section by section. Keep the class names so the styles and scripts keep working.
5. Redraw the story scene for the new product (see `06-story-and-characters.md`).
6. Make the new film (see `09-motion-film.md`) and update the five sync times in `app.js`.
7. Run the checks, look at the screenshots, fix, repeat.

## Tools needed

Python 3 with Pillow, numpy and OpenCV (logo work); Playwright for Python with an installed Chrome; ffmpeg; Node (only to syntax-check the script); npm (to fetch fonts from `@fontsource-variable/*`). None of these are needed on the server that hosts the site.
