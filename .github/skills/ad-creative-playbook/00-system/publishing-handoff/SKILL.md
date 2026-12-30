---
name: ad-publishing-handoff
description: "How to package finished ads for upload to Meta, TikTok, YouTube and Spotify: the export matrix, the manifest, the copy fields, the cover frame, and notes on the ads APIs. Use it when files are about to leave the pipeline, when wiring an uploader to an ads platform, or when an upload was rejected and the cause must be found."
---

# Publishing handoff

The pipeline hands over a folder, not a file: one export per placement, the copy fields, and a manifest that tells the uploader everything it needs. Ads are created paused. A person switches them on.

## Export matrix

| Placement key (`specs.json`) | File | Notes |
|---|---|---|
| `meta_reels_video`, `meta_stories_video` | 9:16 MP4, 1080x1920 or larger | text inside top 14, bottom 35, sides 6 percent |
| `meta_feed_video` | 4:5 MP4, 1080x1350 or larger | re-laid out, not cropped |
| `meta_feed_image`, `meta_square_image` | 4:5 or 1:1 JPG or PNG | 1080 wide or more |
| `tiktok_infeed_video` | 9:16 MP4 | 500 MB at most, check bitrate |
| `youtube_shorts_video` | 9:16 MP4, 1080x1920 | hosted on the client's YouTube channel |
| `spotify_audio` | MP3, OGG or WAV, 44.1 kHz stereo | -16 LUFS, 30 s at most, plus a square companion image |

House encoding for video: H.264 High, `yuv420p`, CRF 17 (CRF 12 when the client asks for a higher bitrate), constant frame rate, AAC 48 kHz stereo at 192 to 256 kbps, MP4 with `+faststart`. One Instagram-safe export ran at about 6.7 Mbps for 1080x1920 at 30 fps.

Run `scripts/validate_export.py FILE --placement KEY` on every file. A fail stops the handoff.

## The manifest

`templates/ad-manifest.json` is the contract with the uploader. One manifest per ad concept, listing every file.

Key fields:

- `ad_id`, `client`, `campaign`, `version`, `created`
- `files[]`: path, placement key, size, duration, checksum, validator result
- `copy`: primary text, headline, description, ad text, call to action, landing URL, with variants
- `cover`: time or file of the cover frame
- `flags`: `ai_generated` per media type, `special_ad_category`, `contains_real_people`, `music_rights`
- `claims[]` with status
- `approvals`: who approved the script, the cut and the publish, with dates
- `platform_ids`: filled by the uploader after creation

## Cover frame

- Pick a frame that carries the hook text or the logo, not frame 0. One promo film opens on an empty sky, so the cover was taken from the logo scene.
- Keep cover text inside the safe zone and inside the centre square, since profile grids crop to square or 4:5.
- For a website hero, a poster frame from the middle of the film that explains the product as a still (9.2 s on one film) worked better than the first frame.

## Meta: what the uploader does

Objects, in order: campaign, ad set, ad creative, ad.

1. Create the campaign with its objective and its special ad category. The category field is required even when the answer is none.
2. Create the ad set: budget, schedule, audience, placements.
3. Upload media. Videos go to the ad account's `advideos` edge on the video host, in one request when small, or as a chunked session (start, transfer, finish) when large. Images go to `adimages`.
4. Create the ad creative with the media ID, the Page that acts as the ad's identity, the copy fields and the call to action.
5. Create the ad with the creative and the ad set, with status `PAUSED`.
6. Store every returned ID in the manifest.

Notes:

- Use the current Marketing API version from Meta's changelog. Versions expire, so the version is configuration, not code.
- The app needs ads management and Page permissions, and the user must be able to create content on the ad account.
- Meta can apply automatic creative changes (Advantage+ creative features such as image animation or video filters). Decide per client whether to opt in, and record the choice. A carefully graded brand film should usually opt out.
- When uploading by hand in the Instagram app, turn on "Upload at highest quality", or the app lowers the quality.

## TikTok: what the uploader does

1. Upload the video (and a cover image) to the advertiser's creative library through the Marketing API. The API returns asset IDs. Ad creation needs IDs, not file URLs.
2. Create the campaign and ad group.
3. Create the ad with the video ID, cover image ID, identity, ad text and call to action. Create it paused or disabled.
4. If any media is AI-generated or significantly AI-edited, set the AI-generated content disclaimer.
5. Spark Ads use an existing organic post instead of an uploaded file. The organic post's own caption is shown.

The Content Posting API is a different product. It posts organic videos to a user's profile and does not create ads.

## YouTube and Spotify

- YouTube video ads are videos on the client's channel that Google Ads points to. The handoff is the file plus title, description, and the AI label choice.
- Spotify audio ads are uploaded in Spotify Ads Manager with the audio file, a square companion image, an advertiser name and a short tagline (check the current character caps), a call to action and one HTTPS click URL.

## Tracking

Add campaign parameters to the landing URL in the manifest, built from the naming fields: source, medium, campaign, content (`ad_id` plus variant). Never put personal data in a URL.

## Pre-upload checklist

- [ ] Every file passes `validate_export.py` for its placement
- [ ] Safe zones checked with `safe_zone_overlay.py` on the hook frame, a caption frame and the end card
- [ ] Loudness measured, and a person has listened
- [ ] Copy fields inside limits, call to action matches the button
- [ ] Landing page shows the same offer and price as the ad
- [ ] Special ad category set
- [ ] AI label set where media is AI-generated
- [ ] Music rights recorded
- [ ] Client approval of script and cut recorded
- [ ] Ads created paused

## When an upload or review fails

1. Read the platform's reason. Do not guess.
2. Spec reason (size, ratio, length, bitrate): fix the export, and refresh `specs.json` if the limit there was wrong.
3. Policy reason: go to `compliance-and-rights`, fix the creative or the copy, raise the version number.
4. Never resubmit the same file unchanged, and never rename a rejected file to look new.
5. Write the cause and the fix into the edit notes.

## Sources (checked 25 Dec 2026)

- Meta Marketing API, ad videos: https://developers.facebook.com/docs/marketing-api/reference/ad-account/advideos
- Meta Marketing API, video ads guide: https://developers.facebook.com/documentation/ads-commerce/marketing-api/guides/videoads
- Meta Marketing API overview and changelog pointer: https://developers.facebook.com/docs/marketing-api
- TikTok API for Business overview: https://ads.tiktok.com/help/article/marketing-api?lang=en
- TikTok Content Posting API (organic posts only): https://developers.tiktok.com/doc/content-posting-api-get-started-upload-content/
- Spotify audio ad specs: https://ads.spotify.com/en-CA/ad-experiences/audio-ads-specs
