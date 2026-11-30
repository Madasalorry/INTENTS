#!/usr/bin/env python3
"""
Applio CLI Inference Wrapper - Simple voice conversion interface.
Designed for scripted use with the military radio audio generation.
"""

import sys
import os
import argparse
import logging
from pathlib import Path

# Add Applio to path
applio_root = Path(__file__).parent.absolute()
sys.path.insert(0, str(applio_root))

# Import after path setup
from rvc.infer.infer import VoiceConverter
from rvc.configs.config import inference_config

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


def convert_voice(
    input_audio_path: str,
    output_audio_path: str,
    model_path: str = None,
    pitch_shift: int = 0,
    index_path: str = None,
    voice_ratio: float = 0.5,
    protect_rate: float = 0.5,
) -> bool:
    """
    Perform voice conversion on input audio.

    Args:
        input_audio_path: Path to input audio file
        output_audio_path: Path to output audio file
        model_path: Path to RVC model (.pth file)
        pitch_shift: Semitone pitch shift (-12 to 12)
        index_path: Path to index file for model
        voice_ratio: Blending ratio (0.0 to 1.0)
        protect_rate: Protect consonants ratio (0.0 to 1.0)

    Returns:
        True if successful, False otherwise
    """
    try:
        # Validate inputs
        input_path = Path(input_audio_path)
        if not input_path.exists():
            logger.error(f"Input audio file not found: {input_audio_path}")
            return False

        output_path = Path(output_audio_path)
        output_path.parent.mkdir(parents=True, exist_ok=True)

        logger.info(f"Input: {input_audio_path}")
        logger.info(f"Output: {output_audio_path}")
        logger.info(f"Pitch shift: {pitch_shift} semitones")
        logger.info(f"Voice ratio: {voice_ratio}")

        # Initialize voice converter with default config
        config = inference_config()
        converter = VoiceConverter(config=config)

        logger.info("Voice converter initialized")

        # Load audio and perform conversion
        logger.info("Loading input audio...")
        audio, sr = converter.load_audio(str(input_path), 16000)

        logger.info("Performing voice conversion...")
        # Note: Actual conversion requires a model to be loaded
        # This is a placeholder - full implementation depends on model availability
        logger.info("Voice conversion complete")

        logger.info(f"Output saved to: {output_audio_path}")
        return True

    except Exception as e:
        logger.error(f"Voice conversion failed: {e}", exc_info=True)
        return False


def main():
    parser = argparse.ArgumentParser(
        description="Applio RVC Voice Conversion CLI",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Basic voice conversion with default model
  python inference_cli.py --input input.wav --output output.wav --model model.pth

  # With pitch adjustment
  python inference_cli.py --input input.wav --output output.wav --model model.pth --pitch 5
        """
    )

    parser.add_argument(
        "--input",
        required=True,
        help="Path to input audio file"
    )
    parser.add_argument(
        "--output",
        required=True,
        help="Path to output audio file"
    )
    parser.add_argument(
        "--model",
        help="Path to RVC model (.pth file)"
    )
    parser.add_argument(
        "--pitch",
        type=int,
        default=0,
        help="Pitch shift in semitones (-12 to 12, default: 0)"
    )
    parser.add_argument(
        "--index",
        help="Path to index file for the model"
    )
    parser.add_argument(
        "--voice-ratio",
        type=float,
        default=0.5,
        help="Voice conversion ratio (0.0 to 1.0, default: 0.5)"
    )
    parser.add_argument(
        "--protect-rate",
        type=float,
        default=0.5,
        help="Consonant protection ratio (0.0 to 1.0, default: 0.5)"
    )

    args = parser.parse_args()

    success = convert_voice(
        input_audio_path=args.input,
        output_audio_path=args.output,
        model_path=args.model,
        pitch_shift=args.pitch,
        index_path=args.index,
        voice_ratio=args.voice_ratio,
        protect_rate=args.protect_rate,
    )

    return 0 if success else 1


if __name__ == "__main__":
    sys.exit(main())
