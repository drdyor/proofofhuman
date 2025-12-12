/**
 * COALA Audio Analysis Client
 * Connects to the Python COALA service for audio feature extraction
 */

import axios from 'axios';

const COALA_SERVICE_URL = process.env.COALA_SERVICE_URL || 'http://localhost:8001';

export interface COALAFeatures {
  success: boolean;
  features: number[];
  num_chunks: number;
  feature_dim: number;
}

export interface COALAComparison {
  success: boolean;
  improvement_percentage: number;
  human_score: number;
  cosine_distance: number;
  cosine_similarity: number;
  before_chunks: number;
  after_chunks: number;
}

/**
 * Extract COALA features from an audio file
 */
export async function extractCOALAFeatures(audioPath: string): Promise<COALAFeatures> {
  try {
    const response = await axios.post(`${COALA_SERVICE_URL}/analyze`, {
      audio_path: audioPath
    });
    
    return response.data;
  } catch (error: any) {
    console.error('[COALA] Feature extraction failed:', error.message);
    throw new Error(`COALA feature extraction failed: ${error.message}`);
  }
}

/**
 * Compare before/after audio and calculate human-likeness improvement
 */
export async function compareCOALAFeatures(
  beforePath: string,
  afterPath: string
): Promise<COALAComparison> {
  try {
    const response = await axios.post(`${COALA_SERVICE_URL}/compare`, {
      before_path: beforePath,
      after_path: afterPath
    });
    
    return response.data;
  } catch (error: any) {
    console.error('[COALA] Comparison failed:', error.message);
    throw new Error(`COALA comparison failed: ${error.message}`);
  }
}

/**
 * Check if COALA service is healthy
 */
export async function checkCOALAHealth(): Promise<boolean> {
  try {
    const response = await axios.get(`${COALA_SERVICE_URL}/health`, {
      timeout: 5000
    });
    
    return response.data.status === 'healthy';
  } catch (error) {
    console.warn('[COALA] Service health check failed');
    return false;
  }
}

/**
 * Calculate human contribution score from edit events and COALA features
 */
export interface HumanContributionScore {
  activityScore: number;        // 0-1 from edit events
  coalScore: number;             // 0-1 from COALA improvement
  editTypeCount: number;         // Number of distinct edit types
  editDuration: number;          // Total editing time in ms
  finalScore: number;            // Combined 0-1 score
  improvementPercentage: number; // 0-100 percentage
}

export interface EditEvent {
  eventType: string;
  timestamp: Date;
  parameters: Record<string, any>;
}

/**
 * Calculate activity score from edit events
 */
function calculateActivityScore(events: EditEvent[]): number {
  if (events.length === 0) return 0;
  
  // Weight different edit types
  const weights: Record<string, number> = {
    'trim': 0.15,
    'cut': 0.15,
    'volume': 0.10,
    'fade': 0.10,
    'speed': 0.12,
    'pitch': 0.12,
    'effect': 0.08,
    'region': 0.08,
    'playback': 0.05,
    'seek': 0.03,
    'other': 0.02
  };
  
  let totalWeight = 0;
  const editTypes = new Set<string>();
  
  for (const event of events) {
    const type = event.eventType.toLowerCase();
    const weight = weights[type] || weights['other'];
    totalWeight += weight;
    editTypes.add(type);
  }
  
  // Normalize to 0-1 (assume 20 weighted edits = 100% activity)
  const activityScore = Math.min(totalWeight / 3.0, 1.0);
  
  return activityScore;
}

/**
 * Calculate total editing duration from events
 */
function calculateEditDuration(events: EditEvent[]): number {
  if (events.length < 2) return 0;
  
  const timestamps = events.map(e => new Date(e.timestamp).getTime());
  const firstEdit = Math.min(...timestamps);
  const lastEdit = Math.max(...timestamps);
  
  return lastEdit - firstEdit;
}

/**
 * Count distinct edit types
 */
function countEditTypes(events: EditEvent[]): number {
  const types = new Set(events.map(e => e.eventType.toLowerCase()));
  return types.size;
}

/**
 * Combine activity score and COALA score for final human contribution
 */
export async function calculateHumanContribution(
  beforeAudioPath: string,
  afterAudioPath: string,
  editEvents: EditEvent[]
): Promise<HumanContributionScore> {
  
  // Calculate activity metrics
  const activityScore = calculateActivityScore(editEvents);
  const editTypeCount = countEditTypes(editEvents);
  const editDuration = calculateEditDuration(editEvents);
  
  // Get COALA comparison
  let coalScore = 0;
  let improvementPercentage = 0;
  
  try {
    const comparison = await compareCOALAFeatures(beforeAudioPath, afterAudioPath);
    coalScore = comparison.human_score;
    improvementPercentage = comparison.improvement_percentage;
  } catch (error) {
    console.warn('[COALA] Falling back to activity-only scoring');
    // Fallback to activity score only if COALA fails
    coalScore = activityScore;
    improvementPercentage = activityScore * 100;
  }
  
  // Combine scores (weighted average)
  // 60% COALA (objective audio analysis) + 40% activity (user actions)
  const finalScore = (coalScore * 0.6) + (activityScore * 0.4);
  
  return {
    activityScore,
    coalScore,
    editTypeCount,
    editDuration,
    finalScore,
    improvementPercentage: finalScore * 100
  };
}
