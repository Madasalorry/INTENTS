# Audio Assets for Military Radio Voice Generation

This directory contains reference materials and scripts for generating military radio-style audio using Applio (RVC voice conversion).

## Files

### Reference Materials
- **`original_military_radio_clip.mp3`** — Source audio (Gen Kill military radio chatter)
  - Style reference: cadence, radio filter, squelch clicks, carrier noise
  - Duration: ~30 seconds of Hitman call sign traffic
  - Use: Voice training/style matching for Applio RVC model

- **`original_transcript.txt`** — Transcript of reference clip
  - Includes timestamps, speaker labels, and style notes
  - Standard military radio phrases and vocabulary
  - Radio artifacts (squelch, clicks, static) descriptions

### Generation Targets
- **`new_santa_tracking_script.txt`** — New 30-second script
  - GiftSwap team tracking Santa_Actual
  - Only GiftSwap voices heard; GiftSwap_3 is sole relay to ChimneySweep
  - Military terminology: grid references, call signs, radio discipline
  - Should match original radio style and cadence

### Setup & Configuration
- **`claude_prompt_install_applio.md`** — Original installation notes

## Workflow

### Step 1: Setup Applio
```bash
bash scripts/setup-applio.sh
```

### Step 2: Prepare Voice Model
1. Use `original_military_radio_clip.mp3` as reference
2. Train or download RVC model for military radio voice (if needed)
3. Place model at `tools/applio/models/military_radio_model.pth`

### Step 3: Generate Audio
```bash
cd tools/applio
source venv/bin/activate

# Example: Convert script to military radio style
python inference_cli.py \
  --input script_audio_synthesized.wav \
  --output santa_tracking_converted.wav \
  --model models/military_radio_model.pth \
  --pitch 0 \
  --voice-ratio 0.7
```

### Step 4: Post-Process (Radio Effects)
- Band-limit to 300Hz–3.5kHz
- Add squelch clicks between lines
- Add light static/carrier noise
- Apply compression and normalization
- Target format: MP3, 16kHz, mono

## Style Guidelines

**From original clip:**
- **Cadence:** Clipped, short-burst transmissions
- **Phrases:** "how you read me now?", "loud and clear", "Roger", "Solid copy", "be advised", "out", "over"
- **Delivery:** Procedural, slightly casual under radio filter
- **Radio effects:** Squelch pops, static, carrier clicks between lines

**Apply to new script:**
- Match timing and pacing to reference
- Keep military terminology consistent
- Ensure radio artifacts match original style
- Maintain professional radio discipline tone

## Tools & Resources

- **Applio:** `/home/user/INTENTS/tools/applio/`
- **Setup docs:** `tools/applio/INTENTS_SETUP.md`
- **CLI wrapper:** `tools/applio/inference_cli.py`
- **Setup script:** `scripts/setup-applio.sh`

## Next Steps

1. Confirm Applio installation complete
2. Download/prepare military radio voice model
3. Generate synthetic speech from new script
4. Apply RVC voice conversion
5. Post-process with radio effects
6. Output: `santa_tracking_generated.mp3` (military radio style)

---

**Created:** 2026-11-30  
**Status:** Audio assets ready, Applio installation in progress
