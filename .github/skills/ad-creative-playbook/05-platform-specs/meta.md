# Meta (Facebook and Instagram)

Checked on 25 Dec 2026. Labels: official, secondary, house (see `README.md`).

## Placements

| Placement | Ratio | Size | File | Limit | Label |
|---|---|---|---|---|---|
| Feed image (Instagram) | 4:5. Accepted from 4:5 to 1.91:1 | recommended 1440x1800, minimum width 500 px | JPG or PNG | 30 MB, ratio tolerance 1 percent | official |
| Feed image, square | 1:1 | 1080x1080 or larger | JPG or PNG | 30 MB | secondary |
| Feed video | 4:5 (or 1:1) | 1440x1800 recommended | MP4 or MOV | 4 GB, 1 s to 241 min | secondary |
| Reels video | 9:16 | 1440x2560 recommended, 1080x1920 widely used | MP4 or MOV | 4 GB | secondary |
| Stories video and image | 9:16 | 1440x2560 recommended | MP4, MOV, JPG, PNG | 4 GB video, 30 MB image | secondary |
| Carousel | 1:1 or 4:5, the same on every card | 1080x1080 or larger | image or video | 2 to 10 cards | secondary |

House production sizes: 1080x1920 for 9:16, 1080x1350 for 4:5, 1080x1080 for 1:1. Use the larger recommended sizes when the render budget allows.

## Safe zones for 9:16

| Placement | Top | Bottom | Sides | Label |
|---|---|---|---|---|
| Reels | 14 percent | 35 percent | 6 percent each | secondary, quoting Meta's Ads Guide |
| Stories | 14 percent | 20 percent | 6 percent each | secondary |

Design to the Reels zone and the file fits Stories too. Ads Manager has a safe zone guardrail that shows the zone over the creative. Turn it on when uploading by hand.

## Text

| Field | Working limit | Label |
|---|---|---|
| Primary text | 125 characters | official for Instagram feed images |
| Headline | 40 characters | official for Instagram feed images |
| Hashtags | 30 at most | official |
| Carousel card headline and description | guides disagree (headline 32 to 45, description 18 to 30) | secondary: keep card headlines under 32 and descriptions under 18 |

Longer primary text is accepted but gets cut on screen. Put the message in the first 125 characters.

## Video notes

- Constant frame rate. H.264 with AAC in MP4 or MOV.
- Captions and sound are both recommended by Meta.
- Guides report that files should not carry edit lists or unusual container boxes. Export with standard settings and `+faststart`. If an upload is refused for this reason, re-export with ffmpeg's `-use_editlist 0`.
- Sources disagree on a maximum length for Reels ads. Short performs. House range: 9 to 34 s.
- Some sources still mention reduced delivery for images with a lot of text. Keep on-image text short and let the copy fields carry the message.

## Policy points that affect creatives

- **Personal attributes.** Ads must not assert or imply the viewer's personal attributes, or knowledge of their finances.
- **Unrealistic outcomes.** No results in a set time, no cures, no misleading business models.
- **Special Ad Categories.** Housing, employment, and financial products and services (which includes credit) must be declared on the campaign. So must social issue, election and political ads, which also need authorisation and a "Paid for by" disclaimer.
- **AI-made media.** Since 1 June 2026 Meta detects ad media made or edited with third-party AI tools and shows an "AI info" label under "About this ad". Ordinary advertisers do not have to do anything. Advertisers of social issue, election or political ads must disclose AI-made or AI-edited media themselves.

Details and wording examples: `00-system/compliance-and-rights`.

## API notes

Campaign (with special ad category), ad set, ad creative, ad. Videos upload to the ad account's `advideos` edge on the video host, images to `adimages`. Create ads paused. Use the current API version from Meta's changelog. Details: `00-system/publishing-handoff`.

## Sources

- Instagram feed image specs (official): https://en-gb.facebook.com/business/ads-guide/update/image/instagram-feed
- Meta Ads Guide index: https://en-gb.facebook.com/business/ads-guide/update
- Aspect ratios and the 9:16 safe zone (secondary): https://adsuploader.com/blog/meta-ads-aspect-ratios
- Feed, video and carousel figures (secondary): https://buffer.com/resources/facebook-ad-specs
- Stories and Reels figures (secondary): https://strikesocial.com/blog/meta-ad-specs/
- Advertising Standards: https://transparency.meta.com/policies/ad-standards/
- Personal attributes: https://transparency.meta.com/policies/ad-standards/objectionable-content/privacy-violations-personal-attributes/
- Unrealistic outcomes: https://transparency.meta.com/policies/ad-standards/deceptive-content/unrealistic-outcomes
- Special Ad Categories: https://developers.facebook.com/docs/marketing-api/audiences/special-ad-category
- AI transparency for ads: https://about.fb.com/news/2025/02/gen-ai-transparency-metas-ads-products/
- Ad videos in the Marketing API: https://developers.facebook.com/docs/marketing-api/reference/ad-account/advideos
