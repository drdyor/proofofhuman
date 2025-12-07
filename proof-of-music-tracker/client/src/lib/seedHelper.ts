/**
 * Client-Side Seed Helper
 * Utilities for preparing and hashing human seeds
 *
 * Phase 1D: Human Seed Validation (Client-Side)
 */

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
  data: string; // Base64-encoded
  hash: string; // SHA-256 hex
  metadata?: {
    title?: string;
    topic?: string;
    bars?: number;
    duration?: number;
    lyrics?: string;
    chords?: string[];
  };
}

// ============================================
// Seed Preparation Functions
// ============================================

/**
 * Read file and convert to Base64
 *
 * @param file - File object (MIDI, audio, etc.)
 * @returns Promise<string> Base64-encoded file data
 */
export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      // Remove data URL prefix (e.g., "data:audio/mpeg;base64,")
      const base64Data = base64.split(',')[1] || base64;
      resolve(base64Data);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Convert text to Base64
 *
 * @param text - Plain text (lyrics, chords, etc.)
 * @returns Base64-encoded text
 */
export function textToBase64(text: string): string {
  return btoa(text);
}

/**
 * Compute SHA-256 hash of Base64 data
 *
 * @param base64Data - Base64-encoded seed data
 * @returns Promise<string> Hex-encoded SHA-256 hash
 */
export async function computeSeedHash(base64Data: string): Promise<string> {
  // Decode base64 to binary
  const binaryString = atob(base64Data);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  // Compute SHA-256 hash
  const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);

  // Convert to hex string
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

  return hashHex;
}

// ============================================
// High-Level API
// ============================================

/**
 * Prepare MIDI file as human seed
 *
 * @param file - MIDI file
 * @param metadata - Optional metadata (bars count, etc.)
 * @returns Promise<HumanSeed>
 */
export async function prepareMidiSeed(
  file: File,
  metadata?: { title?: string; bars?: number }
): Promise<HumanSeed> {
  const base64Data = await fileToBase64(file);
  const hash = await computeSeedHash(base64Data);

  return {
    type: HumanSeedType.MELODY_MIDI,
    data: base64Data,
    hash,
    metadata,
  };
}

/**
 * Prepare lyrics as human seed
 *
 * @param lyrics - Lyrics text
 * @param metadata - Optional metadata (title, topic)
 * @returns Promise<HumanSeed>
 */
export async function prepareLyricsSeed(
  lyrics: string,
  metadata?: { title?: string; topic?: string }
): Promise<HumanSeed> {
  const base64Data = textToBase64(lyrics);
  const hash = await computeSeedHash(base64Data);

  return {
    type: HumanSeedType.LYRICS,
    data: base64Data,
    hash,
    metadata: {
      ...metadata,
      lyrics,
    },
  };
}

/**
 * Prepare chord progression as human seed
 *
 * @param chords - Array of chord names (e.g., ["C", "G", "Am", "F"])
 * @param metadata - Optional metadata
 * @returns Promise<HumanSeed>
 */
export async function prepareChordSeed(
  chords: string[],
  metadata?: { title?: string }
): Promise<HumanSeed> {
  const chordsText = chords.join(' ');
  const base64Data = textToBase64(chordsText);
  const hash = await computeSeedHash(base64Data);

  return {
    type: HumanSeedType.CHORD_PROGRESSION,
    data: base64Data,
    hash,
    metadata: {
      ...metadata,
      chords,
    },
  };
}

/**
 * Prepare audio recording as human seed
 *
 * @param file - Audio file (WAV, MP3, OGG, etc.)
 * @param metadata - Optional metadata (duration, title)
 * @returns Promise<HumanSeed>
 */
export async function prepareAudioSeed(
  file: File,
  metadata?: { title?: string; duration?: number }
): Promise<HumanSeed> {
  const base64Data = await fileToBase64(file);
  const hash = await computeSeedHash(base64Data);

  return {
    type: HumanSeedType.AUDIO_RECORDING,
    data: base64Data,
    hash,
    metadata,
  };
}

/**
 * Prepare hummed melody as human seed
 *
 * @param file - Audio file (recording of humming/singing)
 * @param metadata - Optional metadata
 * @returns Promise<HumanSeed>
 */
export async function prepareHummedMelodySeed(
  file: File,
  metadata?: { title?: string; duration?: number }
): Promise<HumanSeed> {
  const base64Data = await fileToBase64(file);
  const hash = await computeSeedHash(base64Data);

  return {
    type: HumanSeedType.HUMMED_MELODY,
    data: base64Data,
    hash,
    metadata,
  };
}

/**
 * Validate seed client-side before sending to server
 *
 * @param seed - Human seed to validate
 * @returns Validation result
 */
export function validateSeedClientSide(seed: HumanSeed): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // Check data is not empty
  if (!seed.data || seed.data.length === 0) {
    errors.push('Seed data cannot be empty');
  }

  // Check hash is present
  if (!seed.hash || seed.hash.length !== 64) {
    errors.push('Invalid hash format');
  }

  // Type-specific validations
  switch (seed.type) {
    case HumanSeedType.MELODY_MIDI:
      if (seed.data.length < 100) {
        errors.push('MIDI file too small - should be at least 4 bars');
      }
      break;

    case HumanSeedType.LYRICS:
      // Decode and check
      try {
        const lyrics = atob(seed.data);
        const lines = lyrics.split('\n').filter(l => l.trim().length > 0);
        if (lines.length < 2 && lyrics.length < 20) {
          errors.push('Lyrics should have at least 2 lines or 20+ characters');
        }
      } catch {
        errors.push('Invalid lyrics data');
      }
      break;

    case HumanSeedType.CHORD_PROGRESSION:
      try {
        const chords = atob(seed.data);
        if (chords.split(' ').length < 2) {
          errors.push('Chord progression should have at least 2 chords');
        }
      } catch {
        errors.push('Invalid chord data');
      }
      break;

    case HumanSeedType.AUDIO_RECORDING:
    case HumanSeedType.HUMMED_MELODY:
      if (seed.data.length < 1000) {
        errors.push('Audio file too small - should be at least 5 seconds');
      }
      if (seed.metadata?.duration && seed.metadata.duration < 5) {
        errors.push('Audio recording should be at least 5 seconds');
      }
      break;
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// ============================================
// Export all functions
// ============================================

export default {
  fileToBase64,
  textToBase64,
  computeSeedHash,
  prepareMidiSeed,
  prepareLyricsSeed,
  prepareChordSeed,
  prepareAudioSeed,
  prepareHummedMelodySeed,
  validateSeedClientSide,
  HumanSeedType,
};
