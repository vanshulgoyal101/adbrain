# 08. Media: fonts, logo, mascot, video

Prepare media before layout. File sizes and shapes decide the layout, not the other way round.

## Contents
1. Fonts
2. Logo: two cut-outs, favicon, app icon
3. Mascot image
4. Example videos: choose, then make three files each
5. The film in the hero
6. Rules for every image and video tag
7. Weight of the finished site
8. Rights and honesty

---

## 1. Fonts

**Source.** Variable fonts from npm, which works even where only package registries can be reached:

```bash
npm i @fontsource-variable/archivo
ls node_modules/@fontsource-variable/archivo/files/
#   archivo-latin-wdth-normal.woff2   (90 KB)   weight 100 to 900 and width 62% to 125%
#   archivo-latin-wdth-italic.woff2   (102 KB)
```

Take the `latin` subset with the axes that are needed (`wdth` here, because headings use the wide cut). Copy the two files to `assets/fonts/`. Licence: SIL Open Font License; say so in the README.

**CSS.**

```css
@font-face{font-family:"Archivo";src:url(assets/fonts/archivo-latin-wdth-normal.woff2) format("woff2");
  font-weight:100 900;font-stretch:62% 125%;font-style:normal;font-display:swap;
  unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
/* and the same for the italic file with font-style:italic */
```

- Declare the ranges of both axes (`font-weight:100 900; font-stretch:62% 125%`), otherwise `font-stretch:125%` in headings does nothing.
- `font-display:swap` shows text at once in a system font and swaps when the file arrives.
- Preload both files in the head (file 04).
- The `unicode-range` is the one fontsource ships for the latin subset. A character outside it falls back to a system font. If the page needs one such character (a currency sign, for example), cut a tiny extra font file that holds only that character (`pyftsubset` from fonttools can do it) and add a third `@font-face` with `unicode-range` set to that code point. When the character is no longer used, delete the file and the rule. This was done for the rupee sign and removed when the site moved to dollars.
- Check which characters the page uses: arrows (`↑`), the copyright sign, middle dots, minus sign. All of these are in the latin range above.

## 2. Logo: two cut-outs, favicon, app icon

The header sits over light and dark sections, so the logo is needed in two versions with a transparent background:
- `logo-on-light.png`: letters that were white become ink navy (`rgb(20,38,63)`).
- `logo-on-dark.png`: the logo as designed for dark backgrounds.

Both are the same size (935×390 in the example) and are shown at 108×45 in the header, so they stay sharp on high-density screens.

Logos often arrive as a flat picture on a black or white background. `example/tools/logo_cutout.py` shows the method used for a logo on black:

1. **Find the background.** Label connected dark areas (`cv2.connectedComponentsWithStats` on pixels darker than 48). The area that touches the corner pixel is the outer background.
2. **Find the holes inside letters.** For each other dark area, look at the ring of pixels around it. If more than 80% of the ring is white, it is the enclosed inside of a white letter (the counter of "b" or "a"): make it transparent, so the page colour shows through. If the ring is mostly the brand colour, it is a dark letter printed on the mark: keep it.
3. **Soft edges.** For a few pixels around transparent areas, set alpha from brightness and un-premultiply the colour, so edges are smooth on any background and have no dark fringe.
4. **Crop** to the visible box with 6px padding and save the dark-page version.
5. **Recolour for light pages.** Pixels that are near white and have low saturation are blended toward navy with a soft weight. Save the light-page version.
6. **Icon.** Crop the mark without the wordmark, centre it on a transparent square, save 180×180 (`icon-180.png`) and 64×64 (`favicon.png`).
7. **Preview** the result on the four page colours (sky, cream, blue, navy) in one picture and look at it before using it.

Owner requests that came up and how they were handled:
- "Make the insides of b and a transparent": step 2.
- "The round cut between d and b looks odd, complete it": the letter had a curved bite where it overlapped the mark. The script fills that small box of dark pixels with the letter colour before the other steps. The box coordinates are specific to that picture.

The colour thresholds and the box in the script fit one logo. For another logo, print the list of dark areas with their boxes (the script prints them), decide which is which, and adjust.

Never redraw or restyle a logo beyond what the owner asked.

## 3. Mascot image

`assets/img/brain.webp`: 600×570, transparent, 13 KB. A flat drawing of the brain from the logo (cloud shape, network lines and dots) without a face. The face is added as live SVG so it can blink (file 06).

Why an image and not SVG paths: the shape has many curves and appears four times; one small image keeps the page markup short. Why WebP: transparency at a fraction of PNG's size.

## 4. Example videos

### Choose

1. Give every source video a short id (`pupwise`, `neckreset-ugc`). The id is used in file names and in the `ADS` list.
2. Make a contact sheet of each video to pick moments without watching everything:
   ```bash
   ffmpeg -v error -i src.mp4 -vf "fps=1,scale=180:-2,tile=10x4" -frames:v 1 sheets/ID.jpg
   ```
3. For each video choose and write down in `picks.txt` (`id|file|loop start|loop length|poster time`):
   - a **5 second stretch** for the silent loop: a clear face or product, a readable caption, movement, no hard cut in the middle, no black frames
   - a **poster moment** inside or right after that stretch
4. Order the list so neighbours differ: a face, then a product, then b-roll. Put the strongest first.

### Make three files per video

`example/tools/encode_ads.sh picks.txt <source folder> assets/ads` does all of it.

| File | Use | Shape | Encode | Typical size |
|---|---|---|---|---|
| `ID.webp` | poster in the row, card in the scene, panel picture | 540×960 | one frame, WebP quality about 78 | 15 to 80 KB |
| `ID-loop.mp4` | silent loop in the row | 360×640, 24 fps, 5.0 s, no audio | H.264, crf about 30, `yuv420p`, `+faststart` | 100 to 300 KB |
| `ID-full.mp4` | the player | 540×960, original length, with sound | H.264 crf 27, AAC 96k, `+faststart` | 3 to 6 MB for 25 to 70 s |

Reasons:
- Loops are tiny on purpose. Up to ten play in a row, on phones two at once, and they are only about 200px wide on screen. 360×640 is plenty.
- `-an` on loops: a muted track still costs bytes and can block autoplay.
- `-pix_fmt yuv420p` and H.264: plays everywhere, including Safari.
- `-movflags +faststart` moves the index to the front so playback starts before the download ends.
- Full clips are 540×960 because the player is at most 380px wide. Larger would waste data.
- Write to a temporary name and rename only when ffmpeg succeeds. An interrupted encode can leave a short file that still plays.

Long encodes can be started in the background, but verify afterwards that every expected output exists before building on them.

## 5. The film in the hero

- `assets/film/<name>.mp4`: 540×960, 30 fps, 19.8 s, no audio, H.264 crf 25 preset slow, about 820 KB.
- `assets/film/<name>-poster.webp`: one frame from the middle of the film (9.2 s in the example, a moment that explains the product even as a still), 540×960, about 44 KB.
- The 720×1280 master is kept in the film source folder and shipped in the zip.

How it is made: file 09.

## 6. Rules for every image and video tag

- `<img>`: always `width` and `height` (the intrinsic size), a real `alt` or `alt=""` for decoration, `loading="lazy" decoding="async"` below the first screen.
- Hero video: `<video muted playsinline loop preload="metadata" poster="…">`. `muted` and `playsinline` are both required for autoplay on phones.
- Row loops: created by the script only when visible (file 07). In the HTML each tile only has its poster and a `data-v` attribute with the loop path.
- Player video: `<video playsinline controls preload="none">`, source set on open.
- Use `object-fit:cover` inside a box with a fixed `aspect-ratio:9/16`, so different sources line up.
- Formats: WebP for pictures, PNG only for the logo, MP4 (H.264) for video.

## 7. Weight of the finished site

| Part | Size |
|---|---|
| `index.html` (markup, CSS, JS) | 92 KB |
| Two font files | 192 KB |
| Logo ×2, icons, mascot | about 145 KB |
| Film and poster | 865 KB |
| Ten posters | about 420 KB |
| Ten loops | about 1.7 MB (loaded only as tiles come into view) |
| Ten full clips | about 39 MB (each loaded only when opened) |

First screen: under 1.5 MB including the film. The delivered zip is 47 MB because it carries every full clip.

## 8. Rights and honesty

- Show only work the owner may show. Ask when unsure, and list it as an open question until answered.
- Label example work as examples ("Example ads").
- Credit who made the work, with a link, when the owner asks for it. Keep the credit small.
- Do not place another company's promotional videos on this brand's site even if they sit in the same folder. Two of the studio's own promo ads were left out of the product site for that reason.
- Do not download and embed photos of real public figures.
