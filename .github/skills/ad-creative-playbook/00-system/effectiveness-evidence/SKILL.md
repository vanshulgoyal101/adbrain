---
name: ad-effectiveness-evidence
description: "Digest of what platform guidance, academic papers and industry research say makes ads work in late 2026, including the evidence on AI-generated ads, with the source, date and confidence of every claim and what each one changes in production. Use it when deciding how to open an ad, how many concepts to make, whether and how to use AI-generated people or scenes, what a good hook rate is, or when someone asks why a rule in this playbook exists."
---

# Effectiveness evidence

Checked on 25 Dec 2026. Each row says where a claim comes from. **Official** means the platform's own page. **Study** means a paper or a named research report. **Secondary** means a third party quoting someone else. **Practitioner** means an agency or tool vendor's own data or view. Treat secondary and practitioner rows as leads, not facts.

## 1. The first seconds

| Finding | Source | So we do this |
|---|---|---|
| Introduce the proposition in the first 3 seconds, put the hook inside the first 6 | TikTok creative best practices, official, page dated June 2025 | Brand or product is seen or said by 3 s. The hook does not wait for a logo sting |
| 90 percent of ad recall impact happens in the first six seconds | TikTok Creative Codes, official | The first 6 s carry the message alone |
| About half of the impact on recall and awareness happens in the first 2 seconds | TikTok creative tips article, official, 2022 | Frame 1 is designed, not found |
| Show a human face, and say and show the brand, in the first five seconds. Tight framing, fast start, bright high-contrast pictures | Google, YouTube ABCDs and its own playbook, official | Open on a face or a striking object, close framed |
| Ads that follow the ABCDs: about 30 percent lift in short-term sales likelihood and 17 percent in long-term brand contribution | Google with Kantar, 2021, 11,000 ads, study | Audit every video against Attention, Branding, Connection, Direction |
| "Chasing three seconds of fame" is over. Build stories, characters and creators that people follow for months | TikTok Next 2027 forecast, official, 10 Dec 2026 | A hook wins the view. A recurring world wins the brand. Plan series, not one-offs |

## 2. Emotion and brand

| Finding | Source | So we do this |
|---|---|---|
| Ads with more "right-brain" features (a clear sense of place, characters with agency, a story unfolding) did almost twice as well as ads full of "left-brain" features (words intruding, abstracted body parts or products, repetition) | System1 with Pinterest, study | Put people in a place, doing something, with something at stake. Do not fill the frame with text and floating products |
| Above-average positive emotion: about 20 percent more recall lift and six times the lift in intent to act | System1 with Pinterest, study | Aim for a feeling: amusement, relief, surprise, pride. Not a list |
| Showing the product on screen: 65 percent more brand affinity and 25 percent more recall | TikTok Creative Codes, official | The real product is on screen in the body, in use |
| Brand early, often and richly, with many kinds of brand element | YouTube ABCDs, official | Use colour, sound, shape, character and phrase, not only a logo |
| Use text overlays and captions, at about 5 to 10 words a second | TikTok, official | Captions always. Keep them short enough to read |
| 88 percent of TikTok users say sound is vital to the experience | TikTok Creative Codes, official | Sound is designed, never an afterthought |

## 3. Creative diversity

| Finding | Source | So we do this |
|---|---|---|
| Creative diversification is now Meta's main lever for finding the right audience. Meta's stated guidance is to diversify creative, test and let the system optimise | Meta statements quoted by Jon Loomer and Marketing Brew, secondary quoting official | Make different ideas, not small changes of one idea |
| Different means different personas, different angles (problem and answer, testimonial, demo), different formats (static, video, carousel) | Meta guidance as quoted, secondary | Each concept names its persona, angle and format |
| Use 3 to 5 clearly different creatives per ad group, and refresh when delivery declines | TikTok, official | Ship sets of 3 to 5 distinct concepts |
| Look-alike ads are grouped and treated as one. A script or hook change alone is not enough. A new person, place, light, angle or format is | Agency article, practitioner. Not confirmed by Meta | Run `scripts/variant_similarity.py` on every set. Treat SAME pairs as one ad |
| Ad sets that mix 9:16 video, 4:5 video and a static showed about 9 percent lower cost per result. A 9:16 video with sound showed about 34 percent lower cost than an image in Reels | Figures attributed to Meta in one third-party post, secondary. Not confirmed on a Meta page | Deliver each concept in three shapes, with sound |

## 4. AI-generated ads: what the evidence says

The evidence points two ways, and both matter.

**Performance can be as good or better, when it does not look like AI.**

| Finding | Source |
|---|---|
| Across 4,633 matched pairs of ads on Taboola (369 million impressions), AI-made images showed no click disadvantage on average, and did better than human-made ones when the image did not look AI-made | "AI in Disguise", Marketing Science, study |
| In experiments, ads created entirely by generative AI raised click-through by up to 19 percent over expert-made ads. Using AI to modify a human design gave no gain | Ghose and co-authors, NYU Stern, working paper, study |
| An AI system that optimised predicted performance and brand fit together reached 0.98 percent click-through, against 0.65 percent for a professional designer and 0.78 percent for an AI tuned for looks alone. The lead held 18 months later | Daviet and Nishimura, Marketing Science, study, 2026 |
| Human and AI teams wrote better ad text, all-human teams made better images, and AI output lacked the variety humans bring | Ju and Aral, field experiment with about 5 million impressions, study |

**Trust and feeling suffer when people see or suspect AI.**

| Finding | Source |
|---|---|
| Only 45 percent of Gen Z and Millennial consumers feel positive about AI-made ads. 82 percent of ad executives think they do | IAB with Sonata Insights, Oct 2025 to Jan 2026, study |
| 13 percent of consumers trust ads made entirely by AI, 48 percent when humans and AI make them together | Smartly, study, secondary report |
| 43 percent of North American consumers say low-quality or uncanny AI ads would hurt their view of the brand | DoubleVerify 2026, study, secondary report |
| 73 percent of Gen Z adults find synthetic people and voices unacceptable | Bentley University with Gallup, quoted by eMarketer |
| Human-made ads scored 14 percent higher on short-term sales and 17 percent higher on long-term brand effect | Ipsos with Syracuse University, quoted by eMarketer |
| AI is accepted when it is the point of the idea and rejected when it looks like a shortcut or is used to fake emotion | Choi and Magee, Journal of Interactive Advertising, study |
| McDonald's Netherlands and Valentino pulled AI-made campaigns after backlash. Coca-Cola went back to real families after two AI holiday films | News reports, 2025 to 2026 |

**What this means for us**

1. AI stays backstage: ideas, versions, backgrounds, compositing, sound, finishing. People, faces, voices and emotional moments are real wherever possible.
2. If a generated shot is used, it must not read as AI. That is a craft bar (`01-craft/finishing-and-texture`) and a gate (`creative-quality-gate`).
3. Never use AI to manufacture emotion: no generated crying child, no fake customer.
4. Optimise for results and brand fit together, never for prettiness alone.
5. Never claim "made by humans" for work AI helped make. One exposed claim costs more than honest AI use.
6. Disclose where the platform or the law asks (`compliance-and-rights`).

## 5. Benchmarks

| Measure | Figure | Source |
|---|---|---|
| Hook rate on Meta (3-second plays divided by impressions) | average 25.4 percent in the first half of 2026 across 88,329 sales video ads. No industry averaged above 29 | Billo, practitioner data with a stated method |
| A good hook rate | about 30 percent or more | practitioner |
| A good hold rate (ThruPlays divided by 3-second plays) | about 25 percent. No published average with a stated sample was found | practitioner |
| Share of creatives that become winners | around 5 percent | practitioner, citing Motion's 2026 benchmarks |

TikTok counts a view at 2 seconds and Meta at 3, so never compare rates across platforms. A strong hook with weak sales means the body or the offer failed. Judge ads on business results first.

## Sources

Links are given only where the exact address was confirmed. Others are named so they can be searched.

- TikTok creative best practices (official): https://ads.tiktok.com/resources/help/article/creative-best-practices
- TikTok Creative Codes (official): https://ads.tiktok.com/business/en-CA/blog/creative-best-practices-top-performing-ads
- TikTok Creative Center article on creative tips, 2022 (official)
- TikTok Next 2027 (official): https://ads.tiktok.com/business/en-GB/next
- YouTube ABCDs (official): https://support.google.com/google-ads/answer/14783551 and https://business.google.com/us/think/search-and-video/youtube-marketing-success-playbook/
- System1 with Pinterest: https://business.pinterest.com/insights/emotion-and-digital-ad-effectiveness
- Meta creative diversification, as reported: https://www.jonloomer.com/meta-andromeda-creative-diversification/ and https://www.marketingbrew.com/stories/meta-ad-creative-diversification-best-practices-advertiser-approach
- Andromeda practitioner article: https://clutch.co/resources/meta-andromeda-update-2026
- "AI in Disguise", Marketing Science: https://doi.org/10.1287/mksc.2025.0547
- Ghose and co-authors, NYU Stern: SSRN paper 5638311
- Daviet and Nishimura, "Leveraging Generative AI to Create Visual Content in Digital Advertising", Marketing Science, 2026
- Ju and Aral: https://arxiv.org/abs/2503.18238
- Choi and Magee, university release: https://olemiss.edu/news/2026/08/ole-miss-study-explores-why-some-ai-ads-fail-while-others-succeed/index.html
- Consumer reaction figures (IAB with Sonata, Smartly, DoubleVerify, Bentley with Gallup, Ipsos with Syracuse), as reported by: https://www.emarketer.com/content/made-by-humans--ads--claims--catches--coverage , https://www.thedrum.com/industry-insight/the-trust-paradox-why-consumers-distrust-ai-in-ads-but-trust-it-to-shop and https://www.mheducation.com/highered/blog/2026/05/ai-slop-backfires-in-ads
- Hook rate data: https://billo.app/blog/hook-rate/ and https://taylorsicard.com/blog/meta-ads-creative-benchmarks-2026

Not read in full: the papers and reports behind the releases and summaries above. Most consumer survey figures here reached us through trade press, not the original reports. Read the original before quoting a figure to a client.
