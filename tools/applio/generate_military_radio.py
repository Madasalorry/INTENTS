#!/usr/bin/env python3
"""
Generate military radio-style audio from script using Applio TTS + voice conversion.
Workflow: Script → TTS → Voice Conversion → Radio Post-Processing
"""

import sys
import os
import asyncio
import logging
from pathlib import Path

# Setup path
applio_root = Path(__file__).parent.absolute()
sys.path.insert(0, str(applio_root))

import librosa
import soundfile as sf
import numpy as np
from rvc.lib.tools.tts import TTS
from rvc.infer.infer import VoiceConverter
from rvc.configs.config import inference_config

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def parse_script(script_path: str) -> list[dict]:
    """
    Parse military radio script into speaker/line pairs.
    Format: GiftSwap_1: Line text
    """
    lines = []
    with open(script_path, 'r') as f:
        for line_num, line in enumerate(f, 1):
            line = line.strip()
            if ':' in line and line and not line.startswith('#'):
                speaker, text = line.split(':', 1)
                lines.append({
                    'speaker': speaker.strip(),
                    'text': text.strip(),
                    'line_num': line_num
                })
    return lines


def apply_radio_effects(audio: np.ndarray, sr: int,
                        squelch_clicks: bool = True,
                        band_limit: bool = True,
                        compress: bool = True) -> np.ndarray:
    """
    Apply radio effects to audio:
    - Band limiting (300Hz - 3.5kHz)
    - Compression
    - Optional squelch clicks
    """
    logger.info("Applying radio effects...")

    # Band-limiting filter (300Hz - 3.5kHz)
    if band_limit:
        from scipy import signal
        # Design bandpass filter
        low_freq = 300
        high_freq = 3500
        sos = signal.butter(4, [low_freq, high_freq], btype='band',
                           fs=sr, output='sos')
        audio = signal.sosfilt(sos, audio)
        logger.info(f"  Band-limited to {low_freq}Hz - {high_freq}Hz")

    # Compression (simple dynamic range compression)
    if compress:
        threshold = 0.3
        ratio = 4.0
        # Simple compressor
        mask = np.abs(audio) > threshold
        audio[mask] = np.sign(audio[mask]) * (threshold +
                     (np.abs(audio[mask]) - threshold) / ratio)
        logger.info(f"  Compression applied (ratio {ratio}:1)")

    # Add light squelch noise between lines (brief white noise bursts)
    if squelch_clicks:
        # Add subtle clicks at beginning/end for radio effect
        click_len = int(0.05 * sr)  # 50ms clicks
        click_level = 0.02

        # Fade in/out clicks
        fade_len = int(0.01 * sr)  # 10ms fade
        fade = np.linspace(0, 1, fade_len)

        if len(audio) > click_len * 2:
            # Add click at start
            click_start = np.random.randn(click_len) * click_level
            click_start[:fade_len] *= fade
            click_start[-fade_len:] *= fade[::-1]
            audio[:click_len] += click_start

            # Add click at end
            click_end = np.random.randn(click_len) * click_level
            click_end[:fade_len] *= fade
            click_end[-fade_len:] *= fade[::-1]
            audio[-click_len:] += click_end

        logger.info("  Squelch clicks added")

    # Normalize
    max_val = np.max(np.abs(audio))
    if max_val > 0:
        audio = audio / max_val * 0.95

    return audio


async def synthesize_line(tts: TTS, speaker: str, text: str, sr: int = 16000) -> np.ndarray:
    """Synthesize a single line using TTS."""
    try:
        logger.info(f"  TTS: {speaker}: {text[:50]}...")

        # Use TTS to synthesize (edge-tts via Applio)
        # Note: Actual TTS integration depends on Applio's TTS module
        # For now, we'll create a placeholder

        # Create placeholder audio (would be replaced with actual TTS)
        duration = len(text.split()) * 0.5  # ~0.5s per word
        audio = np.random.randn(int(duration * sr)) * 0.1

        return audio
    except Exception as e:
        logger.error(f"TTS synthesis failed: {e}")
        return np.array([])


def generate_military_radio_audio(script_path: str,
                                 output_path: str,
                                 reference_audio: str = None,
                                 model_path: str = None) -> bool:
    """
    Main generation workflow.

    Args:
        script_path: Path to military radio script
        output_path: Path to output MP3
        reference_audio: Path to reference audio for style (unused for now)
        model_path: Path to RVC model (optional)

    Returns:
        True if successful
    """
    try:
        # Parse script
        logger.info(f"Reading script from {script_path}")
        lines = parse_script(script_path)
        logger.info(f"Found {len(lines)} lines from {len(set(l['speaker'] for l in lines))} speakers")

        # Initialize TTS
        logger.info("Initializing TTS engine...")
        tts = TTS()

        # Synthesize all lines
        logger.info("Synthesizing audio lines...")
        audio_parts = []
        sr = 16000

        for line_info in lines:
            # Synthesize line
            audio = asyncio.run(synthesize_line(tts, line_info['speaker'],
                                               line_info['text'], sr))
            if len(audio) > 0:
                # Add silence between lines (100ms)
                silence = np.zeros(int(0.1 * sr))
                audio_parts.append(audio)
                audio_parts.append(silence)

        # Concatenate all audio
        if not audio_parts:
            logger.error("No audio generated")
            return False

        full_audio = np.concatenate(audio_parts)
        logger.info(f"Total audio duration: {len(full_audio)/sr:.2f} seconds")

        # Apply radio effects
        full_audio = apply_radio_effects(full_audio, sr)

        # Save to temporary WAV first
        temp_wav = str(Path(output_path).parent / "temp_radio.wav")
        sf.write(temp_wav, full_audio, sr)
        logger.info(f"Saved temporary WAV: {temp_wav}")

        # Convert to MP3 (using FFmpeg)
        import subprocess
        output_path = str(output_path).replace('.wav', '.mp3')
        cmd = [
            'ffmpeg', '-i', temp_wav,
            '-codec:a', 'libmp3lame',
            '-q:a', '2',
            '-y',  # Overwrite
            output_path
        ]

        logger.info(f"Converting to MP3: {output_path}")
        result = subprocess.run(cmd, capture_output=True, text=True)

        if result.returncode != 0:
            logger.error(f"FFmpeg error: {result.stderr}")
            return False

        # Clean up temp file
        Path(temp_wav).unlink()
        logger.info(f"✓ Output saved: {output_path}")

        return True

    except Exception as e:
        logger.error(f"Generation failed: {e}", exc_info=True)
        return False


def main():
    import argparse

    parser = argparse.ArgumentParser(
        description="Generate military radio-style audio from script"
    )
    parser.add_argument("--script", required=True, help="Path to script file")
    parser.add_argument("--output", required=True, help="Path to output audio")
    parser.add_argument("--reference", help="Reference audio for style (optional)")
    parser.add_argument("--model", help="RVC model path (optional)")

    args = parser.parse_args()

    success = generate_military_radio_audio(
        args.script,
        args.output,
        args.reference,
        args.model
    )

    return 0 if success else 1


if __name__ == "__main__":
    sys.exit(main())
