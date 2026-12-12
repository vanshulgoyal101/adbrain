# 02. Reading a reference (reel, video or site)

The owner usually says "make it like this". The job is to pull out four things: the palette, the typeface, the layout patterns and the motion feel. Everything else in the reference (brand, words, product pictures) stays behind.

## Contents
1. Turn the video into pictures
2. Write down the layout patterns
3. Sample the palette
4. Identify the typeface
5. Note the motion
6. What came out of the AdBrain reference
7. What must not be copied

---

## 1. Turn the video into pictures

A reel cannot be read while it plays. Extract frames and look at them as a sheet.

```bash
mkdir ref && ffmpeg -v error -i reel.mp4 -vf "fps=1.5,scale=540:-2" ref/f_%02d.png      # about 30 frames for a 20 s reel
ffmpeg -v error -i reel.mp4 -vf "fps=1.5,scale=270:-2,tile=8x4" -frames:v 1 ref/sheet.png   # one contact sheet
```

Then cut a few full-size frames at the moments that show the most (hero, a section change, a card grid, the footer):

```bash
ffmpeg -v error -ss 3.2 -i reel.mp4 -frames:v 1 ref/big-0.png
```

For type, crop and enlarge the largest heading and one line of body text three or four times (`type-zoom.png`). Letter shapes cannot be judged at reel size.

If the reference is a live site, take full-page screenshots at desktop and phone widths instead, and read its CSS for colours and font names directly.

## 2. Write down the layout patterns

Go through the sheet and list patterns in words. This list is the design brief. For the AdBrain reference (a drinks brand site with scroll animation) the list was:

- A soft sky gradient hero with the product upright in the middle and a huge pale word behind it.
- Very wide, heavy headings with tight letter spacing, and one or two words in a light italic of the same family as the accent.
- Small uppercase labels with wide letter spacing above headings.
- A glass pill for the navigation in the middle of the header.
- Liquid wave edges between sections, as if one colour pours into the next.
- Sections alternate between cream, bright blue and white.
- Round, soft cards with large radii and long soft shadows.
- A small round badge with text running around it, slowly turning.
- A giant brand word at the very bottom of the footer.
- Motion is slow and springy: things rise, settle, float.

Each line maps to a part of the build: the huge word is `.hero-word`, the waves are `.wave`, the badge is `.ring`, the footer word is `.foot-word`.

## 3. Sample the palette

Sample flat areas of the big frames, not single pixels (video compression adds noise). Take the median of a small box:

```python
from PIL import Image
import numpy as np
im = np.asarray(Image.open('ref/big-0.png').convert('RGB'))
def med(x, y, r=12):
    box = im[y-r:y+r, x-r:x+r].reshape(-1, 3)
    return '#%02X%02X%02X' % tuple(int(v) for v in np.median(box, axis=0))
print(med(200, 300), med(900, 1200))
```

Sample: the lightest and darkest point of each gradient, the cream, the main brand colour, the darkest colour used for text, any accent. Then build the variable set (file 03):
- three stops for the hero gradient (light centre, mid, edge)
- one cream, one white, one very pale tint for small fills
- the main colour in three strengths (dark, base, light) so gradients and hover states have material
- one near-black for headings (never pure black), a softer colour for body text, a muted one for notes
- one accent for italic words and small labels

Colours that belong to the new brand and not to the reference (for AdBrain, the pink of the brain) are added as their own variables and used sparingly.

## 4. Identify the typeface

"Use the same font" means find the real family. The method that worked:

1. Describe the type from the zoomed crops: width (very extended), weight, shape of `a`, `g`, `t`, `R`, `&`, whether the italic is a true italic or a slant, how round the bowls are.
2. Make a list of candidates that are free to self-host. The list used here: Archivo, Bricolage Grotesque, DM Sans, Instrument Sans, Inter, Mona Sans, Onest, Outfit, Plus Jakarta Sans, Red Hat Display, Sora, Syne, Unbounded.
3. Fetch them as variable fonts from npm (works when only package registries are reachable):
   ```bash
   mkdir fontlab && cd fontlab && npm init -y && npm i @fontsource-variable/archivo @fontsource-variable/mona-sans ...
   ```
   Files are in `node_modules/@fontsource-variable/<name>/files/`. Names tell the axes: `-wght-` has weight only, `-wdth-` has weight and width, `-standard-` has the full set.
4. Write one HTML page that sets the same words as the reference heading in every candidate, at the same weight and width, with the same tight letter spacing. Screenshot it and put it beside the zoomed crop.
5. Compare the letters that differ most between families. Here the deciding letter was `&`: only Archivo's matched, and Archivo at 125% width with weight 700 matched the heading while its italic at weight 400 matched the accent words.

Result for AdBrain: **Archivo**, variable, with the width axis. Headings use `font-stretch:125%`, weight 700, letter spacing -0.055em. Accent words use italic, weight 400.

If no free family matches, say so, name the closest one, and show the comparison picture to the owner.

## 5. Note the motion

Watch the reel once more for motion only and write three things:
- how elements enter (rise and fade, pop with overshoot, slide)
- how sections change (pinned stage, wipe, wave)
- what keeps moving when idle (floating product, turning badge, blinking)

For AdBrain: entrances rise 26 px with a long ease, the story stage pins while steps change, the mascot bobs, the badge turns once every 22 s. The easing used almost everywhere is `cubic-bezier(.22,.8,.24,1)`.

## 6. What came out of the AdBrain reference

| From the reference | In the site |
|---|---|
| Sky gradient | `--sky-a #D6F1FE`, `--sky-b #8FD2F6`, `--sky-c #55B5EF` |
| Cream | `--milk #FBF6EE` |
| Bright blue | `--blue #0A7BDB`, darker `--blue-d #0566C4`, lighter `--blue-l #1D9BF0` |
| Navy | `--navy #06345C`, text ink `--ink #14263F` |
| Accent blue for italic words | `--accent #2D9CDB`, pale `--ice #BFE4FB` |
| Typeface | Archivo, wide for headings, true italic for accents |
| Wave dividers, giant pale word, pill navigation, turning badge, giant footer word | built as described in file 05 |

From the brand itself: pink `--pink #F49AAE` and `--pink-d #C2506D` (the brain), and green `--wa #1FB85A` for chat and "live" states.

## 7. What must not be copied

- The reference brand's name, logo, product pictures, illustrations or characters.
- Its sentences. Write new words for the new product.
- Its exact page, section for section. Use the patterns, then arrange the page around the new product's own story.
