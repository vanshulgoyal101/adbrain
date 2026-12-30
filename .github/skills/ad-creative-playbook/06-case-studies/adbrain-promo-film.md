# AdBrain: promo film for a website and for social

A tool that makes and runs ads for small businesses. A looping motion graphics film that plays inside a phone in the website's hero, later exported for Instagram with music. December 2026.

## Outputs

| Version | Spec |
|---|---|
| Website master | 720x1280, 30 fps, 19.8 s, silent, loops with no jump |
| Website copy | 540x960, CRF 25, preset slow, no audio, about 820 KB, plus a WebP poster from 9.2 s |
| Social | 1080x1920, 30 fps, about 19 s, H.264 at about 6.7 Mbps, AAC 48 kHz, about 16 MB |

The social version was filmed again at 1080x1920, not scaled up. Its last 0.8 s (the return to the empty first background) was trimmed, so it ends on the logo scene. The cover for Instagram is the logo scene, since the first frame is an empty sky.

## Style

Taken from a reference reel of a consumer brand site: its colours were sampled and its wide bold headings matched with Archivo. Backgrounds alternate between sky blue, cream, blue and navy. A wave shape rides the top edge of each incoming scene. A pink brain mascot comes from the client's logo.

## Timeline

Six scenes of 3.3 s (the first 3.0 s), then a 0.8 s return.

| Time | Background | What appears | Big words |
|---|---|---|---|
| 0 to 3.0 | sky | a pale giant word, a chip, three worry bubbles at 0.25, 0.7, 1.15 s, leaving upward at 2.35 s | "Ads feel hard?" at 1.7 s |
| 3.0 to 6.3 | cream | "Step 1", an input bar and a button at 3.7 and 3.85 s, a sentence typing from 3.95 to 5.05 s, a cursor pressing at 5.42 s | "Tell us about your business." |
| 6.3 to 9.6 | blue | "Step 2", the mascot at 6.8 s, a ring filling from 7.0 s, three ad cards at 7.5, 7.65, 7.8 s | "3 ads. 1 minute." at 8.2 s |
| 9.6 to 12.9 | cream | "Step 3", the chosen ad at 10.25 s, a control panel at 10.4 s, a slider at 10.7 s, a switch pressed at about 11.8 s, a tick at 12.0 s | "You approve." |
| 12.9 to 16.2 | blue | "Step 4", a phone with the ad at 13.4 s, a LIVE pill at 13.8 s, four platform chips from 13.9 to 14.26 s, chat bubbles at 14.55, 14.95, 15.35 s | "Customers on WhatsApp." at 14.15 s |
| 16.2 to 19.02 | navy | stars, the logo at 16.8 s, the headline at 17.2 s, the offer pill at 17.6 s | the site's headline |
| 19.02 to 19.8 | sky | the first background slides back | |

## Build

- One web page. Every motion is a CSS animation with an absolute start time. A `seek(t)` function draws any frame.
- Scene slide: 0.78 s with `cubic-bezier(.72,0,.16,1)`. Old content drifts up 170 px at the same moment.
- Entrances: pop 0.72 s with overshoot, rise 0.85 s over 80 px, fade 0.5 s. Idle float of 9 px over 3.3 s.
- Filmed in six chunks of 99 frames. About 7 s per chunk at 720x1280 on two cores. Joined without re-encoding.
- A change to the offer text on the last scene needs one chunk and about a quarter of a minute.

## Music (social version)

Original, electronic, 145 BPM. A 3 s build, then the drop, a big hit on the logo. A beat on every scene change. Small sounds on typing, the button, the three ad cards, the tick, LIVE and each chat message. Made in code, so there is no claim risk. The music was also sent alone as a WAV.

## Messaging changes that touched the film

- The headline changed from "paste your link" to "You build the business. We bring the customers." The film's scene 2 and last scene changed with it.
- Platforms named grew from two to four. The chips in scene 5 changed.
- The offer wording changed after the client said the first version read like a charge.

Every such change is made in the film and on the page in the same round.

## Open questions carried with the job

Plan prices after the trial; whether ad spend is separate from the trial credit; which currency the amounts are in; whether all four platforms are really supported; permission to show client work in example ads; the refund policy.

## Lessons

- A fixed scene length makes chunks, music and changes simple.
- Render the social version at its own size.
- Trim the loop tail for social and choose the cover by hand.
- Tell the client the music was not judged by ear, and offer other styles.
- On Instagram, turn on "Upload at highest quality".
