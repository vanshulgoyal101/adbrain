---
name: ad-concept-development
description: "How to get from a brief to original ad ideas that are specific to one brand: mining real customer language for a truth, a set of idea-generating moves, building recurring characters and worlds, producing a diverse set of concepts instead of variations, and testing an idea before anything is made. Use it before writing any script, when ideas feel like templates, when a client asks for something unique or eye-catching, or when a set of ads all look alike."
---

# Concept development

Craft cannot rescue an ad with no idea in it. This skill produces the idea. `creative-strategy` then gives it structure, and `art-direction` gives it a look.

An idea is not a format. "A talking-head ad with captions" is a format. "The rope that replaces your gym, shown by a man who cannot find his gym" is an idea.

## Step 1: find a truth, in the buyer's own words

Do not invent the insight. Collect it.

| Where to look | What to take |
|---|---|
| Product reviews, 1 star and 5 star | the exact phrases, the moment of use, the surprise |
| Comments on the brand's and competitors' posts | objections, jokes, questions asked again and again |
| Sales calls and support chats | the sentence said just before buying, and just before leaving |
| The founder's story | why it exists, what went wrong first |
| Search queries and forum threads | how people describe the problem before they know the product |
| Competitors' ads (`competitor-and-market-research`) | what everyone says, so that we say something else |

Write the truth as a sentence a buyer would nod at: "I bought a gym membership to feel less guilty, not to go." The more specific and slightly uncomfortable, the better.

If the client can supply none of this, say so and ask for ten reviews. An idea built on a guessed insight is a guess.

## Step 2: generate widely

Aim for 20 one-line ideas across at least five different moves before judging any. A model's first ideas are its most average. The useful ones come after the obvious ones are written down and set aside.

| Move | How it works | Sketch |
|---|---|---|
| Exaggerate | push the benefit or the problem until it is absurd | the commute so long the driver grows a beard |
| Reverse | show the opposite of what the category shows | a skincare ad with no model, only the bathroom shelf |
| Make it literal | turn a figure of speech into a picture | "bleeding money": the wallet bleeds coins |
| Demonstrate | one clear, slightly extreme proof | the phone case dropped down a stairwell in one take |
| Change the narrator | let the product, a pet, the old product or the problem speak | the unused treadmill complains about being a clothes rack |
| Borrow a form | tell it as news, a game, a nature film, a text thread, a recipe, a how-to | the lab tour as a heist briefing |
| Compress or stretch time | a year in ten seconds, or one second slowed to ten | a year of bills shrinking month by month |
| Compare | side by side, with us and without | two mornings, split screen |
| Constrain | one take, one object, no words, one colour | the whole ad is a hand and a rope |
| Use a real behaviour | start from something people already do | sending a long voice note instead of meeting |
| Involve the viewer | a test, a choice, a count, a "watch what happens" | "pause when you spot the difference" |
| Tell the truth nobody says | the honest version of the category's claim | "it will not change your life. It will fix your mornings" |

Recent award-winning work shows the same thing: a simple human truth and one device. A beer brand's social campaign started from the habit of sending voice notes and turned it into real meet-ups. A finance brand's film borrowed the look of video games. (Cannes Lions 2026 Grand Prix winners, as reported by the trade press. The campaigns were not viewed for this skill.)

## Step 3: choose

Score each idea 0 to 3 on five tests. Keep the top ones that are different from each other.

1. **Retell**: can a stranger repeat it after hearing it once?
2. **Only us**: would it fall apart with a competitor's logo?
3. **First frame**: is there a picture in second one that has not been seen before?
4. **Feeling**: does it make someone smile, wince or lean in?
5. **Makeable**: can this pipeline make it well, with real product and honest means?

Kill any idea that needs a claim the client cannot prove, a real person's likeness without consent, or AI-generated emotion.

## Step 4: build a set, not a pile

Platforms reward clearly different creatives (`effectiveness-evidence`, section 3). A set of three to five concepts should differ on purpose:

| Axis | Concept A | Concept B | Concept C |
|---|---|---|---|
| Buyer | the beginner | the lapsed gym-goer | the gift buyer |
| Angle | demonstration | honest confession | comparison |
| Format | talking video | motion graphics film | static and carousel |
| Visual world | balcony, daylight, phone camera | dark studio, one light | paper collage |
| Feeling | play | relief | warmth |

Changing a hook line or a caption colour does not make a new concept. A new person, place, light, format or story does. Check the finished set with `scripts/variant_similarity.py`.

## Step 5: think in worlds and series

TikTok's forecast for 2027 says the chase for three seconds of fame is over, and that brands now win by building stories, characters and creators people follow for months. So ask of every strong idea: what is episode two?

- **A recurring character**: a founder, a mascot, a customer type, an object with a voice.
- **A recurring device**: the same opening line, sound, framing or game each time.
- **A recurring world**: the same place and look, so the brand is known before the logo.

Record these as brand codes in the brand kit. A character and a sound that return are worth more than any single clever ad.

## Step 6: decide the role of AI before production

From the research (`effectiveness-evidence`, section 4):

- AI is welcome when it is **the point of the idea** and could not be done otherwise, or when it is **invisible**.
- AI is punished when it looks like a shortcut, or fakes people and feeling.

Write one line in the concept sheet: "AI is used for [x], because [reason]. The viewer will see [nothing / a labelled effect]."

## Output

One `templates/concept-sheet.md` per concept: the truth and its source, the idea in a sentence, the move used, the first frame, the feeling, the brand codes, the series potential, the role of AI, the five scores, and what makes it different from the others in the set.

## Working with a model on ideas

- Ask for 20, discard the first 10, ask for 10 more that share nothing with them.
- Give it the raw customer language, not a summary.
- Ask for ideas in the form "we see... then...". An idea that cannot be put that way is a slogan.
- Forbid the category's clichés by name.
- Have a second model, or the same one in a new session, attack each idea: "why would this fail? who has done it before?"
- A person picks. Taste is the scarce part.
