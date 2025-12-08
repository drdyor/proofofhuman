#!/usr/bin/env python3
"""
AudioCraft Inference Server
Self-hosted MusicGen API for music generation
"""

import os
import sys
import base64
import tempfile
from typing import Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

# Check if audiocraft is installed
try:
    from audiocraft.models import MusicGen
    import torchaudio
    import torch
except ImportError:
    print("ERROR: audiocraft not installed. Install with:")
    print("pip install audiocraft torch torchaudio")
    sys.exit(1)

app = FastAPI(title="AudioCraft API", version="1.0.0")

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global model instance
model = None
model_name = "facebook/musicgen-medium"  # or "small", "large"

class GenerateRequest(BaseModel):
    prompt: str
    duration: float = 30.0
    temperature: float = 1.0
    top_k: int = 250
    top_p: float = 0.0

class GenerateResponse(BaseModel):
    audio_base64: str
    audio_url: Optional[str] = None
    duration: float
    sample_rate: int

@app.on_event("startup")
async def load_model():
    """Load MusicGen model on startup"""
    global model
    print(f"Loading AudioCraft model: {model_name}")
    
    # Check if CUDA is available
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Using device: {device}")
    
    try:
        model = MusicGen.get_pretrained(model_name, device=device)
        print(f"Model loaded successfully on {device}")
    except Exception as e:
        print(f"ERROR loading model: {e}")
        sys.exit(1)

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "model": model_name,
        "device": "cuda" if torch.cuda.is_available() else "cpu",
        "model_loaded": model is not None
    }

@app.get("/status")
async def get_status():
    """Get server status"""
    return {
        "model": model_name,
        "device": "cuda" if torch.cuda.is_available() else "cpu",
        "queue_length": 0,  # TODO: Implement queue
        "model_loaded": model is not None
    }

@app.post("/generate", response_model=GenerateResponse)
async def generate_music(request: GenerateRequest):
    """Generate music from text prompt"""
    global model
    
    if model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")
    
    try:
        print(f"Generating music: {request.prompt} ({request.duration}s)")
        
        # Set generation parameters
        model.set_generation_params(
            duration=request.duration,
            temperature=request.temperature,
            top_k=request.top_k,
            top_p=request.top_p,
        )
        
        # Generate audio
        wav = model.generate([request.prompt])
        
        # Save to temporary file
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
            temp_path = f.name
            torchaudio.save(temp_path, wav[0].cpu(), model.sample_rate)
        
        # Read file and encode to base64
        with open(temp_path, "rb") as f:
            audio_bytes = f.read()
            audio_base64 = base64.b64encode(audio_bytes).decode("utf-8")
        
        # Clean up temp file
        os.unlink(temp_path)
        
        print(f"Generation complete: {len(audio_bytes)} bytes")
        
        return GenerateResponse(
            audio_base64=audio_base64,
            duration=request.duration,
            sample_rate=model.sample_rate
        )
        
    except Exception as e:
        print(f"ERROR during generation: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "name": "AudioCraft API",
        "version": "1.0.0",
        "model": model_name,
        "endpoints": {
            "health": "/health",
            "status": "/status",
            "generate": "/generate (POST)"
        }
    }

if __name__ == "__main__":
    port = int(os.getenv("PORT", "8000"))
    print(f"Starting AudioCraft server on port {port}")
    print(f"Model: {model_name}")
    print(f"Device: {'CUDA' if torch.cuda.is_available() else 'CPU'}")
    
    uvicorn.run(app, host="0.0.0.0", port=port)
