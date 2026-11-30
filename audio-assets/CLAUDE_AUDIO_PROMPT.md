# Prompt for Claude – Generate Santa_Actual Pursuit Audio

## CRITICAL VOICE REQUIREMENTS
- ALL voices MUST be cloned / originated from the source military radio chatter audio file provided in this repo.
- NO Stephen Hawking style voices.
- NO vocoders.
- NO synthetic/robotic TTS voices.
- Voice modelling must be authentic: match the original cadence, radio filtering, squelch, background noise, and natural military radio delivery from the Generation Kill end-credits style source material.
- Use Applio (or equivalent voice cloning tool already set up in the INTENTS project) to generate the audio from the cloned voices.

## Source materials
- Script: `audio-assets/santa_actual_pursuit_script.md`
- Original style reference: Generation Kill S01E03 end-credits radio chatter (transcript and structure used as framework)
- Source audio for cloning: `audio-assets/original_military_radio_clip.mp3`

## Output
- Generate a single ~30–60 second MP3 of the full script above.
- Preserve natural pauses, radio clicks/squelch between transmissions.
- Output file: `audio-assets/santa_actual_pursuit_final.mp3`

## Paths (relative to INTENTS repo root)
- Script: `audio-assets/santa_actual_pursuit_script.md`
- This prompt: `audio-assets/CLAUDE_AUDIO_PROMPT.md`
- Source audio (for cloning): `audio-assets/original_military_radio_clip.mp3`
- Output location: `audio-assets/santa_actual_pursuit_final.mp3`
