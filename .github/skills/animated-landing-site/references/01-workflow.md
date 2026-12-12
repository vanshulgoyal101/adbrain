# 01. Workflow: from brief to delivered site

## Contents
1. What to collect before starting
2. What to ask and what to decide alone
3. Order of work
4. How to work with the owner between rounds
5. How every edit is made (backups and patch scripts)
6. How to report after each round
7. Case history: the rounds of the AdBrain job

---

## 1. What to collect before starting

| Item | Why it is needed | If it is missing |
|---|---|---|
| Logo file | Header, footer, favicon, film sign-off, mascot idea | Ask. Do not redraw a logo from memory. |
| Reference (reel, site, screenshots) | Palette, font, layout rhythm, motion feel | Ask for one, or propose a direction and show a first version early |
| Facts about the product | Every claim on the page | Read the existing site or documents. Never fill gaps with invented facts. |
| Destination links | Start, Sign in, Legal | Use the existing product's links. Keep them as constants in one place. |
| Media the owner already has | Example work row, panel picture, film cards | Use only what the owner has the right to show |
| Offer and prices | Pricing section, hero fine print, buttons | Show the offer without numbers and ask for them |
| Who the visitor is | Tone of the words, examples in the film | Infer from the product, state the assumption |

In the AdBrain job the inputs were: the logo (white and black letters on a pink brain, on a black background), a reel of a coconut milk brand website with scroll animation as the look reference, the existing product site for facts, and thirteen 9:16 ad videos the studio had already made.

## 2. What to ask and what to decide alone

Ask only when a wrong guess would be expensive or would put a false claim on the page:
- prices, offers, guarantees, numbers of customers
- which platforms or features the product really supports
- permission to show client work

Decide alone, state the choice, and keep going:
- layout, section order, motion, illustration style
- wording, as long as it stays inside the facts given
- which media file goes where
- technical approach

When the owner gives a new claim (for example "add TikTok and WhatsApp everywhere"), place it as asked and note in the report that the claim is theirs to stand behind.

When a number is not given (for example plan prices after a free trial), do not invent it. Write the page so that it works without the number ("Pick a plan") and ask for it in the report.

## 3. Order of work

1. Read the existing product site or documents. Write down facts in plain sentences. Mark anything that is a promise.
2. Analyse the reference (file 02). Output: palette, font, list of layout patterns.
3. Decide the story of the page in one line per section before any code. For AdBrain:
   - Hero: you build the business, we bring the customers, tell us about your business.
   - Control: you approve, you set the limit, your money goes to the platforms.
   - Story: shared, made, approved, live.
   - Example ads: see real work.
   - Pricing: try first, then pick a plan.
   - FAQ: the six or seven fears a buyer has.
   - Closing card: one more chance to start.
4. Prepare media (file 08). Media decides sizes, so do it before layout.
5. Build the page top to bottom with static states first (file 05). Make it look finished with scripts off.
6. Add behaviour (file 07) and the story (file 06).
7. Make the film last (file 09), because it reuses the page's colours, mascot and media.
8. Test (file 12), publish a preview, send the zip (file 13).

Send a preview link as soon as the page is presentable. The owner reacts to what they see far better than to a description.

## 4. How to work with the owner between rounds

- Owners usually send screenshots with a short note. Find the exact element, fix that, and check every other place that shows the same thing (film, badge, buttons, FAQ, meta tags).
- A request like "use the same fonts as the reference" means identify the real font, not pick a similar one (file 02).
- When feedback is about taste ("not looking good, change it"), do not defend the old version. Make a clearly different option. Say plainly what cannot be made (for example a photoreal 3D person) and what will be made instead.
- Keep a list of open questions and repeat it at the end of each report until answered.
- Reply in the owner's language, short, with the result first.

## 5. How every edit is made

**Backups.** Before each round, copy the three source files with a round number:

```bash
cp build/build.py build/build.v6.py; cp build/style.css build/style.v6.css; cp build/app.js build/app.v6.js
```

**Patch scripts.** Edits are made by a short Python script, not by hand, so that a wrong assumption stops the edit instead of corrupting the file:

```python
p = 'build/build.py'; s = open(p).read()
def rep(old, new, n=1):            # replace exactly n occurrences, or stop
    global s
    assert s.count(old) == n, (old[:90], s.count(old))
    s = s.replace(old, new)
def cut(start, end, new):          # replace everything from one marker up to another
    global s
    i = s.index(start); j = s.index(end, i); s = s[:i] + new + s[j:]

rep('<p class="eyebrow">Old words</p>', '<p class="eyebrow">New words</p>')
cut('<!-- 5. PRICING -->', '<!-- 6. FAQ -->', NEW_PRICING_BLOCK)
open(p, 'w').write(s)
```

Rules that keep this safe:
- Write the file only after every `rep` and `cut` has passed. If one fails, nothing is saved. (If the script is split per file, a failure in the second file leaves the first one changed: restore from the backup or run the remaining parts again. This happened once.)
- Section comments in the markup (`<!-- 5. PRICING -->`) are the markers for `cut`. Keep them.
- Do not name a new constant after an existing variable. A new icon called `OUT` once replaced the output path `OUT` and broke the build.

**After every build** run the quick checks (file 04, section 6) and then the browser checks (file 12).

## 6. How to report after each round

Short, result first, in the owner's language:
1. What is live and which file was sent.
2. What changed, as a list of the things the owner will see.
3. What was checked, and what could not be checked (for example a real phone).
4. Open questions that need the owner's decision. Repeat until answered.

Do not list steps taken. Do not hide a limitation.

## 7. Case history: the rounds of the AdBrain job

This is the order in which the site reached its final form. It shows which things owners notice.

1. First build from the reel: sky hero, phone, mascot, story with a flat character, example ads row, pricing, FAQ.
2. "Where is the website": publish a preview link immediately, do not only send a zip.
3. A motion graphics film for the phone in the hero, in the site's colours.
4. New headline ("You build the business. We bring the customers.") and a hint pointing at the input ("Write about your business here").
5. The daily limit in the panel must move: slider, plus and minus buttons, animated number.
6. One example ad replaced with a different kind of client.
7. The flat character replaced by a founder who is happy and receives many messages.
8. "Make it more smooth and mobile friendly": menu, bottom button, swipe row, touch sizes, lighter effects.
9. A supplied character sheet was tried as cut-out images and rejected. Final: a vector founder drawn in code with the same traits.
10. Logo fixes, dollars instead of rupees, two more platforms everywhere, a free trial offer, simpler pricing, ads open in a small player, credit to the studio that made the ads.
11. Pricing wording fixed so the offer cannot be read as a charge, and the word "free" not repeated.
