/**
 * Human Seed Validation Module
 * Enforces mandatory human seed requirement for session creation
 *
 * Phase 1D: Human Seed Validation
 *
 * Purpose:
 * - Ensures every session starts with provable human input
 * - Prevents AI-only works from being certified
 * - Meets PRO and copyright legal requirements
 */

import crypto from 'crypto';

// ============================================
// Type Definitions
// ============================================

export enum HumanSeedType {
  MELODY_MIDI = 'melody_midi',
  LYRICS = 'lyrics',
  CHORD_PROGRESSION = 'chord_progression',
  AUDIO_RECORDING = 'audio_recording',
  HUMMED_MELODY = 'hummed_melody',
}

export interface HumanSeed {
  type: HumanSeedType;
  data: string; // Base64-encoded raw data (MIDI file, audio file, or text)
  hash: string; // SHA-256 hash of raw data
  metadata?: {
    title?: string;
    topic?: string;
    bars?: number; // For MIDI
    duration?: number; // For audio (seconds)
    lyrics?: string; // For lyrics
    chords?: string[]; // For chord progressions
  };
}

export interface SeedValidationResult {
  valid: boolean;
  errors: string[];
  computedHash?: string;
  seedType?: HumanSeedType;
}

// ============================================
// Seed Type Validation Rules
// ============================================

const SEED_TYPE_RULES: Record<HumanSeedType, {
  minLength: number;
  maxLength: number;
  description: string;
  validator?: (data: string) => boolean;
}> = {
  [HumanSeedType.MELODY_MIDI]: {
    minLength: 100, // Minimum MIDI file size (bytes in base64)
    maxLength: 10 * 1024 * 1024, // 10MB max
    description: 'At least 4 bars of human-played MIDI notes',
    validator: (data: string) => {
      // Basic MIDI header check (MThd in base64)
      try {
        const decoded = Buffer.from(data, 'base64');
        return decoded.toString('utf8', 0, 4) === 'MThd';
      } catch {
        return false;
      }
    },
  },
  [HumanSeedType.LYRICS]: {
    minLength: 10, // At least 10 characters
    maxLength: 10000, // 10k chars max
    description: 'At least two original lines or a title plus topic',
    validator: (data: string) => {
      // Decode from base64 if needed
      let text = data;
      try {
        text = Buffer.from(data, 'base64').toString('utf8');
      } catch {
        // Already plain text
      }

      // Check for at least 2 lines or sufficient length
      const lines = text.split('\n').filter(line => line.trim().length > 0);
      return lines.length >= 2 || text.length >= 20;
    },
  },
  [HumanSeedType.CHORD_PROGRESSION]: {
    minLength: 5, // Minimum chord notation (e.g., "C G Am F")
    maxLength: 1000,
    description: 'A chord progression specified by the user',
    validator: (data: string) => {
      // Decode from base64 if needed
      let text = data;
      try {
        text = Buffer.from(data, 'base64').toString('utf8');
      } catch {
        // Already plain text
      }

      // Check for at least 2 chords (basic validation)
      const chordPattern = /[A-G](#|b)?(m|maj|min|dim|aug|sus)?[0-9]?/g;
      const matches = text.match(chordPattern);
      return matches !== null && matches.length >= 2;
    },
  },
  [HumanSeedType.AUDIO_RECORDING]: {
    minLength: 1000, // Minimum audio file size
    maxLength: 50 * 1024 * 1024, // 50MB max
    description: 'Human-recorded audio (singing, humming, instrument)',
    validator: (data: string) => {
      // Basic audio format check (WAV, MP3, OGG headers)
      try {
        const decoded = Buffer.from(data, 'base64');
        const header = decoded.toString('utf8', 0, 4);
        return (
          header === 'RIFF' || // WAV
          header.startsWith('ID3') || // MP3
          header === 'OggS' // OGG
        );
      } catch {
        return false;
      }
    },
  },
  [HumanSeedType.HUMMED_MELODY]: {
    minLength: 1000,
    maxLength: 50 * 1024 * 1024,
    description: 'Hummed or sung melody recording',
    validator: (data: string) => {
      // Same as audio recording
      try {
        const decoded = Buffer.from(data, 'base64');
        const header = decoded.toString('utf8', 0, 4);
        return (
          header === 'RIFF' ||
          header.startsWith('ID3') ||
          header === 'OggS'
        );
      } catch {
        return false;
      }
    },
  },
};

// ============================================
// Validation Functions
// ============================================

/**
 * Validate human seed data
 * Checks:
 * 1. Seed type is valid
 * 2. Data is non-empty
 * 3. Data meets minimum requirements for type
 * 4. Hash matches computed hash
 *
 * @param seed - Human seed to validate
 * @returns SeedValidationResult
 */
export function validateHumanSeed(seed: HumanSeed): SeedValidationResult {
  const errors: string[] = [];

  // 1. Validate seed type
  if (!Object.values(HumanSeedType).includes(seed.type)) {
    errors.push(`Invalid seed type: ${seed.type}`);
    return { valid: false, errors };
  }

  // 2. Validate data is non-empty
  if (!seed.data || seed.data.trim().length === 0) {
    errors.push('Seed data cannot be empty');
    return { valid: false, errors };
  }

  // 3. Get validation rules for seed type
  const rules = SEED_TYPE_RULES[seed.type];

  // Check data length
  if (seed.data.length < rules.minLength) {
    errors.push(
      `Seed data too short. ${rules.description} (minimum ${rules.minLength} characters)`
    );
  }

  if (seed.data.length > rules.maxLength) {
    errors.push(
      `Seed data too large. Maximum ${rules.maxLength} characters`
    );
  }

  // Run custom validator if provided
  if (rules.validator && !rules.validator(seed.data)) {
    errors.push(
      `Invalid ${seed.type} format. ${rules.description}`
    );
  }

  // 4. Validate hash matches
  const computedHash = computeSeedHash(seed.data);
  if (seed.hash !== computedHash) {
    errors.push(
      `Hash mismatch. Expected ${computedHash}, got ${seed.hash}`
    );
  }

  // Return validation result
  return {
    valid: errors.length === 0,
    errors,
    computedHash,
    seedType: seed.type,
  };
}

/**
 * Compute SHA-256 hash of seed data
 *
 * @param data - Base64-encoded seed data
 * @returns Hex-encoded SHA-256 hash
 */
export function computeSeedHash(data: string): string {
  // Decode base64 to buffer
  let buffer: Buffer;
  try {
    buffer = Buffer.from(data, 'base64');
  } catch {
    // If not base64, treat as plain text
    buffer = Buffer.from(data, 'utf8');
  }

  // Compute SHA-256 hash
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/**
 * Validate seed metadata (optional fields)
 *
 * @param seed - Human seed with metadata
 * @returns Array of warnings (non-fatal)
 */
export function validateSeedMetadata(seed: HumanSeed): string[] {
  const warnings: string[] = [];

  if (!seed.metadata) {
    return warnings;
  }

  const { metadata, type } = seed;

  // Type-specific metadata validation
  switch (type) {
    case HumanSeedType.MELODY_MIDI:
      if (metadata.bars && metadata.bars < 4) {
        warnings.push('MIDI should contain at least 4 bars');
      }
      break;

    case HumanSeedType.LYRICS:
      if (metadata.lyrics && metadata.lyrics.split('\n').length < 2) {
        warnings.push('Lyrics should contain at least 2 lines');
      }
      break;

    case HumanSeedType.CHORD_PROGRESSION:
      if (metadata.chords && metadata.chords.length < 2) {
        warnings.push('Chord progression should contain at least 2 chords');
      }
      break;

    case HumanSeedType.AUDIO_RECORDING:
    case HumanSeedType.HUMMED_MELODY:
      if (metadata.duration && metadata.duration < 5) {
        warnings.push('Audio recording should be at least 5 seconds');
      }
      break;
  }

  return warnings;
}

/**
 * Check if seed is sufficient for legal compliance
 * More strict than basic validation
 *
 * @param seed - Human seed to check
 * @returns boolean - true if sufficient
 */
export function isSeedSufficientForCompliance(seed: HumanSeed): boolean {
  const validation = validateHumanSeed(seed);
  if (!validation.valid) {
    return false;
  }

  // Additional compliance checks
  switch (seed.type) {
    case HumanSeedType.MELODY_MIDI:
      // Must be at least 4 bars (checked in metadata)
      return !seed.metadata?.bars || seed.metadata.bars >= 4;

    case HumanSeedType.LYRICS:
      // Must be at least 2 lines or 20+ chars
      if (seed.metadata?.lyrics) {
        const lines = seed.metadata.lyrics.split('\n').filter(l => l.trim().length > 0);
        return lines.length >= 2 || seed.metadata.lyrics.length >= 20;
      }
      return true;

    case HumanSeedType.CHORD_PROGRESSION:
      // Must be at least 2 chords
      return !seed.metadata?.chords || seed.metadata.chords.length >= 2;

    case HumanSeedType.AUDIO_RECORDING:
    case HumanSeedType.HUMMED_MELODY:
      // Must be at least 5 seconds
      return !seed.metadata?.duration || seed.metadata.duration >= 5;

    default:
      return true;
  }
}

/**
 * Generate seed event for logging
 * This creates the initial SEED_EVENT in the activity log
 *
 * @param seed - Human seed
 * @param sessionId - Session ID
 * @param userId - User ID
 * @returns Event object
 */
export function generateSeedEvent(
  seed: HumanSeed,
  sessionId: number,
  userId: number
) {
  return {
    sessionId,
    userId,
    type: 'SEED_EVENT',
    source: 'HUMAN_INPUT',
    action: `provided_${seed.type}`,
    category: getSeedCategory(seed.type),
    description: `Human seed: ${SEED_TYPE_RULES[seed.type].description}`,
    details: {
      seedType: seed.type,
      seedHash: seed.hash,
      metadata: seed.metadata,
    },
    platform: 'manual',
    eventTimestamp: new Date().toISOString(),
  };
}

/**
 * Map seed type to event category
 */
function getSeedCategory(seedType: HumanSeedType): string {
  switch (seedType) {
    case HumanSeedType.MELODY_MIDI:
    case HumanSeedType.HUMMED_MELODY:
      return 'melody';
    case HumanSeedType.LYRICS:
      return 'lyrics';
    case HumanSeedType.CHORD_PROGRESSION:
      return 'harmony';
    case HumanSeedType.AUDIO_RECORDING:
      return 'recording';
    default:
      return 'other';
  }
}

// ============================================
// Export all functions
// ============================================

export default {
  validateHumanSeed,
  computeSeedHash,
  validateSeedMetadata,
  isSeedSufficientForCompliance,
  generateSeedEvent,
  HumanSeedType,
};
