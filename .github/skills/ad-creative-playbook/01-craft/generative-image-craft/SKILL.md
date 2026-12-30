---
name: generative-image-craft
description: "How to make AI-generated images that pass as photographed or hand-made and stay true to the brand: the real-product-on-generated-plate method, prompts written as a photographer's brief, references and edits for consistency, batch selection, a reject list, and why final text is always set in code. Use it for image ads, carousel frames, backgrounds, start frames for video models, character and place sheets, and whenever a generated image looks glossy, generic or obviously AI."
---

# Generative image craft

A large field study found that AI-made ad images perform as well as human-made ones on average, and better when viewers cannot tell they are AI-made. Another found that tuning for looks alone is not enough: performance and brand fit must lead (`00-system/effectiveness-evidence`). So the bar is: invisible as AI, unmistakable as the brand.

## Method 1: real product, generated world

The safest and strongest method for product ads.

1. Photograph the real product, or take the client's best photo.
2. Cut it out cleanly, keeping its real shadow where possible.
3. Generate only the **plate**: the surface, room, landscape or abstract set, with empty space where the product will sit and light from a stated side.
4. Composite the product: match light direction, colour temperature and blur. Add a contact shadow and a little reflected colour from the plate.
5. Finish (`finishing-and-texture`).

The product is exact, the label is real, and the scene is new.

## Method 2: fully generated image

For concepts with no product in close-up: metaphors, worlds, illustrations, textures, start frames.

## Writing the prompt as a photographer's brief

Models default to a glossy average. Specific physical instructions pull away from it.

```
[Subject] A worn brass door handle on a blue painted door, a cotton tote bag hanging from it.
[Moment] Late afternoon, the door slightly open, a strip of light across the floor.
[Camera] 50mm, eye level, a little off centre to the right, shallow depth of field.
[Light] One low sun from the left through a window, soft shadow, no fill.
[Texture] Chipped paint, fingerprints on the brass, dust in the light, fine film grain.
[Colour] Deep blue, warm brass, off-white. No other strong colours.
[Mood] Quiet, lived-in.
[Space] Empty area in the upper third for a headline.
[Avoid] Text, logos, people, symmetry, glossy plastic look, lens flare.
```

Principles:

- **Name the lens, height and distance.** It sets perspective and blur like a real camera.
- **One light source** with a side and a time of day.
- **Wear and mess.** Dust, creases, crumbs, scratches, uneven edges.
- **Off-centre, cropped or leaning.** Perfect symmetry reads as synthetic.
- **A limited palette** from the look bible.
- **Leave room** for type and for platform safe zones.
- **Ask for a medium** when the concept is handmade: gouache on rough paper, risograph print, linocut, cut-paper collage, clay. Do not name living artists.
- **Say what to leave out.**

## People

Prefer real photos of real people. If an invented person is needed:

- ask for ordinary faces: asymmetry, pores, stray hairs, real ages and bodies
- avoid direct-to-camera beauty portraits, which show tells most
- never present the person as a customer, employee or expert
- check the disclosure rules for synthetic performers (`00-system/compliance-and-rights`)

## Text and logos

Never rely on generated text for the final ad, even though current models render text far better than before.

- Headlines, prices, legal lines and logos are set in code or in the layout step, from the brand kit.
- This keeps spelling exact, makes every language version possible, and lets copy change without regenerating.
- Generated text is acceptable only as texture: a blurred sign in the background, in no real language, with no real brand.

## Consistency

- Reuse reference images for a recurring character, product or place.
- Keep one seed and one prompt skeleton per campaign, changing only the subject line.
- Use region editing to fix one flaw instead of regenerating the whole image.
- Build a sheet per campaign: five approved images that define the look. Compare every new one against it.

## Batches and selection

1. Generate 8 to 16 per prompt.
2. Remove every image with a reject-list fault.
3. From the rest, pick by concept fit, then brand fit, then beauty. In that order.
4. Look at the pick at phone size and at full size.
5. Ask a second model to describe the image cold. If its description misses the idea, the image is not doing its job.

## Reject list

- hands, teeth, eyes, ears or hair that are wrong
- product, label or logo altered
- unreadable or invented text in focus
- objects merging, floating or casting impossible shadows
- skin or surfaces that look waxed or airbrushed
- light from several directions at once
- the default look: centred subject, shallow gradient, golden glow, teal and orange
- anything resembling a real person, a known character or another brand's campaign

## After generation

- Upscale only as much as needed, then add back texture.
- Match colour to the brand palette and to the other images in the set.
- Add grain and a little softness (`finishing-and-texture`).
- Keep the layered file so text can change.
- Record the model, version, date, prompt, references and seed.

## Honesty

- Do not show results the product cannot give.
- Before and after images must be real.
- Food, property and physical products should look like what the buyer will receive.

## Sources

- "AI in Disguise", Marketing Science: https://doi.org/10.1287/mksc.2025.0547
- Daviet and Nishimura, "Leveraging Generative AI to Create Visual Content in Digital Advertising", Marketing Science, 2026

Batch sizes and the reject list are house judgement.
