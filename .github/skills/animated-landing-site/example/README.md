# Example: the AdBrain site, as delivered

This folder is the working source of the site that the reference files describe. Use it as the starting point for a new site or as the place to look up exact code.

## What is here

| Path | What it is |
|---|---|
| `site/build/build.py` | The page's markup and constants. Running it writes `site/index.html`. |
| `site/build/style.css` | All styles. Starts with fonts and variables, then one block per section, then phone rules, then the player. |
| `site/build/app.js` | All behaviour in one function: header and story, entrances, hero film sync, demo panel, example row, player, menu, bottom button. |
| `site/assets/fonts` | Archivo variable fonts (SIL Open Font License). |
| `site/assets/img` | Logo for light and dark pages, favicon, app icon, mascot body. |
| `site/README.md` | The short guide that ships inside the delivered zip. |
| `film/film.py` | Writes `film.html`: the 19.8 second film as a web page. |
| `film/render.py` | Films `film.html` into mp4 chunks. Notes at the end show how to join them. |
| `tools/serve.py` | Local server with Range support, for testing anything that seeks in video. |
| `tools/check.py` | Browser checks: 11 sizes, phone behaviour, player, reduced motion, no scripts. |
| `tools/encode_ads.sh` | Makes poster, 5 second loop and full clip for each video in a list. |
| `tools/logo_cutout.py` | The logo cut-out used on this job. Thresholds and one box are specific to that logo. |

## What is not here

Videos and posters (`site/assets/ads/*`, `site/assets/film/*`). They are large and belong to the job. The page builds and runs without them and shows empty media boxes. The complete site with all media is the delivered zip.

The media the page expects:
- for each id in `ADS` in `build.py`: `assets/ads/<id>.webp`, `assets/ads/<id>-loop.mp4`, `assets/ads/<id>-full.mp4`
- `assets/film/adbrain-film.mp4` and `assets/film/adbrain-film-poster.webp`

## Run it

```bash
cd site
python3 build/build.py                              # writes index.html
python3 ../tools/serve.py . 8795 &                  # http://127.0.0.1:8795
python3 ../tools/check.py http://127.0.0.1:8795/index.html shots
```

Film (needs the media above for the ad cards):

```bash
cd film
ln -s ../site/assets assets                         # the film page loads fonts and pictures from the site
python3 film.py                                     # writes film.html
python3 -m http.server 8794 --bind 127.0.0.1 &      # open http://127.0.0.1:8794/film.html#play to watch
python3 render.py                                   # films all six chunks into chunks/
```

## Requirements

Python 3, Playwright for Python with Chrome installed (`pip install playwright`, Chrome on the machine), ffmpeg, and for the logo tool Pillow, numpy and OpenCV.
