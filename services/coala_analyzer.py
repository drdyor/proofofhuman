#!/usr/bin/env python3
"""
COALA Audio Feature Extraction Service
MIT License - Based on xavierfav/coala

This service extracts semantic audio features using the COALA model
for human-likeness detection and audio analysis.
"""

import sys
import os
from pathlib import Path
import torch
import numpy as np

# Add COALA to Python path
THIRD_PARTY_DIR = Path(__file__).parent.parent / "third_party"
COALA_DIR = THIRD_PARTY_DIR / "coala"
sys.path.insert(0, str(COALA_DIR))

from coala.encode import return_loaded_model, extract_audio_embedding_chunks
from coala.models_t1000 import AudioEncoder

# Model paths
ENCODER_PATH = COALA_DIR / "saved_models" / "dual_ae_c" / "audio_encoder_epoch_200.pt"

# Global model instance (loaded once)
_model = None


def get_coala_encoder() -> AudioEncoder:
    """
    Load and return the COALA audio encoder model.
    Model is cached globally to avoid reloading.
    """
    global _model
    if _model is None:
        print(f"Loading COALA model from {ENCODER_PATH}...")
        _model = return_loaded_model(AudioEncoder, str(ENCODER_PATH))
        _model.eval()
        print("COALA model loaded successfully")
    return _model


def extract_coala_features(audio_path: str) -> dict:
    """
    Extract COALA semantic features from an audio file.
    
    Args:
        audio_path: Path to audio file (WAV, MP3, etc.)
    
    Returns:
        dict with:
            - features: 512-D embedding vector (list of floats)
            - mean_features: Mean across all chunks
            - num_chunks: Number of audio chunks processed
    """
    try:
        model = get_coala_encoder()
        
        # Extract embeddings (returns chunks x 512 dimensions)
        embedding, _ = extract_audio_embedding_chunks(model, audio_path)
        
        # Convert to numpy if it's a tensor
        if isinstance(embedding, torch.Tensor):
            embedding = embedding.detach().cpu().numpy()
        
        # Calculate mean across chunks for a single representative vector
        mean_embedding = embedding.mean(axis=0)
        
        return {
            "features": embedding.tolist(),  # All chunks
            "mean_features": mean_embedding.tolist(),  # Single 512-D vector
            "num_chunks": len(embedding),
            "feature_dim": embedding.shape[1] if len(embedding.shape) > 1 else len(embedding)
        }
    
    except Exception as e:
        return {
            "error": str(e),
            "features": None,
            "mean_features": None
        }


def calculate_human_likeness_score(before_features: list, after_features: list) -> dict:
    """
    Calculate human-likeness improvement between before/after audio.
    
    Uses cosine similarity to measure how much the audio changed.
    Larger changes typically indicate more human editing.
    
    Args:
        before_features: COALA features from original AI-generated audio
        after_features: COALA features from edited audio
    
    Returns:
        dict with:
            - improvement: Percentage improvement (0-100)
            - cosine_distance: Distance between vectors (0-2)
            - human_score: Estimated human contribution (0-1)
    """
    try:
        before = np.array(before_features)
        after = np.array(after_features)
        
        # Calculate cosine similarity
        dot_product = np.dot(before, after)
        norm_before = np.linalg.norm(before)
        norm_after = np.linalg.norm(after)
        
        cosine_sim = dot_product / (norm_before * norm_after)
        cosine_distance = 1 - cosine_sim
        
        # Convert distance to human score (more distance = more human editing)
        # Normalize to 0-1 range (typical cosine distance is 0-2)
        human_score = min(cosine_distance / 0.5, 1.0)  # 0.5 is a reasonable threshold
        
        # Calculate improvement percentage
        improvement = human_score * 100
        
        return {
            "improvement": float(improvement),
            "cosine_distance": float(cosine_distance),
            "human_score": float(human_score),
            "cosine_similarity": float(cosine_sim)
        }
    
    except Exception as e:
        return {
            "error": str(e),
            "improvement": 0,
            "human_score": 0
        }


if __name__ == "__main__":
    # Test the service
    import argparse
    
    parser = argparse.ArgumentParser(description="COALA Audio Feature Extraction")
    parser.add_argument("audio_file", help="Path to audio file")
    parser.add_argument("--compare", help="Path to second audio file for comparison")
    
    args = parser.parse_args()
    
    print(f"Extracting features from: {args.audio_file}")
    result = extract_coala_features(args.audio_file)
    
    if result.get("error"):
        print(f"Error: {result['error']}")
    else:
        print(f"Extracted {result['num_chunks']} chunks")
        print(f"Feature dimension: {result['feature_dim']}")
        print(f"Mean features shape: {len(result['mean_features'])}")
    
    if args.compare:
        print(f"\nComparing with: {args.compare}")
        result2 = extract_coala_features(args.compare)
        
        if not result.get("error") and not result2.get("error"):
            score = calculate_human_likeness_score(
                result["mean_features"],
                result2["mean_features"]
            )
            print(f"Human-likeness improvement: {score['improvement']:.2f}%")
            print(f"Human score: {score['human_score']:.3f}")
            print(f"Cosine distance: {score['cosine_distance']:.3f}")
