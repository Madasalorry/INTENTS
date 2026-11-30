# Prompt for Claude – Generate Santa_Actual Pursuit Audio

## CRITICAL VOICE REQUIREMENTS
- ALL voices MUST be cloned / originated from the source military radio chatter audio file provided in this repo (or the original recording referenced).
- NO Stephen Hawking style voices.
- NO vocoders.
- NO synthetic/robotic TTS voices.
- Voice modelling must be authentic: match the original cadence, radio filtering, squelch, background noise, and natural military radio delivery from the Generation Kill end-credits style source material.
- Use Applio (or equivalent voice cloning tool already set up in the INTENTS project) to generate the audio from the cloned voices.

## Source materials
- Script: `audio-assets/santa_actual_pursuit_script.md` (or current path)
- Original style reference: Generation Kill S01E03 end-credits radio chatter (transcript and structure used as framework)
- Source audio for cloning: place the original military radio recording in `audio-assets/source_military_chatter.mp3` (or use the existing file already in the repo)

## Output
- Generate a single ~30–60 second MP3 of the full script above.
- Preserve natural pauses, radio clicks/squelch between transmissions.
- Output file: `audio-assets/santa_actual_pursuit_final.mp3`

## Paths (relative to INTENTS repo root)
- Script: `audio-assets/santa_actual_pursuit_script.md`
- This prompt: `audio-assets/CLAUDE_AUDIO_PROMPT.md`
- Source audio (for cloning): `audio-assets/source_military_chatter.mp3` (upload if not present)
- Output location: `audio-assets/santa_actual_pursuit_final.mp3`
