---
name: ad-creative-production
description: "Use this skill when an agent makes, edits, checks or delivers a paid-social ad for a client: a video, static, carousel, poster or audio ad, a set of test variants, a speculative mockup for a prospect, or a monthly creative pack. Also use it when work feels generic, lifeless or AI-made, or when a client note asks for a new version."
---

<!-- Generated from vanshulgoyal101/skills@d2ab1bd skills/ad-creative-production.md; edit upstream, then re-run scripts/sync-own-skills.mjs. -->

# Ad Creative Production

## Trigger

Use this skill when an agent makes, edits, checks or delivers a paid-social ad for a client: a video, static, carousel, poster or audio ad, a set of test variants, a speculative mockup for a prospect, or a monthly creative pack. Also use it when work feels generic, lifeless or AI-made, or when a client note asks for a new version.

## Invariant

No ad reaches a client unless it passed the concept gate before production and the creative quality gate after it, every claim in it came from the client, its export matches the placement spec, and a person has watched and listened to the final file. Delivered versions are never overwritten.

## Failure pattern

- **Format without an idea.** "Show the product and list benefits" passes every technical check and still scores 0 on idea, truth and distinctiveness.
- **Polishing a failed idea.** Grading, sound and pacing fix craft lines; only a new idea fixes concept lines.
- **Self-scoring.** A model scoring its own work scores high.
- **Invisible defects.** An AI editor cannot hear; loud music under a voice, a clipped peak or a robotic voice ships unless measured and heard.
- **Variant sets that are one ad.** Five colour swaps read as the same creative to the platform and the viewer.
- **Stale specs.** Safe zones, durations and sizes change; memory is wrong within months.
- **Invented claims.** A number, testimonial or price the client never gave.

## Recommended method

Follow the eleven-step workflow in the [ad-creative-playbook kit](../ad-creative-playbook/SKILL.md): intake, compliance pre-check, three to five concepts plus a look bible, plan, asset prep, speech timing, stills first, render in chunks, sound, checks, delivery with a manifest and a delivery note. Read `01-craft/house-rules` first; route by task through the playbook's table.

Score every finished ad on the ten-line scorecard (idea, truth, distinctive, first second, feeling, picture craft, sound, rhythm, clarity, honesty; 0–3 each), preferably filled in by a second model or a person who did not make it:

- any 0 on idea, picture craft, clarity or honesty: reject;
- under 21 of 30: rework before anyone outside sees it;
- 21–25: ship only as a test variant;
- 26 or more: lead creative.

Then the human tests: one-second, mute, blind brand, retell, scroll, "was this AI?", and cringe. Three people from the target market beat ten colleagues.

When no generator is reachable, or the film must be exactly re-renderable, build it in code with [code-driven-ad-video](../code-driven-ad-video/SKILL.md). For prospect mockups, add [spec-ad-mockups](../spec-ad-mockups/SKILL.md).

## Discriminating checks

The playbook ships these scripts; run them on the final file, not on working renders:

- `scripts/validate_export.py` against `05-platform-specs/specs.json` for each placement.
- `scripts/pacing_report.py --profile ad`: first clear change by 1 s, no dead stretches.
- `scripts/loudness_check.py`: voice near −16 LUFS, music far under it, true peak at or below −1 dBTP.
- `scripts/safe_zone_overlay.py`: no text, logo or face under the interface.
- `scripts/variant_similarity.py` across the set before upload.
- `scripts/contact_sheet.sh`: frames from every scene of the delivered file.
- A second transcription of the final audio matches the script word for word.

## Common traps

- Generating people. Real people and real product, or AI that is the point of the idea and disclosed.
- Copying a reference's artwork, characters or text instead of its style.
- Assuming language, currency or legal clearance from the home market instead of the brief's market block.
- Fast cuts for their own sake. Average shot length under about 2.5 s can feel frantic; one client said "fast cuts bother the mind".
- Delivery notes that skip what was added unasked or what could not be checked.

## Evidence

Distilled from a 90-file ad production playbook built across finished client and portfolio jobs (founder videos, solar and robotics explainers, a studio promo, a phone-shot creator ad, motion-graphics films), each case study recording exact numbers. Related: [validated-multimodal-generation](../validated-multimodal-generation/SKILL.md), [visual-motion-constraints](https://github.com/vanshulgoyal101/skills/blob/d2ab1bdb01a8041d6928718c6c254fc67d794682/skills/visual-motion-constraints.md), [verification-gates](../verification-gates/SKILL.md).
