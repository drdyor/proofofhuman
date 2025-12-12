#!/usr/bin/env python3
"""
COALA FastAPI Service
Provides REST API for COALA audio feature extraction
"""

from fastapi import FastAPI, HTTPException, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import tempfile
import os
from pathlib import Path
from typing import Optional

from coala_analyzer import extract_coala_features, calculate_human_likeness_score

app = FastAPI(title="COALA Audio Analysis Service", version="1.0.0")

# Enable CORS for Node.js backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AnalyzeRequest(BaseModel):
    audio_path: str


class CompareRequest(BaseModel):
    before_path: str
    after_path: str


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "service": "COALA Audio Analysis"}


@app.post("/analyze")
async def analyze_audio(request: AnalyzeRequest):
    """
    Extract COALA features from an audio file
    """
    try:
        if not os.path.exists(request.audio_path):
            raise HTTPException(status_code=404, detail=f"Audio file not found: {request.audio_path}")
        
        result = extract_coala_features(request.audio_path)
        
        if result.get("error"):
            raise HTTPException(status_code=500, detail=result["error"])
        
        return {
            "success": True,
            "features": result["mean_features"],  # Return mean for simplicity
            "num_chunks": result["num_chunks"],
            "feature_dim": result["feature_dim"]
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/compare")
async def compare_audio(request: CompareRequest):
    """
    Compare before/after audio and calculate human-likeness improvement
    """
    try:
        # Check files exist
        if not os.path.exists(request.before_path):
            raise HTTPException(status_code=404, detail=f"Before audio not found: {request.before_path}")
        if not os.path.exists(request.after_path):
            raise HTTPException(status_code=404, detail=f"After audio not found: {request.after_path}")
        
        # Extract features
        before_result = extract_coala_features(request.before_path)
        after_result = extract_coala_features(request.after_path)
        
        if before_result.get("error"):
            raise HTTPException(status_code=500, detail=f"Before audio error: {before_result['error']}")
        if after_result.get("error"):
            raise HTTPException(status_code=500, detail=f"After audio error: {after_result['error']}")
        
        # Calculate human-likeness score
        score = calculate_human_likeness_score(
            before_result["mean_features"],
            after_result["mean_features"]
        )
        
        if score.get("error"):
            raise HTTPException(status_code=500, detail=score["error"])
        
        return {
            "success": True,
            "improvement_percentage": score["improvement"],
            "human_score": score["human_score"],
            "cosine_distance": score["cosine_distance"],
            "cosine_similarity": score["cosine_similarity"],
            "before_chunks": before_result["num_chunks"],
            "after_chunks": after_result["num_chunks"]
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/upload-analyze")
async def upload_and_analyze(file: UploadFile = File(...)):
    """
    Upload an audio file and analyze it
    """
    try:
        # Save uploaded file to temp location
        with tempfile.NamedTemporaryFile(delete=False, suffix=Path(file.filename).suffix) as tmp:
            content = await file.read()
            tmp.write(content)
            tmp_path = tmp.name
        
        try:
            # Analyze
            result = extract_coala_features(tmp_path)
            
            if result.get("error"):
                raise HTTPException(status_code=500, detail=result["error"])
            
            return {
                "success": True,
                "features": result["mean_features"],
                "num_chunks": result["num_chunks"],
                "feature_dim": result["feature_dim"]
            }
        
        finally:
            # Clean up temp file
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
