# Master prompt template

A fill-in prompt that briefs any AI editor or ad generator in one message. Each format skill in `02-video-formats/` has its own tuned version. This is the general one.

Delete the lines that do not apply. Keep the section names: they make the prompt easy to follow and easy to change.

```
Make a [format: talking-head ad / voice-over ad / presenter reel / motion graphics film / explainer / tour / image ad / carousel / audio ad]
for [brand], [one line on what the brand does].

OUTPUT
[Size, for example 1080x1920], [fps] fps, [length] seconds, for [platform and placement].
Keep all text, logos and faces inside the safe zone: top 14 percent, bottom 35 percent and 6 percent on each side stay clear.

MARKET
Audience country: [country]. Language: [tag, for example en-US, es-MX, ar-AE]. Currency written as: [example].
Use local number, date and phone formats. People and places in the visuals should fit this market.
Write the copy for this market, do not translate word for word. A native speaker will review it.

MESSAGE
The one thing the viewer should remember: "[sentence]".
The action: [call / message / visit / book / buy], shown as [button / typed keyword / contact line].

INPUTS
[Attached files, and what each one is.]
Reference: [file]. I like its [caption style / transitions / pace / layout]. Take its style, not its artwork, text or people.

BRAND
Colours: background [hex], text [hex], accent [hex], alert [hex].
Fonts: [heading], [body], [emphasis].
Logo: the attached file. Do not redraw it. Place it high in a corner and keep it still.
These stay identical on everything: [logo, phone, address, tagline].

VOICE AND TIMING
[Use the attached voice / generate a voice line by line with [voice]].
Transcribe it and time every word. Cut pauses to about [0.5] seconds and hide each cut with B-roll or a small punch-in.
Voice speed: [1.0 / 1.15].

HOOK
First 3 seconds: [pattern and exact text]. Something must change on screen inside the first second.

PICTURE
[Shot plan, or: one shot per idea, shots average more than 2.5 seconds.]
Every shot has a slow zoom. Transitions are smooth, eased, about 0.8 seconds, and continue the zoom direction. No whip cuts, shake or white flashes.
B-roll where the speaker looks away, with a mix of different people.

TEXT ON SCREEN
Captions: [system], word-synced, [font], with [how key words are emphasised].
Use the speaker's own words. Do not add any claim that is not in the script.

GRAPHICS, MATCHED TO WHAT IS SAID
- Numbers: counters.
- Lists: one tile or chip per item, each on its word.
- [Other mappings.]
One accent colour per idea. No invented statistics. Real logos and real work only.

END
[The attached outro / an end card with logo, tagline, one action and the contact line.] Hold 2 seconds after the last word.

SOUND
Voice first, at about -16 LUFS. Music: [my track / an original light bed, [style], [bpm]], at about 14 percent of the voice, starting its groove at "[turn word]" and lifting on the end card. Sound effects on the graphics, very soft.

CREATIVE STANDARD
The idea in one sentence: [we see ... then ...]. The feeling: [one word]. The look: [paste the prompt line from the look bible]. The one bold choice: [what a viewer would describe to a friend]. First frame: [describe it, already moving]. Use real footage and the real product. Generate only [what cannot be shot], and finish it so it does not look generated. No stock phrases, no slow drift on every shot, no identical entrances. Give me three concepts that differ in buyer, angle and visual world before you build anything.

QUALITY
[Upscale and clean the face, keep the original colours.] Check a still from every scene for clipped or overlapping text before the full render. Measure the audio levels.

RULES
No stock footage. No invented numbers, prices, testimonials or contact details. Flag any claim you cannot verify. Label AI-generated media.

DELIVER
One MP4 [per placement]. Tell me: the length and size, what you took from the reference, what you added yourself, what you left out and why, what I must check (I know you cannot hear the audio), and at most three questions.
```

## Follow-up prompts that finish a job

- "At [time], [one change]." One change per message, named by its time.
- "Score this against the creative scorecard without mercy, list every tell you can find, and say what you would change first."
- "This feels generic. Keep the message, replace the idea. Give me five new one-line ideas using different moves."
- "Run the pacing report and fix the dead stretches."
- "Add music that suits this video and light SFX. Keep them soft. The voice comes first."
- "Reduce the music to 60 percent and the SFX to 50 percent of the current level."
- "Set the speed to 1.15x and make the transitions smoother, with gentle zooms."
- "Use this exact font for the highlighted words." (attach a screenshot)
- "Give me this in 4K. Clean up the face and raise the quality. Keep the colours as they are." (last)
- "Give me every on-screen text with its timestamp."
- "Export for [placement list] and give me the manifest."
