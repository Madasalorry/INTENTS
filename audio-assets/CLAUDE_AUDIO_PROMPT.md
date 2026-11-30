# Prompt for Claude – Generate Santa_Actual Pursuit Audio

## CRITICAL VOICE REQUIREMENTS
- ALL voices MUST be cloned / originated from the source military radio chatter audio file provided in this repo.
- NO Stephen Hawking style voices.
- NO vocoders.
- NO synthetic/robotic TTS voices.
- Voice modelling must be authentic: match the original cadence, radio filtering, squelch, background noise, and natural military radio delivery from the Generation Kill end-credits style source material.
- Use **Applio** (local install) to generate the audio from the cloned voices.

## Local Applio Access (Mac)
Applio 3.2.0 is installed locally. Use the following from the Applio directory:

```bash
cd ~/Downloads/Applio-3.2.0   # adjust path if different
source .venv/bin/activate     # if venv exists
bash run-applio.sh            # launches GUI
```

CLI inference example (after a model is trained):
```bash
python core.py infer \
  --input-path "input.wav" \
  --output-path "output.wav" \
  --pth-path "logs/ModelName/ModelName.pth" \
  --index-path "logs/ModelName/ModelName.index"
```

TTS + RVC conversion:
```bash
python core.py tts \
  --tts-text "script line here" \
  --output-rvc-path "converted.wav" \
  --pth-path "logs/ModelName/ModelName.pth" \
  --index-path "logs/ModelName/ModelName.index"
```

## Source materials
- Script: `audio-assets/santa_actual_pursuit_script.md`
- Combined scripts: `audio-assets/claude_combined_scripts.md`
- Original style reference: Generation Kill S01E03 end-credits radio chatter
- Source audio for cloning: `audio-assets/original_military_radio_clip.mp3`

## Output
- Generate a single ~30–60 second MP3 of the full script.
- Preserve natural pauses, radio clicks/squelch between transmissions.
- Output file: `audio-assets/santa_actual_pursuit_final.mp3`

## Paths (relative to INTENTS repo root)
- Script: `audio-assets/santa_actual_pursuit_script.md`
- Combined: `audio-assets/claude_combined_scripts.md`
- This prompt: `audio-assets/CLAUDE_AUDIO_PROMPT.md`
- Source audio (for cloning): `audio-assets/original_military_radio_clip.mp3`
- Output location: `audio-assets/santa_actual_pursuit_final.mp3`
