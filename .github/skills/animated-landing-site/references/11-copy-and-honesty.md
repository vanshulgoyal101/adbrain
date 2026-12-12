# 11. Words on the page, and keeping them honest

## Contents
1. Voice
2. Patterns for each kind of text
3. The first glance test (the pricing lesson)
4. Saying a thing once
5. Honesty rules
6. Places a claim lives (update all of them together)
7. Words check before delivery

---

## 1. Voice

- Plain words a shop owner would use. Short sentences. Verbs first.
- Speak to "you". The brand is "we" or its name.
- No jargon the visitor has not typed themselves. "You do not need to know any ads manager" beats naming a tool.
- No exclamation marks, no hype words, no superlatives.
- House style of this owner: no em dashes, no contractions ("do not", "it is"). Check it by script (section 7).
- One idea per sentence. If a sentence has "and" twice, split it.

## 2. Patterns for each kind of text

| Text | Pattern | Example from the site |
|---|---|---|
| Hero headline | two short lines, what you do and what we do | "You build the business. *We bring the customers.*" |
| Hero lead | what to do, what happens, what you do not need | "Tell AdBrain about your business. It makes your ads, runs them on …, and brings customers to you. You do not need to know any ads manager." |
| Hint at the input | an instruction in six words or fewer | "Write about your business here" |
| Button | verb + my + thing | "Make my ad", "Start my free trial" |
| Small print under the action | the offer in bold, then one reassurance, then a link | "**Free trial worth CA$500.** You pay $0 to start. See what you get" |
| Eyebrow | two or three words naming the section or the reader | "You are the boss", "How it works", "Questions" |
| Section heading | three to five words, last one or two in the italic accent | "You stay *in control.*", "Ads that *stop the scroll.*", "Before *you start.*" |
| Step title | one word, past participle | "Shared", "Made", "Approved", "Live" |
| Step sentence | one or two short sentences, under 20 words in all | "You pick the one you like and set a daily limit. Nothing runs without your yes." |
| Callout | a title that is a full claim, then one sentence | "You approve every ad. Nothing goes live without your yes." |
| FAQ question | the visitor's own fear, in first person | "Do I have to pay CA$500?", "Can you promise customers?" |
| FAQ answer | "No." or "Yes." first, then one or two sentences | "No. CA$500 is the value of the work we do for you in the trial. You pay $0 for it." |
| Closing card | a question as the heading, one sentence, the same button | "Ready for *more customers?*" |
| Footer tagline | the hero headline as one line | |

The headline came from the owner's own phrase ("you make the business, we get you the clients"), tightened. Start from how the owner says it out loud.

## 3. The first glance test

Read every large number and headline as a stranger who gives it one second.

**What went wrong.** The first pricing card showed a huge "CA$500" with "Free trial" as a small tag and "of AdBrain service, free." in medium type. The owner's reaction: at first glance it looks as if 500 must be paid. The word "free" was also on the page several times in a row and still did not carry the message.

**What fixed it.**

| Before | After |
|---|---|
| Section heading "Start with *CA$500 free.*" | "See it work *before you pay.*" |
| Giant "CA$500", small "Free trial" tag | Giant words "Free trial *worth CA$500.*" |
| No price shown | A box labelled "You pay" with ~~CA$500~~ struck through beside a very large "$0" |
| Step tags "Free", "Free" | "$0", "$0", "Your choice" |
| Note "The CA$500 covers the service…" | "CA$500 is the value of the work AdBrain does in your trial. It is not a charge." |
| First FAQ "What does the CA$500 free trial include?" | "Do I have to pay CA$500?" answered with "No." |

Rules that follow:
- The biggest thing in a pricing card must be the thing the visitor pays, or words that say the offer. Never a number that is a value or a saving on its own.
- Say what the visitor pays, as a number, even when it is zero.
- Put "worth", "value" or a strike-through next to any number that is not a price.
- If the audience may read a foreign currency amount as large or small in their own money, the words around it must carry the meaning.
- Add an FAQ entry for the exact misunderstanding that happened.

## 4. Saying a thing once

After writing a section, count how often its key word appears and remove repeats. In the final pricing section "free" appears twice: in the card heading and on the button. Reassurance is varied with different facts ("You pay $0", "it is on us", "you stop there and owe nothing") instead of the same adjective.

The check in file 04 counts the word inside the section and lists every place it appears on the page.

## 5. Honesty rules

These are not optional and they protect the owner.

- **No invented numbers.** No customer counts, results, ratings or prices that the owner did not give. When plan prices were not given, the page said "Pick a plan" and the report asked for the numbers.
- **No testimonials in a real person's name** unless the owner confirms that person said or approved those words.
- **Demos say they are demos.** "Try it. This is a demo." under the panel.
- **A styled link is not a form.** Tell the owner that the hero bar is a link that looks like an input.
- **Example work is labelled** as examples and credited.
- **Promises match the fine print.** If the headline says "We bring the customers", an FAQ must still answer "Can you promise customers?" truthfully ("No. That is why you start with a trial…"). Point out the tension to the owner.
- **Owner's claims are the owner's.** When asked to add platforms or features to the copy, add them and say in the report that the product must really do this.
- **Inferences are flagged.** "Ad spend is separate" was inferred from "free service, not credits". It went on the page and was listed as a point to confirm.
- **Removed claims stay removed.** When the pricing changed, the old refund answer (tied to the old price) was removed and reported, not silently rewritten.

## 6. Places a claim lives

When an offer, price, platform list or headline changes, update every one of these in the same round:

1. Hero: lead, small print, the offer line inside the phone
2. Ring badge text and its centre words
3. Demo panel defaults (amount, weekly figure, currency symbol) and the formatter in the script
4. Callouts
5. Story step sentences and labels inside the scene SVG
6. Example section sub line
7. Pricing section
8. FAQ
9. Closing card
10. Menu, bottom button, footer link labels
11. `<title>`, description, og tags, and the search description if the page is published as an artifact
12. The film (panel amount, platform chips, last scene), then film it again
13. README if it mentions the offer

Search the built page for the old words afterwards (file 04, check 2).

## 7. Words check before delivery

- No em dash, no en dash, no contractions in visible text.
- No leftover old currency symbols, old prices or old names.
- Every button with the same destination has the same wording, or a clearly intended variant.
- Numbers agree everywhere (panel default × 7 equals the weekly figure shown).
- Each FAQ answer starts with a direct answer.
- Read the page top to bottom once as a visitor on a phone.
