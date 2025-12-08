#!/bin/bash
# Install AudioCraft and dependencies

echo "Installing AudioCraft dependencies..."

# Check if Python 3.9+ is available
python_version=$(python3 --version 2>&1 | awk '{print $2}')
echo "Python version: $python_version"

# Install PyTorch (CPU version for now, GPU version requires CUDA)
echo "Installing PyTorch..."
pip3 install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cpu

# Install AudioCraft
echo "Installing AudioCraft..."
pip3 install audiocraft

# Install FastAPI and uvicorn for the server
echo "Installing FastAPI..."
pip3 install fastapi uvicorn[standard]

# Install audio processing libraries
echo "Installing audio processing libraries..."
pip3 install librosa soundfile pydub

echo "AudioCraft installation complete!"
echo ""
echo "To start the server, run:"
echo "python3 scripts/audiocraft_server.py"
echo ""
echo "Note: For GPU acceleration, install CUDA and reinstall PyTorch with CUDA support"
