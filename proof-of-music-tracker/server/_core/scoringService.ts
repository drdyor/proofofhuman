/**
 * Legal Compliance Scoring Service
 * Determines if a music session meets legal requirements for human authorship
 *
 * Phase 3A: Legal Compliance Scorer
 *
 * Based on ProofOfMusic Compliance Mode Blueprint:
 * A session passes legal compliance if ALL 5 checks pass:
 * 1. Has human seed (SEED_EVENT present)
 * 2. Has substantial edits (>= 3 editing events)
 * 3. Has AI output selection (>= 1 AI_OUTPUT_SELECTION event)
 * 4. AI content modified (> 30% of AI content was edited)
 * 5. Has final approval (FINAL_APPROVAL event present)
 */

import type { ActivityLog } from "../../drizzle/schema";

// ============================================
// Type Definitions
// ============================================

export interface LegalComplianceResult {
  passesLegal: boolean;
  checks: {
    hasSeed: boolean;
    hasSubstantialEdits: boolean; // >= 3 editing events
    hasSelection: boolean; // >= 1 AI_OUTPUT_SELECTION
    aiContentModified: boolean; // > 30% of AI content modified
    hasFinalApproval: boolean;
  };
  humanPercentage: number;
  aiPercentage: number;
  humanEventCount: number;
  aiEventCount: number;
  editCount: number;
  selectionCount: number;
}

// ============================================
// Event Type Classifications
// ============================================

// Human creation events
const HUMAN_EVENT_TYPES = [
  'HUMAN_MELODY_CREATION',
  'HUMAN_LYRIC_WRITING',
  'HUMAN_ARRANGEMENT',
  'HUMAN_MIXING',
  'HUMAN_OVERDUB',
  'HUMAN_STITCHING',
  'MANUAL_STRUCTURING',
  'HUMAN_MIXING_DECISION',
  'HUMAN_RECORDING',
  'SEED_EVENT', // Initial human seed
];

// AI generation events
const AI_EVENT_TYPES = [
  'AI_GENERATION_UNMODIFIED',
  'AI_GENERATION_MODIFIED',
  'AI_MELODY',
  'AI_LYRICS',
  'AI_ARRANGEMENT',
  'AI_MIXING',
];

// Post-AI editing events (critical for legal compliance)
const EDITING_EVENT_TYPES = [
  'AI_CONTENT_TRIM',
  'AI_CONTENT_REARRANGE',
  'HUMAN_OVERDUB',
  'AI_LYRICS_REWRITE',
  'AI_PARAMETER_OVERRIDE',
  'AI_MIDI_QUANTIZE_REMOVE',
  'HUMAN_STITCHING',
];

// Selection events
const SELECTION_EVENT_TYPES = [
  'AI_OUTPUT_SELECTION',
];

// Special events
const SPECIAL_EVENT_TYPES = {
  SEED: 'SEED_EVENT',
  FINAL_APPROVAL: 'FINAL_APPROVAL',
};

// ============================================
// Main Scoring Function
// ============================================

/**
 * Calculate legal compliance score for a session
 *
 * @param events - All events in the session (chronological order)
 * @returns LegalComplianceResult
 */
export function calculateLegalScore(
  events: ActivityLog[]
): LegalComplianceResult {
  // Initialize counters
  let humanEventCount = 0;
  let aiEventCount = 0;
  let editCount = 0;
  let selectionCount = 0;
  let hasSeed = false;
  let hasFinalApproval = false;

  // Process each event
  for (const event of events) {
    const eventType = event.type;

    // Check for human events
    if (HUMAN_EVENT_TYPES.includes(eventType) || event.source === 'HUMAN_INPUT') {
      humanEventCount++;
    }

    // Check for AI events
    if (AI_EVENT_TYPES.includes(eventType) || event.source === 'AI_GENERATION') {
      aiEventCount++;
    }

    // Check for editing events
    if (EDITING_EVENT_TYPES.includes(eventType)) {
      editCount++;
    }

    // Check for selection events
    if (SELECTION_EVENT_TYPES.includes(eventType)) {
      selectionCount++;
    }

    // Check for seed event
    if (eventType === SPECIAL_EVENT_TYPES.SEED) {
      hasSeed = true;
    }

    // Check for final approval
    if (eventType === SPECIAL_EVENT_TYPES.FINAL_APPROVAL) {
      hasFinalApproval = true;
    }
  }

  // Calculate percentages
  const totalEvents = humanEventCount + aiEventCount;
  const humanPercentage = totalEvents > 0 ? (humanEventCount / totalEvents) * 100 : 0;
  const aiPercentage = totalEvents > 0 ? (aiEventCount / totalEvents) * 100 : 0;

  // Calculate AI content modification ratio
  const aiContentModificationRatio = aiEventCount > 0 ? editCount / aiEventCount : 0;

  // ============================================
  // Legal Compliance Checks
  // ============================================

  const checks = {
    // Check 1: Human seed present
    hasSeed,

    // Check 2: Substantial edits (>= 3 editing events)
    hasSubstantialEdits: editCount >= 3,

    // Check 3: AI output selection (>= 1)
    hasSelection: selectionCount >= 1,

    // Check 4: AI content modified (> 30%)
    aiContentModified: aiContentModificationRatio > 0.3,

    // Check 5: Final approval present
    hasFinalApproval,
  };

  // Pass legal compliance only if ALL checks pass
  const passesLegal = Object.values(checks).every(check => check === true);

  return {
    passesLegal,
    checks,
    humanPercentage,
    aiPercentage,
    humanEventCount,
    aiEventCount,
    editCount,
    selectionCount,
  };
}

/**
 * Get human-readable explanation of compliance result
 *
 * @param result - Legal compliance result
 * @returns Array of messages explaining pass/fail
 */
export function getComplianceExplanation(
  result: LegalComplianceResult
): string[] {
  const messages: string[] = [];

  if (result.passesLegal) {
    messages.push('✅ Session passes all legal compliance checks');
    messages.push(`Human contribution: ${result.humanPercentage.toFixed(1)}%`);
    messages.push(`AI contribution: ${result.aiPercentage.toFixed(1)}%`);
    return messages;
  }

  // Explain which checks failed
  messages.push('❌ Session does not meet legal compliance requirements:');

  if (!result.checks.hasSeed) {
    messages.push('  - Missing mandatory human seed (must start with human input)');
  }

  if (!result.checks.hasSubstantialEdits) {
    messages.push(`  - Insufficient editing (need 3+ edits, found ${result.editCount})`);
  }

  if (!result.checks.hasSelection) {
    messages.push(`  - No AI output selection recorded (need 1+, found ${result.selectionCount})`);
  }

  if (!result.checks.aiContentModified) {
    messages.push('  - AI content not sufficiently modified (need >30% modification ratio)');
  }

  if (!result.checks.hasFinalApproval) {
    messages.push('  - Missing final approval (must explicitly approve final work)');
  }

  messages.push('');
  messages.push(`Current: ${result.humanEventCount} human events, ${result.aiEventCount} AI events`);

  return messages;
}

/**
 * Check if session is ready for certificate generation
 * More lenient than legal compliance - just needs reasonable data
 *
 * @param events - Session events
 * @returns boolean
 */
export function isSessionReadyForCertificate(
  events: ActivityLog[]
): boolean {
  if (events.length === 0) {
    return false;
  }

  // Must have at least one human event (including seed)
  const hasHumanEvent = events.some(
    e => HUMAN_EVENT_TYPES.includes(e.type) || e.source === 'HUMAN_INPUT'
  );

  return hasHumanEvent;
}

/**
 * Get contribution breakdown by category
 *
 * @param events - Session events
 * @returns Object with human/AI counts per category
 */
export function getContributionBreakdown(
  events: ActivityLog[]
): Record<string, { human: number; ai: number }> {
  const breakdown: Record<string, { human: number; ai: number }> = {};

  for (const event of events) {
    const category = event.category;

    if (!breakdown[category]) {
      breakdown[category] = { human: 0, ai: 0 };
    }

    if (HUMAN_EVENT_TYPES.includes(event.type) || event.source === 'HUMAN_INPUT') {
      breakdown[category].human++;
    } else if (AI_EVENT_TYPES.includes(event.type) || event.source === 'AI_GENERATION') {
      breakdown[category].ai++;
    }
  }

  return breakdown;
}

// ============================================
// Export all functions
// ============================================

export default {
  calculateLegalScore,
  getComplianceExplanation,
  isSessionReadyForCertificate,
  getContributionBreakdown,
};
