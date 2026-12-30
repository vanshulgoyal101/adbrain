# Other platforms

Checked on 25 Dec 2026.

## YouTube Shorts ads (Google Ads)

| Property | Value | Label |
|---|---|---|
| Shape | vertical assets are recommended for Shorts ads | official |
| Size | 1080x1920 recommended for vertical (1920x1080 horizontal, 1080x1080 square) | official |
| Length, action-oriented ads | 10 to 30 s | official |
| Length, Video Reach campaigns | 6 to 60 s | official |
| Length, other campaign types (Video Action, App, Performance Max) | 10 to 60 s | official |
| Hosting | the video is hosted on YouTube and Google Ads points to it | official |
| AI | Google asks advertisers to label assets that are AI edited or created, in the creative or with the AI label setting in its ad tools | official |
| Safe zone | Google publishes a safe zone picture for vertical ads. `specs.json` holds a house default until its figures are entered | house |

If only a horizontal video exists, Google can generate vertical versions, but a purpose-built vertical cut is better.

Sources: https://support.google.com/google-ads/answer/16041697 and https://support.google.com/google-ads/answer/13547298

## Spotify audio ads

| Property | Value | Label |
|---|---|---|
| Length | 30 s at most for standard audio ads. 60 s long-form only in some markets through direct buys | official |
| File | MP3, OGG or WAV. Programmatic needs OGG. Direct orders need MP3 | official |
| Sample rate | 44.1 kHz | official |
| Bit rate | 192 kbps minimum, 320 kbps maximum | official |
| Loudness | -16 LUFS, plus or minus 1.5 | official |
| True peak | -2.0 dBTP limit, stated for podcast ads | official |
| Channels | stereo | official |
| File size | 50 MB for music ads, 1 MB for podcast ads | official |
| Script | Spotify suggests no more than about 65 words for 30 s, and about 100 words for 60 s | official |
| Companion image | square, 600x600 or larger | secondary |
| Click URL | one HTTPS destination | official |

Spotify reviews pre-produced spots before launch.

Sources: https://ads.spotify.com/en-CA/ad-experiences/audio-ads-specs , https://ads.spotify.com/en-IN/ad-experiences/audio-ads-specs , https://ads.spotify.com/en-GB/ad-specs/podcast-ad-specs/

## LinkedIn banners (organic, not ads)

Sizes used on a real job: profile banner 1584x396, company page banner 1128x191. Keep the bottom left clear. Label: house. Check the current sizes before a new job.

## Not verified

Snapchat, Pinterest, LinkedIn ads, X, Meta Audience Network, YouTube in-stream. For each, read the platform's own spec page and add an entry to `specs.json` before producing. Until then, the safe vertical default in `README.md` is the best starting point for any full-screen vertical placement, and it must be validated against the platform's page before upload.
