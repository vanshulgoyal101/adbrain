# 04. Build pipeline

## Contents
1. Why one file and no framework
2. Folder layout
3. How `build.py` is organised
4. Rules for writing markup inside Python strings
5. Head of the document
6. Quick checks after every build
7. The README that ships with the site

---

## 1. Why one file and no framework

- The owner uploads two things to any host: `index.html` and `assets/`. Nothing to install, nothing to break.
- Styles and script are inlined, so the first paint needs one request plus fonts.
- There are no outside requests at all (no CDN, no font service, no analytics). The page works offline and is private.
- The source stays readable: one CSS file, one JS file, one Python file with the markup.

The price is that `index.html` is generated. Never edit `index.html` by hand; edit the sources and rebuild.

## 2. Folder layout

```
site/
  index.html                  generated
  README.md                   short guide for whoever hosts or edits the site
  build/
    build.py                  markup and constants; writes ../index.html
    style.css                 all styles
    app.js                    all behaviour, one IIFE
    build.v5.py, style.v5.css …   backups, one set per round (not shipped)
  assets/
    fonts/                    two woff2 files
    img/                      logo-on-light.png, logo-on-dark.png, favicon.png (64), icon-180.png, brain.webp
    ads/                      <id>.webp, <id>-loop.mp4, <id>-full.mp4 for each example video
    film/                     film mp4 (540x960) and its poster
film/                         separate folder: film.py, render.py, chunks/, assets -> ../site/assets (link)
```

All paths in the page are relative (`assets/...`), so the folder can be served from any directory or opened from a zip.

## 3. How `build.py` is organised

Top to bottom:

1. **Constants.** Output path, destination links (`START`, `SIGNIN`, `LEGAL`, `EYY`). Every button and footer link reads these, so a link changes in one place.
2. **Icons.** Small SVG strings: `ARROW`, `LINK`, `PENCIL`, `CHAT`, `EXT`, and the star path `STAR`.
3. **Helpers that return markup.**
   - `brain_inner(uid)` returns the inside of the mascot SVG (one picture plus live eyes, cheeks and mouth). `brain(uid, cls)` wraps it in an `<svg class="mascot …">`. The film reads `brain_inner` from this file so the mascot is identical in both.
   - `card(n, x, ad)` returns one ad card of the story scene at horizontal position `x`.
   - `WAVE(colour)` returns a wave divider filled with the next section's colour.
4. **`SCENE`**: the whole story illustration as one SVG string (file 06).
5. **`ADS`**: the ordered list of media ids. `TILES` is built from it with a comprehension, so adding an ad is adding one id.
6. **`PAGE`**: the document, an f-string with two plain markers, `@@CSS@@` and `@@JS@@`.
7. **Assembly.**
   ```python
   html = PAGE.replace('@@CSS@@', (HERE / 'style.css').read_text()).replace('@@JS@@', (HERE / 'app.js').read_text())
   OUT.write_text(html)
   ```

CSS and JS are inserted by `replace`, not by the f-string, so their braces need no escaping and the files stay normal CSS and JS that editors and linters understand.

Run: `python3 build/build.py` prints the output path and size (about 92 KB for the example).

## 4. Rules for writing markup inside Python strings

- `PAGE` and `SCENE` are f-strings. A literal brace must be doubled (`{{`, `}}`). The markup has almost none, which is one reason CSS and JS live outside.
- `$` and `%` are safe. Curly quotes are avoided.
- Keep one section comment before each section: `<!-- 5. PRICING -->`. Patch scripts use them as cut markers.
- Give every element that the script touches an `id`, and every repeated thing a class. The script never searches by text.
- Keep class names short and tied to the section: `p-` panel, `ph-` phone, `lb-` link bar, `pr-` pricing, `o-` owner (the character), `v-` viewer, `h-` hero floats.
- Do not reuse a constant's name for something else. Python will not warn, and the build fails far from the cause.
- Text is written directly in the markup. There is no translation layer or data file; for a one-page site that would only add distance between the words and their layout.

## 5. Head of the document

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Brand: the promise in a few words</title>
<meta name="description" content="Two or three sentences a search result can show.">
<meta name="theme-color" content="#8FD2F6">                      <!-- the hero colour: phone browser bars match the page -->
<meta property="og:type" content="website">
<meta property="og:title" content="…">
<meta property="og:description" content="…">
<link rel="icon" type="image/png" href="assets/img/favicon.png">
<link rel="apple-touch-icon" href="assets/img/icon-180.png">
<link rel="preload" href="assets/fonts/archivo-latin-wdth-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/archivo-latin-wdth-italic.woff2" as="font" type="font/woff2" crossorigin>
<style>@@CSS@@</style>
</head>
```

- Both font files are preloaded because the first screen uses both (bold heading and italic accent). `crossorigin` is required on font preloads even for same-origin files.
- No `viewport-fit=cover` and no `maximum-scale`: visitors must be able to zoom.
- The body starts with a skip link: `<a class="skip" href="#main">Skip to content</a>`.
- The script goes at the end of `<body>` in one `<script>` tag.
- Keep description, og tags and visible claims in step. When the offer changes, these change too.

## 6. Quick checks after every build

Run these before opening a browser. They take a second and catch most slips.

```bash
python3 build/build.py
# 1. the inlined script still parses
node -e "const h=require('fs').readFileSync('index.html','utf8');const m=[...h.matchAll(/<script>([\s\S]*?)<\/script>/g)];new Function(m[m.length-1][1]);console.log('script parses')"
```

```python
# 2. words: no em dash, no en dash, no contractions (house style), and a search for words that should be gone
import re, os
h = open('index.html').read()
body = re.sub(r'<style>.*?</style>|<script>.*?</script>', '', h, flags=re.S)
text = re.sub(r'<[^>]+>', ' ', body)
print('em dash', chr(0x2014) in text, 'en dash', chr(0x2013) in text)
print('contractions', re.findall(r"\b\w+['’](?:t|re|ll|ve|d|m|s)\b", text)[:8])
for word in ['₹', '999', 'Meta']:          # things removed in an earlier round must stay removed
    print(word, word in text)
# 3. every file the page points at exists
refs = set(re.findall(r'(?:src|href|poster|data-v)="(assets/[^"]+)"', h)) | set(re.findall(r'url\((assets/[^)]+)\)', h))
print('missing', [r for r in refs if not os.path.exists(r)])
# 4. how often a key word appears where repetition would look odd
i, j = body.index('id="pricing"'), body.index('id="faq"')
print('"free" in pricing:', len(re.findall(r'\bfree\b', re.sub(r'<[^>]+>', ' ', body[i:j]), flags=re.I)))
```

Files that the script builds a path for (for example `assets/ads/<id>-full.mp4`) are not found by check 3. Check them with a loop over the ids.

## 7. The README that ships with the site

A short file for the person who hosts or edits the site later. It says:
- that the site is static and what to upload
- what each folder holds
- which constants to change for links and media order
- where the words live
- which timings in the script follow the film
- that demo parts send nothing anywhere

See `example/site/README.md`. Keep it under one screen.
