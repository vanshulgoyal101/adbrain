---
name: ad-compliance-and-rights
description: "Working checklist for ad platform policy, claims, AI-generated content labels, music rights and people's likeness. Use it before creative work starts and again before upload, whenever an ad makes a claim, shows a person, uses AI-generated media, uses music, or belongs to a sensitive category such as finance, housing, jobs, health or politics."
---

# Compliance and rights

This is a working summary for a production pipeline. It is not legal advice, and the platform's own policy page always wins. Sources and the check date are at the end. Policies change: recheck them on the same schedule as the specs.

Run this list twice: at pre-check (stage 2) and before upload (stage 11).

## 1. Category

Decide the category first. It changes what is allowed and how the campaign must be set up.

| Category | What to do |
|---|---|
| Housing, employment, financial products and services (includes credit) | On Meta these are Special Ad Categories. The campaign must declare the category, and targeting options are restricted. Declare it in the manifest so the upload sets it |
| Social issues, elections, politics | Needs advertiser authorisation and a "Paid for by" disclaimer on Meta. Rules differ by country and such ads cannot run in some regions. Route to a person. Do not automate |
| Health, medicines, weight loss, supplements | Strict claim rules on every platform. Route to a person |
| Alcohol, gambling, dating, crypto, weapons, tobacco | Restricted or prohibited depending on country and platform. Route to a person |
| Everything else | Continue with the list below |

Every campaign created through Meta's Marketing API has to state its special ad category, or state that it has none.

## 2. Claims

| Rule | Example from a real job |
|---|---|
| Every factual claim has evidence in the brief | A subsidy amount matched the government's published scheme, so it stayed |
| A claim with no evidence is removed or flagged, never sharpened | "The subsidy is about to end" had no official source. It was shown as a question and the risk of rejection was reported to the client |
| No promised result, no result in a set time, no cure | Meta's unrealistic outcomes policy and TikTok's misleading content policy both cover this |
| Prices, discounts, warranties and loan terms are confirmed in writing | "30 year warranty", "10 percent off" and loan lines were all listed as needing confirmation |
| Comparisons need evidence or a clear disclaimer | TikTok says this in its policy |
| Testimonials are real and approved | Three founder quotes went on a site only after the client confirmed approval |
| No invented statistics | Charts and counters show only numbers the client supplied |

## 3. Personal attributes (Meta)

Meta does not allow ad content that asserts or implies personal attributes of the viewer, or knowledge of their finances. Write about the product and the situation, not about the viewer.

| Avoid | Write instead |
|---|---|
| "Struggling with debt?" | "A loan plan with a fixed monthly payment" |
| "Are you diabetic?" | "Sugar-free snacks, tested by a lab" |
| "Tired of being overweight?" | "A 20 minute workout that needs one rope" |

## 4. AI-generated and edited media

Carry an `ai_generated` flag on every asset and sum it in the manifest.

| Platform | What applies on the check date |
|---|---|
| TikTok | Ads with media that is fully AI-generated, or real media significantly changed by AI, must be disclosed: turn on the AI-generated content disclaimer in Ads Manager, or add a clear label, caption, watermark or sticker in the creative. Undisclosed AI content gets the ad rejected or restricted |
| Meta | Since 1 June 2026 Meta detects ad media made or edited with third-party AI tools and shows an "AI info" label under "About this ad". No advertiser action is required for ordinary ads. For social issue, election or political ads the advertiser must disclose AI-made or AI-edited media |
| YouTube and Google Ads | Google asks advertisers to label assets that are AI edited or created, in the creative or with the AI label setting. Election ads with altered or synthetic content need the disclosure box ticked. Third-party guides report that marking is required for certain AI assets in the EU, India and New York, and that a "How this ad was made" panel was added in July 2026. Confirm on Google's policy page |

House rule: when `ai_generated` is true, set the platform's label where one exists. Do not strip provenance marks or metadata from generated media. Colour grading, audio mixing and caption writing with AI help are not what these labels are about. A generated presenter, a generated scene and a cloned or synthetic voice are.

### Laws that sit above the platforms

Checked on 25 Dec 2026 from regulator pages and law-firm notes. Not legal advice. Have a lawyer confirm for each market.

| Rule | Where | What it asks |
|---|---|---|
| EU AI Act, Article 50 | European Union, applies from 2 Aug 2026 | Generation tools must mark output as AI-made in a machine-readable way. Whoever publishes a deepfake (content that resembles real people, objects, places or events and could pass as authentic) must disclose it |
| FTC rule on reviews and testimonials, 16 CFR 465 | United States, in force since 21 Oct 2024 | Bans reviews and testimonials from people who do not exist or did not use the product, and names AI-generated ones. Civil penalties apply per violation |
| FTC Endorsement Guides | United States | A virtual or computer-generated influencer must not be passed off as a real person with real experience. Paid connections are disclosed |
| Synthetic performer law, General Business Law 396-b | New York, in force since 9 June 2026 | An ad that knowingly includes a digitally created human-like performer must say so conspicuously. It covers performers made without generative AI too. Audio-only ads and pure translation of a real performer are outside it. Law firms note it can reach any ad a New Yorker can see |
| Similar state laws | Pennsylvania (reported in force 21 Dec 2026), California (reported from 1 Jan 2027) | Disclosure when AI simulates a human performer in ads. Reported by one law firm. Confirm before relying on it |

House rules that follow:

1. Default to no synthetic people. Use real people with releases.
2. If a synthetic person or voice is used, set `synthetic_person` or `synthetic_voice` in the manifest, add a clear on-screen notice for the whole time the person appears, and turn on each platform's AI label.
3. Never present a synthetic person as a customer, employee, expert or user. That is a fake testimonial whatever the label says.
4. Never claim "made by humans" or "no AI" for work AI helped make.
5. Keep provenance marks and Content Credentials on generated files.

### Who owns AI-made work

The United States Copyright Office's 2025 report says output made only from prompts is not protected by copyright. Work where a person made the expressive choices, arranged or changed the material, or used AI as a tool inside their own work can qualify. Other countries differ.

In practice: the more of an ad is designed, shot, edited and written by people, the stronger the client's ownership. Record the human contribution in the edit notes. Tell clients plainly that fully generated images or clips may be free for others to copy.

## 5. People

- A real person appears only with consent on file: the presenter, staff, customers.
- An AI presenter built from someone's photo needs that person's consent.
- No celebrity likeness, no lookalikes, no voice clones of real people.
- Children appear only with a guardian's consent, and never in sensitive categories.
- Customer names and site names stay off screen unless approved. On a lab tour, two customer site names were left out and a window title was cropped because it showed a site name.
- Internal tool names are cropped from screen recordings.
- B-roll of people the client did not film (other creators' lesson clips, stock) needs a licence or permission. Record it per clip.

## 6. Music and sound

- Use original music made for the ad, a track the client owns or has licensed, or the platform's own commercial library.
- Never use a chart song, a film score or a trending sound in a paid ad without a licence.
- Music made in code or by a generator is recorded as such, with the spec used.
- If a source video already has music under the voice, separate voice and music, cut the voice, and lay the music back as one continuous piece. Tell the client this was done.

## 7. References and other brands

- A reference sets structure, pace, type style and motion. It never supplies artwork, text, characters or faces.
- When a client asked for exact copies of other brands' posts with actors and TV characters, the answer was original versions in a similar spirit.
- Do not place another company's promotional video on a client's page, even when the files sit in the same folder.
- Do not download and embed photos of public figures.

## 8. Platform text rules that cause rejections

- TikTok non-Spark ad captions cannot carry links, @ symbols or hashtags.
- Keep the landing page consistent with the ad: same offer, same price.
- The call to action in the creative matches the button.

## 9. Markets

Rules differ by country: which categories are allowed, what a claim needs, how AI media must be labelled, whether political ads can run at all. The examples in this file come from the platforms' global pages. For each target market, the client or their counsel clears claims and category, and the decision is recorded in the brief's market block. See `localisation-and-markets`, section 7.

## Compliance block for the brief

```json
"compliance": {
  "category": "none | housing | employment | financial_products_services | issues_elections_politics | health | restricted_other",
  "claims": [{"text": "", "evidence": "", "status": "confirmed | unverified | removed"}],
  "ai_generated": {"video": false, "image": false, "voice": false, "music": false},
  "people": [{"who": "", "consent": "yes | no | not needed"}],
  "music_rights": "original | client_owned | licensed | platform_library",
  "third_party_assets": [{"asset": "", "licence": ""}],
  "needs_human_review": false,
  "notes": ""
}
```

If `needs_human_review` is true or any claim is `unverified`, stop at the brief gate.

## Sources (checked 25 Dec 2026)

- Meta Advertising Standards: https://transparency.meta.com/policies/ad-standards/
- Meta, privacy violations and personal attributes: https://transparency.meta.com/policies/ad-standards/objectionable-content/privacy-violations-personal-attributes/
- Meta, unrealistic outcomes: https://transparency.meta.com/policies/ad-standards/deceptive-content/unrealistic-outcomes
- Meta, Special Ad Categories in the Marketing API: https://developers.facebook.com/docs/marketing-api/audiences/special-ad-category
- Meta, ads about social issues, elections or politics: https://transparency.meta.com/policies/ad-standards/SIEP-advertising/SIEP/
- Meta, generative AI transparency for ads: https://about.fb.com/news/2025/02/gen-ai-transparency-metas-ads-products/
- Third-party summaries of AI ad disclosure rules across platforms (they agree that ordinary Meta ads need no advertiser disclosure): https://terrads.com/blog/meta-ai-disclosure-rules and https://adtestbench.com/guides/ai-ad-disclosure-rules/
- FTC final rule on fake reviews and testimonials: https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials
- New York synthetic performer law, law-firm notes: https://www.cooley.com/news/insight/2026/2026-01-29-new-york-enacts-synthetic-performer-disclosure-law-for-advertisements-including-those-using-generative-ai and https://www.hunton.com/privacy-and-information-security-law/new-york-enacts-law-regulating-the-use-of-ai-generated-synthetic-performers-in-advertising
- Pennsylvania and California laws, as reported: https://www.morganlewis.com/pubs/2026/12/digitally-created-performers-in-ads-new-yorks-new-disclosure-rule
- EU AI Act, Article 50, and the Commission's guidelines of July 2026: read the text on the EU's own AI Act pages. No link is given here because the summary above was built from search results, not from the legal text
- US Copyright Office, "Copyright and Artificial Intelligence, Part 2: Copyrightability", January 2025, on the Office's website
- TikTok, misleading and false content (includes AI-generated content): https://ads.tiktok.com/resources/help/article/tiktok-ads-policy-misleading-and-false-content
- TikTok, ad disclaimers in Ads Manager: https://ads.tiktok.com/resources/help/article/about-ad-disclaimers-in-tiktok-ads-manager
- Google Ads, YouTube Shorts ads guide (AI labels): https://support.google.com/google-ads/answer/16041697
