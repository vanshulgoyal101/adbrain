# Ad creative playbook

A nested library of skills for making ads on demand: video, image and audio, from the client brief to the file that goes to Meta, TikTok, YouTube Shorts or Spotify.

It is written from real jobs: Solaride (solar), Flowing Indian (rope flow), eyyditors (studio films), Terafac (industrial AI), AdBrain (promo film), a crypto seed phrase reel and a long documentary-style explainer. Where a number appears, it is the number that was used and accepted on a real job, unless the text says it is a platform figure or a house default.

## Who it is for

- **An AI model or agent** that has to make an ad. Give it the root `SKILL.md`. It routes to the right sub-skill.
- **A software pipeline** that generates ads on demand. `00-system/pipeline-overview` maps each stage to a skill, a data contract in `templates/` and a check in `scripts/`.
- **A person** who wants to brief an AI editor well. `templates/master-prompt.md` is the fill-in prompt.

## Layout

```
ad-creative-playbook/
  SKILL.md                         router: which skill to read for which task
  README.md                        this file
  00-system/
    pipeline-overview/             the stages, the gates, the data that flows between them
    client-brief-and-brand-kit/    what to collect from a client and how to store it
    competitor-and-market-research/ ad libraries, swipe file, category map, competing tools
    concept-development/           from a real buyer truth to original ideas and a diverse set
    art-direction/                 look bible, visual languages, one bold choice
    creative-quality-gate/         what slop is, the tells, the scorecard, the tests
    effectiveness-evidence/        what platforms, papers and research say, with sources
    creative-strategy/             angle, hook, structure, length, call to action
    ad-copywriting/                scripts, on-screen text, platform copy fields
    localisation-and-markets/      any country and language: scripts, currency, voices, regional rules
    generative-asset-prompts/      prompts for image, video, voice and music generators
    compliance-and-rights/         platform policy, claims, AI labels, music and likeness rights
    variants-and-testing/          how to produce and name versions for testing
    publishing-handoff/            export matrix, manifest, upload notes for the ads APIs
    frontier-watch/                what to monitor, monthly routine, model test harness, dated model and tool references
  01-craft/
    house-rules/                   rules for every job
    reference-style-matching/      how to study a reference and carry its style over
    render-pipeline/               how frames are made (HTML engine, Python engine)
    footage-prep/                  probe, HDR, frame rate, upscale, face restore, stabilise, grade
    speech-and-timing/             transcription, word timing, pause trimming, speed, AI voice
    captions-and-type/             seven caption systems, fonts, safe zones
    motion-and-transitions/        easing, entrances, camera moves, transitions
    graphics-components/           counters, stamps, chips, cards and the rest
    music-and-sfx/                 original score, SFX map, mix levels
    hooks-and-outros/              the first 3 seconds and the last 3
    editing-rhythm/                attention map, pattern breaks, pacing profiles
    sound-design/                  voice direction, room and object sound, silence, brand sounds
    generative-video-craft/        directing video models: shot list, start frames, reject list
    generative-image-craft/        real product on generated plates, photographer-style prompts
    finishing-and-texture/         making generated or rendered material feel shot or hand-made
    qa-and-delivery/               checks, export settings, delivery note
  02-video-formats/                nine video recipes
  03-image-formats/                image ad, carousel, posters and banners
  04-audio-formats/                audio-only ad
  05-platform-specs/               meta.md, tiktok.md, other-platforms.md, specs.json
  06-case-studies/                 what was built, with exact numbers
  scripts/                         tested helpers (list below)
  templates/                       JSON contracts and note templates
```

## Scripts

All were run on test media on 25 Dec 2026. They need `ffmpeg`, `ffprobe`, Python 3 with `opencv-python`, `numpy`, `Pillow` and, for the page filming script, `playwright` with Chrome.

| Script | What it does |
|---|---|
| `probe_media.sh` | Facts about a file: size, frame rate, HDR or not, variable frame rate warning |
| `hdr_to_sdr.sh` | Converts HDR phone footage to normal colour |
| `shot_quality.py` | Scores clips for sharpness and shake, so weak B-roll is dropped early |
| `find_pauses.py` | Finds pauses in speech, builds a cut list, can render the trimmed audio |
| `render_html_frames.py` | Films a seekable HTML page into MP4, in chunks, with optional motion blur |
| `loudness_check.py` | Measures voice, music, SFX and mix, and gives the gain change to hit house levels |
| `contact_sheet.sh` | Tiles frames from chosen times into one picture for review |
| `safe_zone_overlay.py` | Draws a placement's unsafe zones over a frame |
| `validate_export.py` | Checks a finished video, image or audio file against a placement |
| `pacing_report.py` | Cuts, shot lengths, time to first change, energy per second, dead stretches, against a pacing profile |
| `variant_similarity.py` | Compares a set of ads and flags pairs that read as the same creative |
| `finish_film_look.sh` | Soften, colour trim, optional vignette and camera weave, then grain, for over-clean footage or stills |

## What is verified and what is not

- **Craft numbers** (levels, timings, fonts, easing, pipeline settings) come from finished jobs. They are choices that worked, not laws.
- **Platform figures** in `05-platform-specs/` were checked on the web on 25 Dec 2026. Each one is marked official, secondary or house. They change often. Refresh them with the procedure in `05-platform-specs/README.md`.
- **Policy notes** in `00-system/compliance-and-rights` are a working summary, not legal advice. The platform's own policy page wins.
- **Markets.** The methods are market-neutral. Many examples come from Indian jobs in Hindi and Hinglish, and one from a product priced in Canadian dollars. `00-system/localisation-and-markets` turns any of them into the right version for another country or language.
- **Research claims** in `00-system/effectiveness-evidence` carry a source and a label: official, study, secondary or practitioner. Papers were read through abstracts, releases and summaries, not in full.
- **AI models** in `00-system/frontier-watch/references/model-landscape.md` come from third-party roundups dated December 2026. None was tested here.
- **Open-source tools** in `00-system/frontier-watch/references/open-source-toolbox.md` had their versions and licence strings read from the package registries on 25 Dec 2026. Stars, activity and code quality were not checked.
- **Competitors' ads** were not viewed while writing. The research skill gives the method and the libraries.
- **Creative quality** cannot be proved by a document. The gate, the tests and real campaign results decide.
- **Sound** was never judged by ear by the AI editor. Levels were measured, and a person listened before anything ran.

## Using it as a Claude skill

Claude accepts one `SKILL.md` per uploaded skill, so the library ships in two forms with the same content:

- **The plain folder** (`ad-creative-playbook-folder.zip`). Every sub-folder has its own `SKILL.md` with a name and a description. Use this form inside your software, with other AI tools, or in Claude Code. Any sub-folder can also be packaged and uploaded as a skill by itself.
- **The single skill** (`ad-creative-playbook.skill`). The sub-folder files are named `GUIDE.md`, and the root `SKILL.md` is the only skill file. It routes to the guides.

## Keeping it alive

- After each job, add or update a file in `06-case-studies/` with the exact numbers used.
- When a client corrects something, write the correction into the matching skill as a rule with the reason.
- Run the monthly routine in `00-system/frontier-watch`: specs, policy, models, libraries, swipe file, ban list, results.
- Refresh `05-platform-specs/specs.json` at least once a month, and at once when an upload is rejected for a spec reason.
- Client contact details are left out on purpose, so the folder can be shared. Keep them in each client's `brand-kit.json`.
