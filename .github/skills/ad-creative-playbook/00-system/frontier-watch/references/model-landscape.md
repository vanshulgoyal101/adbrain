# AI model landscape

**As of 25 Dec 2026.** Built from two third-party roundups (dated 2 Dec and 21 Dec 2026), vendor documentation for a few items, and leaderboard reports. **None of these models was tested for this file.** Names, limits and prices change monthly. Treat every row as a lead to verify on the vendor's page, then run the test harness in `../SKILL.md`.

## What changed in 2026

- OpenAI's Sora was discontinued: the app and web product ended on 26 April 2026 and the API on 24 Sept 2026, with no direct replacement. Do not build on it.
- Video models now commonly accept many reference images, clips and audio files, produce sound with the picture, and offer editing of existing clips.
- Leaderboard leaders sit close together. The reports say the top places are within about 13 to 16 points, which means "a group of leaders", not a clear winner.

## Video generation

| Model | Reported strengths | Notes |
|---|---|---|
| Kling 4.0 (4.5 in preview) | clips up to about 45 s, strong motion | |
| Seedance 2.5 (2.6 candidate) | many references at once (reported up to 30 images, 10 videos, 10 audio), timestamp-level editing | also inside TikTok's Symphony tools in an earlier version |
| Alibaba Wan 3.0, HappyWan and HappyWan Prime | up to about 45 s, first and last frame, references, 4K and HDR on Prime | Wan has open releases |
| Sand.ai MAGI-2 | 1080p, 30 s, up to 20 reference items | led image-to-video in the 2 Dec report |
| MiniMax H3 (Hailuo 3.0) | text-to-video quality | |
| Utopai X | topped one text-to-video ranking | ranking disputed in the roundups |
| Google Gemini Omni 1.2 Flash, Veo 3.1 | clips up to about 15 s, editing by conversation, native sound | Google publishes official prompt guides. Omni API (checked 2027-01-02): about 0.023 US dollars per second at 360p, 0.07 at 720p, 0.10 at 1080p, with an invisible SynthID mark only. The Gemini app and Flow add a visible watermark in some regions and plans (India below the top plan), so use them for drafts only. The API isn't on the free tier. |
| Meta Muse Video 2 | 4 to 30 s, 720p, references, native sound, reported 0.08 US dollars per output second | |
| Runway Gen-4.5 and Aleph 2.0 | generation plus editing of existing footage | |
| Adobe Firefly Video | commercial-safety positioning | |
| PixVerse V7 | fast, stylised | |
| LTX-2.3, HunyuanVideo 1.5 | open models that can run on own hardware | check weight licences |
| HeyGen Avatar 6 | talking presenters | see the rules on synthetic performers |

## Image generation

| Model | Reported strengths |
|---|---|
| GPT Image 2 family (2.5, 2.6) | led a text-to-image ranking in December 2026. Strong text rendering and editing |
| Nano Banana 2 and 3 (Google) | editing and consistency from references. Nano Banana 3 API about 0.034 US dollars per 1K image (checked 2027-01-02) |
| FLUX.2 pro | photographic quality |
| Seedream | references, product consistency |
| Recraft V3 | design work, vector-like output, realistic skin texture reported by practitioners |

Differences that matter for ads: correct text, keeping a product or person the same across images, and editing a region without changing the rest.

## Voice

| Model | Notes |
|---|---|
| ElevenLabs Eleven v3 | expressive, 70 or more languages, audio tags for delivery, not for real-time use |
| ElevenLabs Multilingual v2, Flash v2.5 | steadier or faster options |
| Sarvam Bulbul | Indian languages |
| Kokoro, Chatterbox, F5-TTS (open) | run locally. See the toolbox file |

A real voice actor still beats a synthetic one for warmth. Research shows most younger adults reject synthetic voices in ads (`effectiveness-evidence`).

## Music and sound effects

| Tool | Notes |
|---|---|
| Eleven Music v2 | described by the vendor as trained on licensed data and cleared for commercial use on paid plans |
| ElevenLabs SFX v2 | generated sound effects |
| Suno | commercial use on paid plans. Label disputes were being settled through licensing deals in late 2025. No public API was reported in early 2026 |
| ACE-Step (open) | local music generation |

Read the licence for every plan before an ad goes out. Keep the receipt in the job folder.

## Platform-native tools

Meta Advantage+ creative, TikTok Symphony and Google's asset tools make backgrounds, resizes, dubbing, avatars and animations inside the ads managers, mostly free. Every advertiser has them. TikTok states that Symphony output is labelled as AI-generated.

## How to use this file

1. Pick two or three candidates per need from the tables.
2. Verify limits, price, licence and people rules on the vendor's page.
3. Run the harness. Record the date.
4. Route shots by type to the model that scored best on that type.
5. Re-check monthly.

## Sources

- https://www.buildfastwithai.com (roundup dated 21 Dec 2026)
- https://fliki.ai (roundup dated 2 Dec 2026)
- https://deepmind.google/models/veo/prompt-guide/
- https://docs.cloud.google.com/vertex-ai/generative-ai/docs/video/video-gen-prompt-guide
- https://ads.tiktok.com/business/en/blog/tiktok-symphony-ai-creative-suite
- ElevenLabs documentation for its voice, sound effect and music models
