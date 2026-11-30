#!/bin/bash
# Setup Applio for INTENTS military radio audio generation
# Run from INTENTS project root: bash scripts/setup-applio.sh

set -e

APPLIO_DIR="tools/applio"
REPO_URL="https://github.com/IAHispano/Applio.git"

echo "🔧 Setting up Applio for INTENTS..."
echo ""

# Check if already cloned
if [ -d "$APPLIO_DIR/.git" ]; then
    echo "✓ Applio already cloned at $APPLIO_DIR"
else
    echo "📦 Cloning Applio repository..."
    git clone "$REPO_URL" "$APPLIO_DIR"
fi

# Create virtual environment
echo "🐍 Setting up Python virtual environment..."
cd "$APPLIO_DIR"

if [ ! -d "venv" ]; then
    python3 -m venv venv
    echo "✓ Virtual environment created"
else
    echo "✓ Virtual environment already exists"
fi

# Activate venv and install dependencies
echo "📚 Installing dependencies (this may take 5-10 minutes)..."
source venv/bin/activate
python3 -m pip install --upgrade pip setuptools wheel
pip install -r requirements.txt

echo ""
echo "✅ Applio setup complete!"
echo ""
echo "Quick start:"
echo "  Web UI:  cd $APPLIO_DIR && source venv/bin/activate && python app.py"
echo "  CLI:     cd $APPLIO_DIR && source venv/bin/activate && python inference_cli.py --help"
echo ""
echo "Documentation: $APPLIO_DIR/INTENTS_SETUP.md"
