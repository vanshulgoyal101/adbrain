# AdBrain website

A static site. No build step is needed to host it: upload `index.html` and the `assets` folder.

## Files
- `index.html`: the whole page (markup, styles and script in one file).
- `assets/img`: logo (light and dark background versions), icons, and `brain.webp` (the brain character's body). The founder in the story is drawn in code, inside `build/build.py`.
- `assets/fonts`: Archivo (SIL Open Font License), self-hosted.
- `assets/ads`: for each example ad, a poster (`.webp`), a short muted loop for the row (`-loop.mp4`) and the full ad with sound for the player (`-full.mp4`).
- `assets/film`: the AdBrain motion graphics film that plays inside the phone at the top (540x960 web copy and its poster).
- `build/`: the source that `index.html` is generated from.
  - `style.css`, `app.js`: styles and script.
  - `build.py`: markup. Run `python3 build/build.py` to regenerate `index.html` after an edit.

## Things to change in one place
In `build/build.py`:
- `START`, `SIGNIN`, `LEGAL`: where the buttons and footer links go.
- `EYY`: the eyyditors.com link shown under the example ads and inside the player.
- `ADS`: which example ads appear in the row, and in what order.

The free trial offer, pricing steps, FAQ text and step text are plain HTML in the `PAGE` string in `build/build.py`. Plan prices are not on the page yet; add them in the pricing section when they are final.

## The film and the top of the page
The pieces around the phone (typed text, the brain thinking, the Live chip, the chat bubbles) follow the film's clock. The times are in `build/app.js` under "hero". If the film is replaced, update those times.

## The daily limit panel
It is a demo and sends nothing anywhere. Range and step are set on the `#limit` input in `build/build.py`.

## Example ads player
A click on an example ad opens it in a small player in the middle of the screen and plays the full ad with sound. It closes with the X, the Esc key or a click outside. The code is in `build/app.js` under "example ads open in a small player".
