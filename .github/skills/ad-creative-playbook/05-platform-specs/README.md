# Platform specs

Placement limits for the ad platforms, in two forms:

- `specs.json`: the machine-readable source that the scripts read
- `meta.md`, `tiktok.md`, `other-platforms.md`: the same facts with context and sources

**Checked on 25 Dec 2026.** These figures change. Treat every number here as "true on the check date".

## Confidence labels

| Label | Meaning |
|---|---|
| official | read from the platform's own page on the check date |
| secondary | from third-party guides that quote the platform, because the platform's page could not be read directly. Sources disagree on some figures |
| house | this playbook's own working default. Not a platform rule |

A pipeline should show the label next to any limit it enforces, and treat `secondary` and `house` limits as warnings to review, not as proof.

## The safe default for one vertical video

If one 9:16 file must serve every vertical placement:

| Property | Value |
|---|---|
| Size | 1080x1920 (larger is fine: Meta's guide recommends 1440x2560) |
| Frame rate | constant, 30 fps |
| Codec | H.264, `yuv420p`, AAC audio, MP4 |
| Length | 9 to 34 s |
| File size | under 500 MB (TikTok's limit is the smallest) |
| Text and logos | inside the area that keeps the top 14 percent, the bottom 35 percent and 6 percent on each side clear, and stays off the lower right button column |
| Captions | burned in, since many views are silent |

## Refresh procedure

Run it monthly, and at once after any spec rejection.

1. Open each source page listed in the three files. Use the platform's own pages first.
2. Compare each figure with `specs.json`. Change what differs.
3. Where the platform page cannot be read, find two independent recent guides. If they disagree, keep the stricter value and say so in `notes`.
4. Set `confidence` for each placement to what the source really is.
5. Update `checked_on`.
6. Run `scripts/validate_export.py` on one known-good file per placement.
7. Note the change in the playbook's change log, and tell whoever runs the uploader.

## Pages to read

| Platform | Page |
|---|---|
| Meta | Meta Ads Guide: https://en-gb.facebook.com/business/ads-guide/update (one page per format and placement) |
| Meta policy | https://transparency.meta.com/policies/ad-standards/ |
| TikTok | Auction in-feed ads: https://ads.tiktok.com/resources/help/article/tiktok-auction-in-feed-ads |
| TikTok | Reservation in-feed ads: https://ads.tiktok.com/help/article/tiktok-reservation-in-feed-ads-reach-frequency?lang=en |
| TikTok policy | https://ads.tiktok.com/resources/help/article/tiktok-ads-policy-misleading-and-false-content |
| YouTube | Shorts ads guide: https://support.google.com/google-ads/answer/16041697 and video ad specs: https://support.google.com/google-ads/answer/13547298 |
| Spotify | Audio ad specs: https://ads.spotify.com/en-CA/ad-experiences/audio-ads-specs |

## Regional differences

The figures here come from the platforms' global or English-language pages. Ad products, policies, labels and even availability differ by country. Before producing for a new market, confirm that the platform and the ad format are offered there, and read the policy page for that market. `specs.json` holds one global entry per placement. If a market needs different limits, add a placement with a market suffix, for example `meta_reels_video_eu`.

## Not covered yet

Snapchat, Pinterest, LinkedIn ads, X, Meta Audience Network, YouTube in-stream and Meta right column have no verified entry. Before producing for any of them, read that platform's own spec page and add a placement to `specs.json` with these fields: `kind`, `aspect`, `recommended_px`, `min_px`, `formats`, `max_file_mb`, `duration_s`, `safe_zone_pct`, `text`, `source_url`, `confidence`.
