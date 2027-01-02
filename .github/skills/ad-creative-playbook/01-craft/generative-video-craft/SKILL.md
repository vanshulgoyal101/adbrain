---
name: generative-video-craft
description: "How to direct AI video models so the result looks shot, not generated: when to generate at all, designing the start frame first, one-action shot prompts written in camera language, references and first and last frames for consistency, sound prompts, take ratios, a per-shot reject list, and routing shots to different models. Use it whenever a clip is generated or animated with a video model, when generated footage looks plastic, drifting or uncanny, or when planning a shot list for a fully generated ad."
---

# Generative video craft

Model names change monthly (`00-system/frontier-watch/references/model-landscape.md`). The craft below does not. It treats a video model as a camera crew that needs a precise brief and wastes most of its takes.

## First question: should this shot be generated?

Order of preference for any shot:

1. **Real footage** from the client, or shot for the job.
2. **Real photos animated in code** (parallax, push-ins, cut-outs). Always true to the product.
3. **Graphics made in code**. Exact, editable, on brand.
4. **Generated**, for what cannot be shot or built: impossible places, large scale, abstract matter, stylised worlds, set extensions, backgrounds.

Keep generation away from the things viewers check hardest: the real product in close-up, real people's faces, emotion, and on-screen text. Research shows AI-made ads do well only when they do not read as AI (`00-system/effectiveness-evidence`).

## Workflow

### 1. Shot list before prompts

Fill `templates/generative-shot-list.json`: one row per shot, with purpose, length on screen, subject, single action, camera, light, and the look bible it follows. A shot with no purpose is cut before it costs anything.

### 2. Design the start frame as a still

Image-to-video beats text-to-video for control. Make or pick the first frame as an image (`generative-image-craft`), fix it until it passes the reject list, then animate it. The look is locked before motion adds new problems.

For a move from A to B, supply first and last frames where the model allows it.

### 3. Write the motion prompt

One shot, one action, one camera move. Use the order the official guides recommend: style and tone first, then subject, action, camera, light, setting, sound.

```
[Look] 35mm documentary feel, soft window light from the left, muted greens, fine grain.
[Subject] A woman in her thirties in a small kitchen, flour on her forearms.
[Action] She presses her thumb into a ball of dough and smiles at the dent.
[Camera] Handheld, chest height, slow step closer, shallow focus on the hands.
[Setting] Morning, steam from a kettle behind her, crumbs on the counter.
[Sound] Quiet room tone. A kettle clicks off. No music. No speech.
[Avoid] Text, logos, extra people, fast motion.
```

Rules that raise the hit rate:

- **Verbs that can be seen.** "Presses, pours, turns, steps". Not "enjoys, experiences".
- **Physical detail.** Crumbs, creases, fingerprints, steam. Clean scenes read as synthetic.
- **Motivated light.** Name the source and side. "Cinematic lighting" produces the average.
- **A real camera.** Height, distance, lens feel, how it moves, how steady. One move only.
- **Short.** Ask for 4 to 6 seconds. Use 2 to 4 of them. Errors grow with length.
- **Speech in its own sentence**, in quotation marks, with who says it and how. Keep each sentence under about eight words, but give a talking clip enough sentences to fill it, or the model pads it with silence (see "Slow motion and padded lines" in Learnings).
- **Sound stated plainly**: what is heard, and what is not.
- **Repeat the character and place description word for word** in every shot that shares them.

### 4. Keep things the same across shots

- A **character sheet**: three or four reference images of the same invented person (front, three-quarter, full body, the outfit), reused in every shot.
- A **place sheet**: wide, medium and detail stills of the set.
- A **product sheet**: real photos. Where the product must be exact, do not generate it. Composite the real cut-out over the generated plate, with matching light and a contact shadow (`footage-prep`).
- One look bible line pasted at the top of every prompt.
- The same model and settings for shots that sit next to each other.

### 5. Generate takes and choose

Plan for waste. A normal ratio is one keeper in four to eight takes for simple shots, and worse for hands, speech and fast action. Budget for it.

Review every take at full size, at normal speed and frame by frame. Ask a vision model to act as a second pair of eyes against the reject list, then have a person confirm.

### 6. Reject list, per take

Reject the take if any of these appear:

- hands or fingers change count or shape. Objects pass through each other
- face changes between frames. Eyes drift, teeth smear, skin looks waxed
- the product or label changes shape, colour or text
- background details appear, vanish or swim
- motion has no weight: sliding feet, floating objects, cloth or liquid that moves wrongly
- the camera drifts for no reason, or everything moves in slow motion
- lips do not match the words
- any generated text or logo
- the shot looks like every other AI clip: centred subject, golden haze, empty gloss

Trim to the clean seconds. A good 1.5 seconds is better than a flawed 5. When a defect starts late in a shot, end the picture just before it and let the shot's sound run on under the next one (an L-cut).

### 7. Finish

Every generated shot goes through `finishing-and-texture` (match grade, soften, grain, real sound) before it sits next to real footage or graphics.

## Shot types and how risky they are

| Shot | Risk | Advice |
|---|---|---|
| landscapes, skies, abstract matter, macro textures | low | good use of generation |
| set extensions and backgrounds behind real subjects | low | composite the real subject on top |
| objects moving with simple physics | medium | keep it short |
| people seen from behind, far away or in silhouette | medium | works more often than faces |
| hands using things | high | prefer real footage |
| faces speaking | high | real person, or a clearly labelled presenter |
| fast action, crowds, text in scene | high | avoid or build in code |

## Using generation as an idea, not a shortcut

The strongest generated ads use the technology for something a camera could not do: scale shifts, impossible transitions, a world made of the product's material, a metaphor made literal. If the same shot could be filmed on a phone in ten minutes, film it.

## People, likeness and labels

- Never generate a real person, a look-alike or a real voice without written consent.
- A generated person who appears to be a customer or an expert is a fake testimonial. Do not make one.
- Several places now require a visible notice when an ad contains a synthetic performer. See `00-system/compliance-and-rights`.
- Do not remove provenance marks from generated files.

## Record for the edit notes

Model and version, date, prompt, references, seed if offered, takes generated, takes kept, cost. The next editor needs to be able to remake the shot.

## Learnings

- **Uploaded faces get refused.** Chat apps (the Gemini app, January 2027) won't animate an uploaded photorealistic face, even one that was itself generated. The refusal sticks to that chat's history. Describe the invented presenter in words and start a new chat for each shot.
- **Keeping the face:** separate shots drift a little. Extending the same clip keeps the face identical. In the Gemini app (January 2027), Extend returns the earlier clip again, re-encoded, plus the new 10 s as one 20 s file, so cut at the seam and use only the new part. The face, outfit and a prop held in the hand stayed identical across the seam.
- **Slow motion and padded lines (Gemini app, January 2027).** People walked at about 80 steps a minute, a slow-motion catwalk. A four-word line in a 10 s extension came with 1.3 s of silence before it, a 0.75 s pause at its comma, a 1.3 s smile and 2.6 s of empty frame, though the speech itself ran at a normal 5.5 syllables a second. "Slowly", "calmly", "holds still" and "brief smile" in the prompt made it worse, and adding "real-time speed, no slow motion" only partly helped: the next clip still had a 1.35 s dead gap. The edit can fix it (`speech-and-timing`, sections 4 and 5), but the client felt those fixes cost flow and asked for it right at generation.
- **Fill a talking clip (untested recipe).** Give each 10 s clip about 35 to 40 syllables (15 to 21 short words) of speech, said while the speaker moves, from the first second, with each sentence running straight into the next and each gesture tied to a named word. Ask for one continuous shot with the camera move written in, and open with "one continuous shot with no cuts, everything in real time at natural everyday speed, no slow motion". Leave out "slowly", "calmly", "holds", "pause", "brief smile" and "elegant", which probably cued the catwalk. Chain shots with Extend and end each one mid-action, not on its last word, so no hold sits at a seam. This had not been tested when written: record the result here.
- **Unasked smoke on an engine start.** A car's cold start at night came back with an exhaust or steam cloud rising from under the front bumper (1 of 1 takes), which read as smoke from the bonnet. The negative "No smoke, no steam, no exhaust vapour." was added afterwards and hasn't been tested.
- **Composite signage; don't generate it.** Prompt a plain, unbranded building, because models garble lettering, then put the client's real logo on it in the edit. Track the building's corner with ECC image alignment, fall back to tracking a strip of facade when the corner leaves the frame, and keep the person in front with a matte. This worked on three consecutive clips.
- **Native audio drifts per event.** Against the picture, a voice lagged the lips by about 80 ms and a door thud landed about 90 ms late, while a starter click was in sync. Measure each offset against its visual event before shifting the sound.
- **Dead air:** end every speaking prompt with "The clip ends right after the last spoken word." Otherwise the model fills the rest of the duration with a silent hold; one 10 s clip ended with 3 s of smiling.
- **Don't let the generator carry the script.** An extended 20 s clip spoke 33 of a 69-word script, at 104 words a minute against 159 in the human-edited reference, and its on-screen word tiles and counters garbled. Generate the pictures, then add one voiceover, the captions and any text the viewer must read in the edit.
- **Check the watermark per surface.** The same model can come out clean from its API (an invisible provenance mark) but with a visible logo from the consumer app in some regions. Use app output for drafts until you've checked.
- **Name the product in words, or it gets replaced.** A Gemini app prompt that called the product only "the car in the attached photo", opened on a white frame and said "no logos" came back with an invented sedan wearing a made-up badge instead of the SUV (1 of 1 takes). For a text-only shot, name the make, model and body type, add "not a sedan" (or whatever it's commonly confused with) and 8 to 10 visible identifiers, repeated word for word in every shot. Write "the only logo is the product's own badge" instead of "no logos". That rewrite hadn't been tested when this was written. A generated product is a look-alike, not the client's stock, so end on real footage of the actual item.
- **Match-cut through a full-frame texture.** Shot A ended with dust rolling over the lens and shot B opened on blowing snow filling the frame. That gave a usable half-second bridge even though the rest of shot B was rejected, so keep a clean opening from a rejected take.
- **Schedule by the app's allowance.** The Gemini app on Google AI Plus (January 2027) allowed 2 video clips per 5-hour window and roughly 50 a week. The window, not the week, sets the pace: put the riskiest shot (speech, hands, the product) first in each window. A chat fix renders a new clip, so assume it costs one; review the take first and trim in the edit where you can.
- **Level-match native audio.** Two clips from the same app and chat measured −18.6 and −27.8 LUFS integrated. Normalise each clip before laying music across the cut.

## Sources

- Google's Veo prompt guides: https://deepmind.google/models/veo/prompt-guide/ and https://docs.cloud.google.com/vertex-ai/generative-ai/docs/video/video-gen-prompt-guide
- Practitioner guides on making generated footage feel photographed: https://dreamina.capcut.com/ai-video/make-ai-video-look-filmed and https://www.mindstudio.ai/blog/how-to-prompt-ai-video-cinematic-look/

Take ratios, shot risk levels and the reject list are house judgement. Measure your own ratios with the harness in `00-system/frontier-watch`.
