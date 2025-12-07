/**
 * Shared TypeScript types for Proof-of-Human (PoH) specification
 * These types are used by both frontend and backend
 *
 * Phase 1B: Type Definitions
 */

// ============================================
// Event Source Enums
// ============================================

export enum EventSource {
  HUMAN_INPUT = 'HUMAN_INPUT',
  AI_GENERATION = 'AI_GENERATION',
  HYBRID_COLLABORATION = 'HYBRID_COLLABORATION',
  SYSTEM_AUTOMATION = 'SYSTEM_AUTOMATION',
}

// ============================================
// Enhanced Event Types (Phase 2A)
// ============================================

export enum EnhancedEventType {
  // Human creation events
  HUMAN_MELODY_CREATION = 'HUMAN_MELODY_CREATION',
  HUMAN_LYRIC_WRITING = 'HUMAN_LYRIC_WRITING',
  HUMAN_ARRANGEMENT = 'HUMAN_ARRANGEMENT',
  HUMAN_MIXING = 'HUMAN_MIXING',
  HUMAN_OVERDUB = 'HUMAN_OVERDUB',
  HUMAN_STITCHING = 'HUMAN_STITCHING',
  MANUAL_STRUCTURING = 'MANUAL_STRUCTURING',
  HUMAN_MIXING_DECISION = 'HUMAN_MIXING_DECISION',
  HUMAN_RECORDING = 'HUMAN_RECORDING',

  // AI generation events
  AI_GENERATION_UNMODIFIED = 'AI_GENERATION_UNMODIFIED',
  AI_GENERATION_MODIFIED = 'AI_GENERATION_MODIFIED',
  AI_MELODY = 'AI_MELODY',
  AI_LYRICS = 'AI_LYRICS',
  AI_ARRANGEMENT = 'AI_ARRANGEMENT',
  AI_MIXING = 'AI_MIXING',

  // Post-AI editing events (critical for legal compliance)
  AI_OUTPUT_SELECTION = 'AI_OUTPUT_SELECTION', // User selects from AI options
  AI_CONTENT_TRIM = 'AI_CONTENT_TRIM', // Cutting AI content
  AI_CONTENT_REARRANGE = 'AI_CONTENT_REARRANGE', // Rearranging AI sections
  AI_PARAMETER_OVERRIDE = 'AI_PARAMETER_OVERRIDE', // Manual EQ/effect changes
  AI_MIDI_QUANTIZE_REMOVE = 'AI_MIDI_QUANTIZE_REMOVE', // Humanizing timing
  AI_LYRICS_REWRITE = 'AI_LYRICS_REWRITE', // Substantial edits to AI lyrics

  // Special events
  SEED_EVENT = 'SEED_EVENT', // Initial human seed
  FINAL_APPROVAL = 'FINAL_APPROVAL', // User approves final track
}

// ============================================
// Event Category
// ============================================

export enum EventCategory {
  MELODY = 'melody',
  HARMONY = 'harmony',
  LYRICS = 'lyrics',
  TEMPO = 'tempo',
  RECORDING = 'recording',
  EDITING = 'editing',
  ARRANGEMENT = 'arrangement',
  MIXING = 'mixing',
  MASTERING = 'mastering',
  OTHER = 'other',
}

// ============================================
// Platform Types
// ============================================

export enum Platform {
  SUNO = 'suno',
  UDIO = 'udio',
  ABLETON = 'ableton',
  LOGIC_PRO = 'logic_pro',
  FL_STUDIO = 'fl_studio',
  REAPER = 'reaper',
  CUBASE = 'cubase',
  STUDIO_ONE = 'studio_one',
  MANUAL = 'manual',
}

// ============================================
// Human Seed Types
// ============================================

export enum HumanSeedType {
  MELODY_MIDI = 'melody_midi',
  LYRICS = 'lyrics',
  CHORD_PROGRESSION = 'chord_progression',
  AUDIO_RECORDING = 'audio_recording',
  HUMMED_MELODY = 'hummed_melody',
}

// ============================================
// Core PoH Event Interface
// ============================================

export interface PoHEvent {
  id?: number;
  sessionId: number;
  userId: number;

  // Event classification
  type: string; // EnhancedEventType
  source: EventSource;
  action: string;
  category: EventCategory;

  // Event data
  description?: string;
  details: any; // Event-specific payload (MIDI notes, lyrics, etc.)
  platform?: Platform | string;
  duration?: number; // Duration in seconds

  // Cryptographic proof fields
  eventTimestamp: string | Date; // Client-provided timestamp
  contentHash?: string; // Base64 SHA-256 hash
  signature?: string; // User's digital signature
  nonce?: string; // Random nonce for replay protection
  algorithm?: string; // Signature algorithm (ED25519, RSA-PSS-SHA256)

  // Timestamps
  createdAt?: Date; // Server timestamp
}

// ============================================
// Session Interface
// ============================================

export interface PoHSession {
  id: number;
  userId: number;
  title: string;
  description?: string;
  genre?: string;
  status: 'active' | 'paused' | 'completed' | 'archived';

  // Session timeline
  startedAt: Date;
  endedAt?: Date;

  // Contribution metrics
  humanPercentage: number;
  aiPercentage: number;
  totalActivities: number;

  // Cryptographic proof fields
  humanSeedHash?: string; // SHA-256 of initial human seed
  finalHash?: string; // Final hash chain value
  sessionSecret?: string; // Session-specific signing secret
  passLegal: boolean; // Legal compliance status

  // Metadata
  createdAt: Date;
  updatedAt: Date;
}

// ============================================
// Human Seed Interface
// ============================================

export interface MandatoryHumanSeed {
  type: HumanSeedType;
  data: string; // Base64-encoded raw data (MIDI file, audio file, text)
  hash: string; // SHA-256 hash of raw data
  metadata?: {
    title?: string;
    topic?: string;
    bars?: number; // For MIDI
    duration?: number; // For audio
    lyrics?: string; // For lyrics
  };
}

// ============================================
// Certificate Interface
// ============================================

export interface PoHCertificate {
  id: number;
  sessionId: number;
  userId: number;
  certificateNumber: string;

  // Certificate details
  trackTitle: string;
  artistName: string;
  genre?: string;

  // Contribution metrics
  humanPercentage: number;
  aiPercentage: number;
  contributionBreakdown?: {
    human: {
      count: number;
      percentage: number;
    };
    ai: {
      count: number;
      percentage: number;
    };
    byCategory?: Record<string, { human: number; ai: number }>;
  };

  // Cryptographic proof fields
  sessionHash: string; // Final session hash (merkle root)
  passLegal: boolean; // Binary legal compliance
  certSignature?: string; // Platform's signature
  algorithm?: string; // Signature algorithm

  // Certificate metadata
  issuedAt: Date;
  expiresAt?: Date;
  status: 'active' | 'expired' | 'revoked';

  // PRO submission
  proSubmitted: boolean;
  proSubmittedAt?: Date;
  proReference?: string;

  // Files
  certificatePdfUrl?: string;
  certificateJsonUrl?: string;

  // Timestamps
  createdAt: Date;
  updatedAt: Date;
}

// ============================================
// Verification Result Interface
// ============================================

export interface VerificationData {
  certificateId: number;
  isValid: boolean;
  issues: string[];

  // Detailed breakdown
  signatureValid?: boolean; // Platform signature valid
  sessionHashMatches?: boolean; // Hash chain recomputes correctly
  humanPercentage?: number;
  passLegal?: boolean;
  sessionId?: number;

  // Optional: full certificate data
  certificate?: PoHCertificate;
}

// ============================================
// Legal Compliance Check Result
// ============================================

export interface LegalComplianceResult {
  passesLegal: boolean;
  checks: {
    hasSeed: boolean; // Human seed present
    hasSubstantialEdits: boolean; // >= 3 editing events
    hasSelection: boolean; // >= 1 AI_OUTPUT_SELECTION
    aiContentModified: boolean; // > 30% of AI content modified
    hasFinalApproval: boolean; // FINAL_APPROVAL event present
  };
  humanPercentage: number;
  aiPercentage: number;
  editCount: number;
  selectionCount: number;
  humanEventCount: number;
  aiEventCount: number;
}

// ============================================
// Fraud Detection Result
// ============================================

export interface FraudDetectionResult {
  suspicious: boolean;
  flags: {
    perfectTiming: boolean; // >10% perfectly quantized
    uniformVelocity: boolean; // Velocity variance < 1
    eventFlood: boolean; // >50 events/second
    duplicateNonces: boolean; // Repeated nonces
    rapidSequence: boolean; // Unrealistic event timing
  };
  details?: {
    quantizedPercentage?: number;
    velocityVariance?: number;
    eventsPerSecond?: number;
  };
}

// ============================================
// API Request/Response Types
// ============================================

export interface StartSessionRequest {
  title: string;
  description?: string;
  genre?: string;
  mandatoryHumanSeed: MandatoryHumanSeed;
}

export interface StartSessionResponse {
  success: boolean;
  sessionId: number;
  sessionSecret: string; // Return to client for event signing
  message?: string;
}

export interface LogEventRequest {
  sessionId: number;
  type: string;
  source: EventSource;
  action: string;
  category: EventCategory;
  description?: string;
  details: any;
  platform?: Platform | string;
  duration?: number;
  // Cryptographic fields (added by client)
  eventTimestamp: string;
  contentHash: string;
  signature: string;
  nonce: string;
  algorithm: string;
}

export interface LogEventResponse {
  success: boolean;
  eventId?: number;
  processedAt?: string;
  message?: string;
}

export interface EndSessionRequest {
  sessionId: number;
}

export interface EndSessionResponse {
  success: boolean;
  sessionId: number;
  finalHash: string;
  humanPercentage: number;
  aiPercentage: number;
  passLegal: boolean;
  certificateId?: number;
  message?: string;
}

export interface GenerateCertificateRequest {
  sessionId: number;
  trackTitle: string;
  artistName: string;
  genre?: string;
}

export interface GenerateCertificateResponse {
  success: boolean;
  certificateId: number;
  certificateNumber: string;
  humanPercentage: number;
  aiPercentage: number;
  passLegal: boolean;
}

// ============================================
// Export all types
// ============================================

export type {
  PoHEvent,
  PoHSession,
  PoHCertificate,
  MandatoryHumanSeed,
  VerificationData,
  LegalComplianceResult,
  FraudDetectionResult,
};
