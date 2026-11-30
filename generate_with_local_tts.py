#!/usr/bin/env python3
"""
Military radio audio generation using local TTS (pyttsx3).
No network required, works offline with synthesized voices.
"""

import sys
import os
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

# Add Applio to path for dependencies
applio_path = Path("/home/user/INTENTS/tools/applio")
sys.path.insert(0, str(applio_path))

import pyttsx3
import logging

logging.basicConfig(level=logging.INFO, format='%(message)s')
logger = logging.getLogger(__name__)


def parse_script(script_path: str) -> list[dict]:
    """Parse military radio script: Speaker: Text"""
    lines = []
    with open(script_path, 'r') as f:
        for line in f:
            line = line.strip()
            if ':' in line and not line.startswith('#') and not line.startswith('Notes'):
                try:
                    speaker, text = line.split(':', 1)
                    if text.strip():
                        lines.append({
                            'speaker': speaker.strip(),
                            'text': text.strip()
                        })
                except:
                    pass
    return lines


def synthesize_with_pyttsx3(text: str, speaker_id: int = 0, speed: int = 150) -> np.ndarray:
    """
    Synthesize text using pyttsx3 (offline local TTS).

    Args:
        text: Text to synthesize
        speaker_id: Voice index (0-N depending on available voices)
        speed: Speech rate (100-200, typical 150)

    Returns:
        Audio array at 22050 Hz
    """
    try:
        engine = pyttsx3.init()

        # Set properties
        engine.setProperty('rate', speed)  # Speed
        engine.setProperty('volume', 0.9)  # Volume (0.0 to 1.0)

        # Try to set voice
        voices = engine.getProperty('voices')
        if speaker_id < len(voices):
            engine.setProperty('voice', voices[speaker_id].id)
            logger.info(f"    Using voice: {voices[speaker_id].name}")

        # Save to temporary file
        temp_wav = "/tmp/tts_temp_audio.wav"
        engine.save_to_file(text, temp_wav)
        engine.runAndWait()

        # Load audio
        if os.path.exists(temp_wav):
            audio, sr = sf.read(temp_wav)
            if audio.ndim > 1:
                audio = audio[:, 0]  # Convert to mono if stereo
            # Resample to 16kHz for consistency
            if sr != 16000:
                from librosa import resample
                audio = resample(audio, orig_sr=sr, target_sr=16000)
            os.remove(temp_wav)
            return audio, 16000
        else:
            logger.warning(f"    TTS failed to create file")
            return np.array([]), 16000

    except Exception as e:
        logger.warning(f"    TTS synthesis failed: {e}")
        return np.array([]), 16000


def apply_radio_processing(audio: np.ndarray, sr: int) -> np.ndarray:
    """Apply military radio voice processing."""

    # 1. Band-limit to 300Hz - 3.5kHz (typical radio bandwidth)
    nyquist = sr / 2
    low_norm = 300 / nyquist
    high_norm = min(3500 / nyquist, 0.99)

    sos = signal.butter(4, [low_norm, high_norm], btype='band', output='sos')
    audio = signal.sosfilt(sos, audio)

    # 2. Add compression (reduce dynamic range for radio effect)
    threshold = 0.3
    ratio = 3.0
    mask = np.abs(audio) > threshold
    audio[mask] = np.sign(audio[mask]) * (threshold + (np.abs(audio[mask]) - threshold) / ratio)

    # 3. Add slight distortion (radio crackle)
    audio = audio * 0.8  # Reduce level for headroom
    saturation = np.tanh(audio * 1.5) * 0.9
    audio = audio * 0.5 + saturation * 0.5

    # 4. Normalize
    if np.max(np.abs(audio)) > 0:
        audio = audio / np.max(np.abs(audio)) * 0.9

    return audio


def add_squelch_effects(audio: np.ndarray, sr: int) -> np.ndarray:
    """Add radio squelch clicks and static bursts."""

    # Squelch click at start (brief white noise burst)
    click_len = int(0.03 * sr)  # 30ms
    click_level = 0.08
    click = np.random.randn(click_len) * click_level

    # Fade envelope for click
    fade_samples = int(0.005 * sr)  # 5ms fade
    fade = np.linspace(0, 1, fade_samples)
    click[:fade_samples] *= fade
    click[-fade_samples:] *= fade[::-1]

    # Insert click
    if len(audio) > click_len:
        audio[:click_len] += click

    # Add occasional static bursts
    num_bursts = max(1, len(audio) // (sr // 2))
    for _ in range(num_bursts):
        pos = np.random.randint(0, len(audio) - sr // 10)
        burst_len = int(np.random.uniform(0.02, 0.05) * sr)
        if pos + burst_len < len(audio):
            burst_level = np.random.uniform(0.01, 0.03)
            audio[pos:pos + burst_len] += np.random.randn(burst_len) * burst_level

    return audio


def generate_script_audio(lines: list[dict], sr: int = 16000) -> np.ndarray:
    """Generate audio for all script lines with radio effects."""

    all_audio = []

    # Voice rotation for different speakers
    voice_map = {
        'GiftSwap_1': 0,  # First voice (typically male)
        'GiftSwap_2': 1,  # Second voice (if available)
        'GiftSwap_3': 0,  # Reuse first
        'ChimneySweep': 1,  # Reuse second
        'NEW SCRIPT': 0,
    }

    for i, line_info in enumerate(lines):
        speaker = line_info['speaker']
        text = line_info['text']

        # Select voice
        voice_id = voice_map.get(speaker, 0)

        # Synthesize line
        logger.info(f"  [{i+1}/{len(lines)}] {speaker}: {text[:50]}...")
        audio, _ = synthesize_with_pyttsx3(text, speaker_id=voice_id, speed=160)

        if len(audio) == 0:
            logger.warning(f"    Failed, using silence")
            # Fallback: create silence placeholder
            duration = len(text.split()) * 0.4
            audio = np.zeros(int(duration * sr))

        # Apply radio processing to this line
        audio = apply_radio_processing(audio, sr)

        # Add squelch effects
        audio = add_squelch_effects(audio, sr)

        all_audio.append(audio)

        # Add silence between lines (100ms)
        all_audio.append(np.zeros(int(0.1 * sr)))

    # Concatenate all audio
    if not all_audio:
        logger.error("No audio generated!")
        return np.array([])

    full_audio = np.concatenate(all_audio)

    # Final normalization
    if np.max(np.abs(full_audio)) > 0:
        full_audio = full_audio / np.max(np.abs(full_audio)) * 0.95

    return full_audio


def main():
    import argparse

    parser = argparse.ArgumentParser(description="Generate military radio audio with local TTS")
    parser.add_argument("--script", required=True, help="Script file path")
    parser.add_argument("--output", required=True, help="Output audio path")

    args = parser.parse_args()

    script_path = Path(args.script)
    output_path = Path(args.output)

    if not script_path.exists():
        logger.error(f"Script not found: {script_path}")
        return 1

    output_path.parent.mkdir(parents=True, exist_ok=True)

    logger.info(f"📖 Reading script: {script_path}")
    lines = parse_script(str(script_path))
    logger.info(f"Found {len(lines)} lines from {len(set(l['speaker'] for l in lines))} speakers\n")

    logger.info("🎙️ Generating audio with local TTS (pyttsx3)...")
    audio = generate_script_audio(lines, sr=16000)

    if len(audio) == 0:
        logger.error("Audio generation failed")
        return 1

    duration = len(audio) / 16000
    logger.info(f"\n✓ Audio generated ({duration:.1f} seconds)\n")

    # Save as WAV first
    wav_path = output_path.with_suffix('.wav')
    logger.info(f"💾 Saving WAV: {wav_path}")
    sf.write(str(wav_path), audio, 16000)

    # Convert to MP3 using FFmpeg
    mp3_path = output_path.with_suffix('.mp3')
    logger.info(f"🎵 Converting to MP3: {mp3_path}")

    import subprocess
    cmd = [
        'ffmpeg', '-i', str(wav_path),
        '-codec:a', 'libmp3lame',
        '-q:a', '2',
        '-y',
        str(mp3_path)
    ]

    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        logger.error(f"FFmpeg error: {result.stderr}")
        return 1

    # Clean up WAV
    wav_path.unlink()

    logger.info(f"✅ Complete! Output: {mp3_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
