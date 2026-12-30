# TikTok

Checked on 25 Dec 2026. TikTok's auction in-feed page was read from a stored copy dated 11 Dec 2026, and that page says it was last updated in June 2026.

## In-feed video, non-Spark (a file you upload)

| Property | Value | Label |
|---|---|---|
| Vertical (recommended) | 9:16, 540x960 or larger | official |
| Horizontal | 16:9, 960x540 or larger | official |
| Square | 1:1, 640x640 or larger | official |
| File types | MP4, MOV, MPEG, 3GP, AVI | official |
| File size | 500 MB at most | official |
| Bit rate | 516 kbps or more | official |
| Length, auction ads | up to 10 minutes | official |
| Length, reservation ads and TopView | 5 to 60 s, 9 to 15 s recommended, bit rate 2,500 kbps or more | official |
| Ad caption | a fixed white font. No links, no @ symbols, no hashtags | official |
| Ad text length | up to 100 characters | secondary |
| Account name | one line, 20 characters at most (10 for Chinese, Japanese, Korean) | official |
| Profile photo | 98x98, square, JPG or PNG, under 50 KB, key element inside the central 66x66 | official |

TikTok's own pages give different length figures for different buying types. Another official page recommends 21 to 34 s for one advertiser group. House rule: produce for 9 to 34 s at 1080x1920.

## Spark Ads (boosting an existing post)

- The caption comes from the organic post. Four lines at most are shown.
- MP4 or MOV. No length restriction beyond what the post itself allowed.
- The post's own account is the identity.
- A Spark Ad is created from a post ID, not from an uploaded file.

## Safe zone

TikTok does not give one fixed set of margins. The safe area depends on the video's shape, the caption length and any add-on such as an anchor. TikTok publishes it as downloadable template files, with separate files for right-to-left languages and for ads with anchors.

Until those templates are loaded into `specs.json`, the pipeline uses a **house default**: keep the top 14 percent, the bottom 35 percent and 6 percent on each side clear, plus a column 15 percent wide on the right from 45 percent down, where the action buttons sit. Longer captions make the real safe area smaller, so keep ad text short.

## AI-generated content

- Ads with media that is completely AI-generated, or real media significantly changed by AI, must be disclosed.
- Ways to disclose: the AI-generated content disclaimer toggle in Ads Manager (for non-Spark TikTok ads), or a clear disclaimer, caption, watermark or sticker in the creative.
- TikTok says undisclosed AI-generated content gets the ad rejected or restricted.
- The disclaimer label shows at the bottom of the video for the whole ad.

## Other policy points

- No promised or exaggerated results.
- Comparisons need evidence or a clear disclaimer.
- No misuse of a person's identity.
- A standard text disclaimer of up to 90 characters can be added through Ads Manager instead of being baked into the creative.

## Creative notes (house practice)

- Native look: a person, a real place, plain captions.
- Sound on is the norm, so the first second of audio matters as much as the first frame.
- Put the hook text in the upper middle of the frame, clear of the top bar and the caption area.

## API notes

Upload the video and a cover image to the advertiser's creative library to get IDs, then create the ad in an ad group with identity, video ID, cover image ID, ad text and call to action. Create it paused. The Content Posting API is for organic posts and does not create ads. Details: `00-system/publishing-handoff`.

## Sources

- Auction in-feed ads (official): https://ads.tiktok.com/resources/help/article/tiktok-auction-in-feed-ads
- Reservation in-feed ads (official): https://ads.tiktok.com/help/article/tiktok-reservation-in-feed-ads-reach-frequency?lang=en
- Misleading and false content, including AI-generated content (official): https://ads.tiktok.com/resources/help/article/tiktok-ads-policy-misleading-and-false-content
- Ad disclaimers in Ads Manager (official): https://ads.tiktok.com/resources/help/article/about-ad-disclaimers-in-tiktok-ads-manager
- How to add disclaimers (official): https://ads.tiktok.com/resources/help/article/add-disclaimers-to-ads
- API for Business overview: https://ads.tiktok.com/help/article/marketing-api?lang=en
