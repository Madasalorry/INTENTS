# Claude Prompt: Install Applio (RVC) from GitHub for INTENTS Project

You are helping set up Applio so it is accessible and usable within the INTENTS project for voice conversion / voice cloning tasks (specifically matching military radio chatter style).

## Task
1. Install Applio from the official GitHub repository so it can be called / used by the INTENTS project.
2. Make the installation accessible (local path, virtual environment, CLI, or API endpoint as appropriate for INTENTS).
3. Verify the installation works.
4. Be ready to use the provided reference audio and scripts for voice conversion / generation.

## Official Repository
https://github.com/IAHispano/Applio

(Alternative desktop app if preferred: https://github.com/IAHispano/Applio-App)

## Installation Instructions (adapt to the environment)
- Clone the repo:
  ```bash
  git clone https://github.com/IAHispano/Applio.git
  cd Applio
  ```
- Follow the official README for dependencies (Python 3.10+, PyTorch with CUDA if available, FFmpeg, etc.).
- Prefer a clean virtual environment.
- Install requirements and any model downloads needed for inference.
- Expose a simple way to run inference (CLI preferred for INTENTS integration, or Gradio UI if useful).
- Document the exact commands and paths so INTENTS can call it later.

## Files Provided
The following files are available in the working directory / artifacts:
- `original_military_radio_clip.mp3` — Reference military radio chatter recording (style target)
- `original_transcript.txt` — Transcript of the original clip (first ~30s + style notes)
- `new_santa_tracking_script.txt` — New 30-second script in matching style (Santa tracking scenario with GiftSwap call signs)

Use these for:
- Training or reference for voice conversion if Applio supports it
- Style matching / testing generated audio against the original cadence and radio character
- Generating the new script in the style of the original clip (with radio clicks, static, and pauses)

## Success Criteria
- Applio is installed and runnable
- Path / command to invoke it is clearly reported
- Ability to process audio or generate speech using the reference clip style is confirmed
- Any errors are fixed and the setup is ready for INTENTS integration

Please proceed with the installation, report the final working commands/paths, and confirm readiness.
