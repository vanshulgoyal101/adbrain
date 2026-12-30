---
name: ad-localisation-and-markets
description: "How to make ads for any country and language: market fields in the brief, transcreation instead of translation, scripts and fonts (Latin, Devanagari, Arabic, CJK and others), right-to-left layouts, text expansion, currency, number, date and phone formats, voices and accents, casting and cultural fit, and which rules change by region. Use it whenever a client, audience or platform account is outside the home market, when one ad must ship in several languages, or when copy mixes two languages."
---

# Localisation and markets

Everything in this playbook is method, and the method does not depend on a country. The examples come from the jobs that were done, many of them for Indian brands in Hindi and Hinglish, one priced in Canadian dollars. Treat every such example as "the local version of a general rule", and use this skill to produce the right local version for any other market.

## 1. The market block

Every brief carries a market block (`templates/client-brief.json`). Nothing downstream guesses these.

| Field | Example |
|---|---|
| Country or region of the audience | `US`, `GB`, `AE`, `DE`, `IN`, `CA` |
| Language tag | `en-US`, `en-GB`, `es-MX`, `ar-AE`, `hi-IN`, `fr-CA` |
| Script and direction | Latin left-to-right, Arabic right-to-left, Devanagari, Han, Hangul |
| Currency and how it is written | `$1,499`, `1.499 €`, `£1,499`, `AED 1,499`, `₹1,499` |
| Number and date style | `100,000` or `1,00,000` or `100.000`; `25 Dec 2026` or `12/25/2026` |
| Units | metric or imperial |
| Time zone | for schedules, deadlines and "offer ends" lines |
| Platforms available and used there | which of Meta, TikTok, YouTube, Spotify, Snapchat and others |
| Regulator notes | anything the client's counsel has said about claims in that market |

One ad, three markets means three market blocks, three copy sets and three exports, from one creative plan.

## 2. Transcreate, do not translate

- Rewrite the **message** for the market, then write the script. A word-for-word translation keeps the grammar of the source and loses the punch.
- Idioms, jokes and rhymes rarely survive. Replace them with a local equivalent or a plain line.
- Hooks are the most local part of an ad. Write a new hook per market from the same stake.
- Keep names of products and features exactly as the client writes them in that market.
- **Native review is a gate.** An AI editor can draft in many languages. A native speaker of the target market approves the script, the on-screen text and the voice before anything is rendered.
- Translate back into the source language once, to catch a changed meaning or a claim that grew stronger.

### Mixed-language copy

Many markets mix languages in everyday speech: Hinglish, Spanglish, Taglish, Arabizi and others.

- Follow how the brand's own posts are written: which language carries the sentence, which carries the key words, and in which script.
- Captions show what was said, in the script the audience reads it in. On the Indian jobs, Hinglish stayed in Roman script because the brand's feed did.
- Transcribe with the recogniser set to the dominant language, then fix the borrowed words by hand.

## 3. Scripts, fonts and layout

| Issue | Rule |
|---|---|
| Glyph coverage | Before rendering, test that the font has every character needed: accented letters, the currency sign, local quotation marks, numerals. A missing glyph shows as a box in the final video |
| Font family per script | A brand font often covers Latin only. Pick a companion face for each other script with similar weight and width, and record the pair in the brand kit |
| Shaping | Arabic, Devanagari, Bengali, Thai and others need a shaping engine. Render that text in a browser, or confirm the image library has shaping support. Never space out or stack such letters manually |
| Right-to-left languages | Mirror the layout: text aligns right, lists and progress run right to left, a "next" arrow points left. Do not mirror logos, numbers, clocks or video |
| Line breaking | Chinese, Japanese and Thai have no spaces between words. Break lines by phrase, not by character count |
| Text expansion | German, French, Spanish and Russian often run 15 to 35 percent longer than English. Chinese, Japanese and Korean run shorter but need larger type. Leave room, or let long lines scale down as in caption system D |
| Capitals | Some scripts have no capitals. A style that depends on capitals for emphasis needs another device there: weight, colour or a box |
| Italics | Not natural in many scripts. Use weight or colour instead |
| Numerals | Some markets use local digits. Follow the client |
| Caption length | 2 to 5 words at a time is an English rule of thumb. For other languages use a time rule: about 1 to 1.5 s of speech per caption group |

Platform details that follow the script: TikTok publishes separate safe zone templates for right-to-left languages, and allows shorter account names in Chinese, Japanese and Korean than in other languages (`05-platform-specs/tiktok.md`).

## 4. Money, numbers, dates, contact lines

- Prices: local currency, local symbol position, local separators. Never convert a price yourself. The client supplies the price for each market.
- Counters and count-ups must format digits the local way while they run.
- Large numbers: lakh and crore in India, thousand and million elsewhere. Do not mix systems in one ad.
- Dates in words ("25 December") avoid the day and month order problem.
- Phone numbers: international format with country code for cross-border ads, local format for local ads. Check which messaging app the market uses before writing "message us on ...".
- Addresses and legal lines: in the local format, as the client writes them.
- Taxes and shipping: say what the local buyer expects to see ("incl. VAT", "plus tax", "free shipping in [country]"). Only what the client confirms.

## 5. Voice

- Choose the voice for the market, not just the language: US, British, Australian and Indian English are four different voices. The same holds for Spanish, Portuguese, French and Arabic.
- For an AI voice, pick a voice built for that locale, generate line by line, and have a native speaker listen. Pronunciation of brand names, place names and prices is where synthetic voices fail.
- Speech rate differs by language. The word counts in `ad-copywriting` are for English. For other languages, time a read of the script instead of counting words.
- Voice speed changes (1.15x) were tuned on Hindi and English. Check again for each new language.

## 6. People, places and culture

- B-roll and generated presenters should look like the audience of that market: people, homes, streets, plugs, number plates, road side, clothing, weather.
- A mix of different people is the default everywhere.
- Gestures, colours and symbols carry different meanings in different places. When unsure, show the product and the result, and keep symbolism out.
- Seasons and holidays are local. A "summer offer" in December is right in the southern hemisphere and wrong in the north. Use the market's own calendar for timely posts.
- Music: the same recipe can serve any market, but instruments and rhythm signal a place. Keep beds neutral unless the brief asks for a local sound.
- Humour and directness vary. Read three recent ads from leading local brands in the category before writing.

## 7. What changes by region in the rules

These came up in the platform sources checked on 25 Dec 2026. They are examples of how much rules vary, not a complete list.

| Topic | What was found |
|---|---|
| Political and social issue ads | Meta does not allow them in the European Union, apart from narrow voting-information exceptions for election authorities. Elsewhere they need authorisation and a disclaimer, and requirements differ by country |
| Special ad categories | Meta's financial products and services category has been required since January 2025 for advertisers based in, or showing ads to audiences in, the United States. Housing and employment categories restrict targeting |
| AI labels | Meta says its AI labelling experience may vary in some regions because of legal requirements. TikTok and Google have their own disclosure rules. Some countries have their own laws on synthetic media |
| Platform availability | Not every platform operates in every country, and ad products differ by market. Confirm availability for the target market before planning |
| Restricted goods | Alcohol, gambling, financial services, health products and others are allowed, restricted or banned depending on the country |

House rule: **claims, restricted categories and anything legal are decided per market by the client or their counsel.** The pipeline records the decision. It does not make it.

Other things that vary and need a local answer before an ad runs: comparative advertising, the word "free", before-and-after images, testimonials and endorsements, disclosure of paid partnerships, advertising to children, data protection and consent for tracking links, and whether ads must be in a particular language.

## 8. Accessibility, everywhere

- Burned-in captions on every video with speech.
- Strong contrast between text and background.
- No rapid flashing. Keep any flash effect to well under three flashes a second, and avoid large red flashes.
- Do not rely on colour alone to carry meaning. Pair red and green states with an icon or a word.

## 9. Producing several markets from one plan

1. Lock the master plan in the source language: beats, timings, graphics.
2. For each market: transcreate the script, get native approval, generate or record the voice.
3. Re-time: each language has its own word timings. Captions, graphics and cuts follow the new timings. Keep scene order, let scene lengths flex.
4. Swap market data: currency, numbers, contact line, legal line, end card.
5. Swap people and places in B-roll where the market would notice.
6. Render only the chunks with text or voice. Chunks with neither are reused.
7. Name files with the market and language: `brand_campaign_vo_offer_30s_9x16_es-MX_v1.mp4`.
8. One manifest per market, with that market's copy, flags and approvals.

## Checklist

- [ ] Market block complete
- [ ] Script transcreated, back-translated, approved by a native speaker
- [ ] Fonts cover every glyph. Shaping and direction correct
- [ ] Layout checked for text expansion
- [ ] Currency, numbers, dates, phone in local format, supplied by the client
- [ ] Voice from the right locale, heard by a native speaker
- [ ] People and places fit the market
- [ ] Claims and category cleared for that market by the client
- [ ] Platform available in that market, specs rechecked
- [ ] File names and manifest carry the market and language
