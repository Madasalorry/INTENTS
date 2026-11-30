#!/usr/bin/env python3
"""
Simple military radio audio generation using edge-tts + radio effects.
No complex voice models needed - focuses on radio artifacts and effects.
"""

import sys
import asyncio
import logging
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

# Setup logging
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


async def synthesize_text(text: str, speaker: str = "en-US-Standard-A") -> np.ndarray:
    """Synthesize text using edge-tts."""
    try:
        from edge_tts import Communicate
        import io

        logger.info(f"  Synthesizing: {speaker}: {text[:60]}...")

        # Create audio stream
        communicate = Communicate(text=text, voice=speaker, rate="+10%")

        # Save to bytes buffer
        audio_buffer = io.BytesIO()
        async for chunk in communicate.stream():
            if chunk['type'] == 'audio':
                audio_buffer.write(chunk['data'])

        # Convert bytes to audio
        audio_buffer.seek(0)
        import wave
        with wave.open(audio_buffer, 'rb') as wav:
            sr = wav.getframerate()
            audio_data = wav.readframes(wav.getnframes())
            audio = np.frombuffer(audio_data, dtype=np.int16).astype(np.float32) / 32768.0

        return audio, sr

    except Exception as e:
        logger.warning(f"  TTS failed: {e}, using silence")
        return np.zeros(16000), 16000


def apply_radio_processing(audio: np.ndarray, sr: int) -> np.ndarray:
    """Apply military radio voice processing."""
    logger.info("  Applying radio processing...")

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
    logger.info("  Adding squelch and static effects...")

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

    # Add occasional static bursts (simulate background noise between transmissions)
    num_bursts = max(1, len(audio) // (sr // 2))  # 1 burst per 0.5 seconds
    for _ in range(num_bursts):
        pos = np.random.randint(0, len(audio) - sr // 10)
        burst_len = int(np.random.uniform(0.02, 0.05) * sr)
        if pos + burst_len < len(audio):
            burst_level = np.random.uniform(0.01, 0.03)
            audio[pos:pos + burst_len] += np.random.randn(burst_len) * burst_level

    return audio


async def generate_script_audio(lines: list[dict], sr: int = 16000) -> np.ndarray:
    """Generate audio for all script lines with radio effects."""

    all_audio = []

    # Optimize edge-tts voice selection per speaker
    voice_map = {
        'GiftSwap_1': 'en-US-BrianNeural',      # Deep male
        'GiftSwap_2': 'en-US-AndrewNeural',     # Different male
        'GiftSwap_3': 'en-US-BrianNeural',      # Another deep male
        'ChimneySweep': 'en-US-AndrewNeural',
        'NEW SCRIPT': 'en-US-BrianNeural',      # Narrator
    }

    for i, line_info in enumerate(lines):
        speaker = line_info['speaker']
        text = line_info['text']

        # Select voice
        voice = voice_map.get(speaker, 'en-US-Standard-A')

        # Synthesize line
        try:
            audio, _ = await synthesize_text(text, voice)
        except Exception as e:
            logger.warning(f"TTS failed for {speaker}: {e}")
            # Create silence as fallback
            duration = len(text.split()) * 0.4  # ~0.4s per word
            audio = np.zeros(int(duration * sr))

        # Apply radio processing to this line
        audio = apply_radio_processing(audio, sr)

        # Add squelch effects
        audio = add_squelch_effects(audio, sr)

        all_audio.append(audio)

        # Add silence between lines (100ms)
        all_audio.append(np.zeros(int(0.1 * sr)))

        logger.info(f"  [{i+1}/{len(lines)}] {speaker}")

    # Concatenate all audio
    if not all_audio:
        logger.error("No audio generated!")
        return np.array([])

    full_audio = np.concatenate(all_audio)

    # Final normalization
    if np.max(np.abs(full_audio)) > 0:
        full_audio = full_audio / np.max(np.abs(full_audio)) * 0.95

    return full_audio


async def main():
    import argparse

    parser = argparse.ArgumentParser(description="Generate military radio audio")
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

    logger.info("🎙️ Generating audio...")
    audio = await generate_script_audio(lines, sr=16000)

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
    exit_code = asyncio.run(main())
    sys.exit(exit_code)
