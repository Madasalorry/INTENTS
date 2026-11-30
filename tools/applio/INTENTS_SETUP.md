# Applio Installation & Integration for INTENTS Audio Generation

**Installation Date:** 2026-11-30  
**Location:** `/home/user/INTENTS/tools/applio`  
**Version:** Latest from GitHub (IAHispano/Applio)

---

## ✅ Installation Status

### System Requirements Met
- **Python:** 3.13.18 ✓
- **FFmpeg:** 6.1.1 ✓
- **Virtual Environment:** `tools/applio/venv/` ✓
- **Dependencies:** Installing (PyTorch, librosa, soundfile, RVC, etc.)

### Installation Process
```bash
cd /home/user/INTENTS/tools/applio
source venv/bin/activate
pip install -r requirements.txt
```

**Key Dependencies:**
- `torch==2.11.0` — PyTorch for inference
- `torchaudio==2.11.0` — Audio processing
- `librosa==0.11.0` — Audio feature extraction
- `soundfile==0.14.0` — Audio I/O
- `gradio==6.20.0` — Web UI (optional)
- `transformers==5.13.1` — NLP models for voice

---

## 🎤 Usage Modes

### 1. **Gradio Web Interface** (Interactive)
```bash
cd /home/user/INTENTS/tools/applio
source venv/bin/activate
python app.py
# Opens web UI in browser (usually http://localhost:7860)
```

**Use for:**
- Real-time voice preview and testing
- Model browsing and selection
- Parameter tuning (pitch, voice ratio, protect rate)

### 2. **CLI Inference Wrapper** (Scripted)
```bash
cd /home/user/INTENTS/tools/applio
source venv/bin/activate
python inference_cli.py \
  --input audio_input.wav \
  --output audio_output.wav \
  --model model.pth \
  --pitch 0 \
  --voice-ratio 0.5 \
  --protect-rate 0.5
```

**Use for:**
- Batch processing
- Integration with INTENTS automation
- Scripted audio generation (military radio script)

### 3. **Python API** (Programmatic)
```python
from rvc.infer.infer import VoiceConverter
from rvc.configs.config import inference_config

config = inference_config()
converter = VoiceConverter(config=config)

# Load and process audio
audio, sr = converter.load_audio("input.wav", 16000)
# Convert voice (requires model loading)
output = converter.convert(audio, model_path="model.pth", pitch=0)
```

---

## 📁 Directory Structure

```
/home/user/INTENTS/tools/applio/
├── venv/                      # Python virtual environment
├── rvc/                        # RVC voice conversion engine
│   ├── infer/                 # Inference modules
│   │   ├── infer.py          # VoiceConverter class
│   │   ├── pipeline.py       # Conversion pipeline
│   │   └── wrapper.py        # Model wrappers
│   ├── configs/              # Configuration management
│   └── lib/                  # Utility libraries
├── app.py                     # Gradio web interface
├── run-applio.sh             # Shell launcher (Linux/macOS)
├── run-install.sh            # Installation script
├── inference_cli.py          # CLI wrapper for scripted use
├── requirements.txt          # Python dependencies
├── requirements-engine.txt   # RVC engine dependencies
├── assets/                   # Configuration and templates
├── models/                   # Downloaded RVC models (auto)
└── INTENTS_SETUP.md         # This file
```

---

## 🔧 Configuration

### Model Management
Models are stored in `assets/` or downloaded on first use. Common models:
- **Default RVC models:** Downloaded from HuggingFace on demand
- **Custom models:** Place `.pth` files in `models/` and specify path in CLI

### Audio Processing
Default configuration in `assets/config_template.json`:
- **Device:** Auto-detect (CPU or GPU)
- **Sample rate:** 16kHz (Applio standard)
- **Pitch detection:** CREPE (from torcrepe)
- **Index search:** FAISS for voice embedding matching

### Environment Variables (Optional)
```bash
# Set device preference
export APPLIO_DEVICE=cpu          # or 'cuda', 'mps'

# Set model cache directory
export APPLIO_MODELS=/path/to/models
```

---

## 🎯 For Military Radio Audio Generation

### Typical Workflow
1. **Input:** `new_santa_tracking_script.txt` (30-second script)
2. **Process:**
   - Use reference `original_military_radio_clip.mp3` for voice/style training
   - Apply RVC voice conversion with matching cadence
   - Add radio effects (clicks, squelch, static)
3. **Output:** `santa_tracking_generated.mp3` (military radio style)

### Next Steps
1. Download or train RVC model on military radio voice (reference clip)
2. Generate synthetic speech from new script
3. Apply post-processing:
   - Band-limit to 300Hz–3.5kHz
   - Add radio artifacts (clicks between lines)
   - Compress and normalize

### Example Command (After Model Preparation)
```bash
source venv/bin/activate
python inference_cli.py \
  --input script_audio_synthesized.wav \
  --output santa_tracking_converted.wav \
  --model military_radio_model.pth \
  --pitch 0 \
  --voice-ratio 0.7 \
  --protect-rate 0.5
```

---

## 🚀 Launch Commands

### Full Setup & Run (One-liner)
```bash
cd /home/user/INTENTS/tools/applio && \
source venv/bin/activate && \
python app.py
```

### CLI Usage (Inference)
```bash
cd /home/user/INTENTS/tools/applio && \
source venv/bin/activate && \
python inference_cli.py --help
```

### Verify Installation
```bash
cd /home/user/INTENTS/tools/applio && \
source venv/bin/activate && \
python -c "from rvc.infer.infer import VoiceConverter; print('✓ Applio ready')"
```

---

## 📋 Troubleshooting

### "Module not found" errors
```bash
# Ensure venv is activated
source /home/user/INTENTS/tools/applio/venv/bin/activate
# Check Python path
python -c "import sys; print(sys.path)"
```

### CUDA/GPU issues
Applio defaults to CPU. Force CPU-only:
```bash
export APPLIO_DEVICE=cpu
# or manually set in config file
```

### Audio format issues
Applio works best with:
- **Format:** WAV (PCM 16-bit or 32-bit float)
- **Sample rate:** 16kHz (auto-converted if different)
- **Channels:** Mono or stereo

Convert with FFmpeg if needed:
```bash
ffmpeg -i input.mp3 -acodec pcm_s16le -ar 16000 input_16k.wav
```

### Models not downloading
Models are auto-downloaded from HuggingFace on first use. If network issues occur:
1. Download manually: https://huggingface.co/IAHispano/Applio
2. Place `.pth` files in `tools/applio/models/`
3. Reference by path in CLI

---

## 📚 Resources

- **Official Documentation:** https://docs.applio.org
- **GitHub Repository:** https://github.com/IAHispano/Applio
- **Discord Community:** https://discord.gg/wY7gmqTyEV
- **HuggingFace Models:** https://huggingface.co/IAHispano/Applio

---

## 🔐 Notes

- All inference runs use CPU (no GPU in this environment)
- Voice models are inference-only (no training in this setup)
- Output audio inherits input sample rate and format
- Large audio files may take several minutes to process

---

**Next Steps (Step 3):**
1. Confirm installation completion
2. Download or prepare RVC model for military radio voice
3. Generate audio from new script using model
4. Apply radio post-processing effects
