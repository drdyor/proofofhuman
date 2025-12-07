/**
 * Proof Engine - Core cryptographic module for Proof-of-Human (PoH) specification
 *
 * This module implements the cryptographic foundation for tamper-evident event logging:
 * - Event canonicalization and hashing
 * - Digital signature verification (Ed25519/RSA)
 * - Append-only hash chain management
 * - Certificate signing with platform key
 *
 * Phase 1B: Proof Engine Foundation
 */

import crypto from 'crypto';

// ============================================
// Type Definitions
// ============================================

export interface PoHEvent {
  id?: number;
  sessionId: number;
  userId: number;
  type: string;
  source: 'HUMAN_INPUT' | 'AI_GENERATION' | 'HYBRID_COLLABORATION' | 'SYSTEM_AUTOMATION';
  action: string;
  category: string;
  description?: string;
  details: any; // Event data payload
  platform?: string;
  duration?: number;
  eventTimestamp: string | Date;
  contentHash?: string;
  signature?: string;
  nonce?: string;
  algorithm?: string;
  createdAt?: Date;
}

export interface CertificateData {
  sessionId: number;
  sessionHash: string;
  humanPercentage: number;
  passLegal: boolean;
  issuedAt: string;
  trackTitle?: string;
  artistName?: string;
}

// ============================================
// In-Memory Hash Chain Cache
// ============================================

// Stores current hash for each active session
const hashChainCache = new Map<string, string>();

// Genesis hash (used as initial value for new sessions)
const GENESIS_HASH = '0'.repeat(64);

// ============================================
// 1. Event Canonicalization
// ============================================

/**
 * Canonicalize event data by removing volatile fields and sorting keys
 * This ensures consistent hashing regardless of field order or runtime additions
 *
 * @param data - Event data object
 * @returns Canonical JSON string
 */
export function canonicalizeEvent(data: any): string {
  if (data === null || data === undefined) {
    return JSON.stringify(null);
  }

  // Remove volatile fields that shouldn't be part of the hash
  const volatileFields = [
    'id',
    'createdAt',
    'updatedAt',
    'contentHash',
    'signature',
    'nonce',
    'algorithm',
  ];

  const cleanData = { ...data };
  volatileFields.forEach(field => delete cleanData[field]);

  // Deep sort object keys for consistent ordering
  const sortedData = deepSortObject(cleanData);

  // Return stable JSON representation
  return JSON.stringify(sortedData);
}

/**
 * Recursively sort object keys
 */
function deepSortObject(obj: any): any {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(deepSortObject);
  }

  const sorted: any = {};
  Object.keys(obj)
    .sort()
    .forEach(key => {
      sorted[key] = deepSortObject(obj[key]);
    });

  return sorted;
}

// ============================================
// 2. Content Hashing
// ============================================

/**
 * Compute SHA-256 content hash for an event
 * Combines canonical event data with timestamp, nonce, and session secret
 *
 * @param event - Event object
 * @param sessionSecret - Session-specific secret for binding
 * @returns Base64-encoded SHA-256 hash
 */
export function computeContentHash(
  event: PoHEvent,
  sessionSecret: string
): string {
  // Canonicalize the event data (details field)
  const canonicalData = canonicalizeEvent(event.details);

  // Assemble signing payload
  const payload = {
    data: canonicalData,
    type: event.type,
    source: event.source,
    action: event.action,
    category: event.category,
    timestamp: event.eventTimestamp,
    nonce: event.nonce,
    sessionSecret: sessionSecret, // Binds to specific session
  };

  // Compute SHA-256 hash
  const payloadString = JSON.stringify(payload);
  const hash = crypto.createHash('sha256').update(payloadString).digest('base64');

  return hash;
}

// ============================================
// 3. Signature Verification
// ============================================

/**
 * Verify an event's digital signature using the user's public key
 *
 * @param event - Event with signature
 * @param publicKey - User's public key (PEM format)
 * @param sessionSecret - Session secret used in signing
 * @returns true if signature is valid, false otherwise
 */
export function verifyEventSignature(
  event: PoHEvent,
  publicKey: string,
  sessionSecret: string
): boolean {
  try {
    if (!event.signature || !event.contentHash || !event.nonce) {
      throw new Error('Event missing required signature fields');
    }

    // Recompute the expected content hash
    const expectedHash = computeContentHash(event, sessionSecret);

    // Check if content hash matches
    if (expectedHash !== event.contentHash) {
      console.error('Content hash mismatch:', {
        expected: expectedHash,
        received: event.contentHash,
      });
      return false;
    }

    // Verify the signature
    const algorithm = event.algorithm || 'ED25519';

    if (algorithm === 'ED25519') {
      return verifyEd25519Signature(
        Buffer.from(event.contentHash, 'base64'),
        Buffer.from(event.signature, 'base64'),
        publicKey
      );
    } else if (algorithm.startsWith('RSA')) {
      return verifyRsaSignature(
        Buffer.from(event.contentHash, 'base64'),
        Buffer.from(event.signature, 'base64'),
        publicKey
      );
    } else {
      throw new Error(`Unsupported signature algorithm: ${algorithm}`);
    }
  } catch (error) {
    console.error('Signature verification error:', error);
    return false;
  }
}

/**
 * Verify Ed25519 signature
 */
function verifyEd25519Signature(
  message: Buffer,
  signature: Buffer,
  publicKey: string
): boolean {
  try {
    // Node.js crypto supports Ed25519 verification
    const verify = crypto.createVerify('SHA256');
    verify.update(message);
    verify.end();

    return verify.verify(
      {
        key: publicKey,
        format: 'pem',
        type: 'spki',
      },
      signature
    );
  } catch (error) {
    console.error('Ed25519 verification error:', error);
    return false;
  }
}

/**
 * Verify RSA signature
 */
function verifyRsaSignature(
  message: Buffer,
  signature: Buffer,
  publicKey: string
): boolean {
  try {
    const verify = crypto.createVerify('RSA-SHA256');
    verify.update(message);
    verify.end();

    return verify.verify(
      {
        key: publicKey,
        format: 'pem',
        type: 'spki',
      },
      signature
    );
  } catch (error) {
    console.error('RSA verification error:', error);
    return false;
  }
}

// ============================================
// 4. Hash Chain Management
// ============================================

/**
 * Append an event to the session's hash chain
 * Computes: newHash = SHA-256(currentHash + eventHash)
 *
 * @param sessionId - Session identifier
 * @param eventHash - Content hash of the new event
 * @returns New chain hash
 */
export function appendToHashChain(
  sessionId: string | number,
  eventHash: string
): string {
  const sessionKey = sessionId.toString();

  // Get current hash from cache (or use genesis hash for first event)
  let currentHash = hashChainCache.get(sessionKey);
  if (!currentHash) {
    currentHash = GENESIS_HASH;
  }

  // Compute new hash: SHA-256(currentHash + eventHash)
  const combined = currentHash + eventHash;
  const newHash = crypto.createHash('sha256').update(combined).digest('hex');

  // Update cache
  hashChainCache.set(sessionKey, newHash);

  return newHash;
}

/**
 * Get the current hash chain value for a session
 *
 * @param sessionId - Session identifier
 * @returns Current chain hash or genesis hash if not found
 */
export function getCurrentChainHash(sessionId: string | number): string {
  const sessionKey = sessionId.toString();
  return hashChainCache.get(sessionKey) || GENESIS_HASH;
}

/**
 * Clear hash chain cache for a session (call after session ends)
 *
 * @param sessionId - Session identifier
 */
export function clearChainCache(sessionId: string | number): void {
  const sessionKey = sessionId.toString();
  hashChainCache.delete(sessionKey);
}

/**
 * Recompute hash chain from scratch using all events
 * This is used during session finalization to verify integrity
 *
 * @param events - All events in chronological order
 * @returns Final hash chain value
 */
export function finalizeSessionHash(events: PoHEvent[]): string {
  let currentHash = GENESIS_HASH;

  // Process events in order
  for (const event of events) {
    if (!event.contentHash) {
      throw new Error(`Event ${event.id} missing contentHash`);
    }

    // SHA-256(currentHash + eventHash)
    const combined = currentHash + event.contentHash;
    currentHash = crypto.createHash('sha256').update(combined).digest('hex');
  }

  return currentHash;
}

// ============================================
// 5. Certificate Signing (Platform)
// ============================================

/**
 * Sign a certificate using the platform's private key
 * This proves the certificate was issued by ProofOfMusic
 *
 * @param certificateData - Certificate data to sign
 * @returns Base64-encoded signature
 */
export function signCertificate(certificateData: CertificateData): string {
  const privateKey = process.env.PLATFORM_PRIVATE_KEY;

  if (!privateKey) {
    throw new Error('PLATFORM_PRIVATE_KEY environment variable not set');
  }

  // Create canonical representation of certificate data
  const dataToSign = JSON.stringify({
    sessionId: certificateData.sessionId,
    sessionHash: certificateData.sessionHash,
    humanPercentage: certificateData.humanPercentage,
    passLegal: certificateData.passLegal,
    issuedAt: certificateData.issuedAt,
    trackTitle: certificateData.trackTitle,
    artistName: certificateData.artistName,
  });

  // Hash the data
  const hash = crypto.createHash('sha256').update(dataToSign).digest();

  // Sign with platform's private key
  try {
    const signature = crypto.sign(null, hash, {
      key: privateKey,
      format: 'pem',
      type: 'pkcs8',
    });

    return signature.toString('base64');
  } catch (error) {
    console.error('Certificate signing error:', error);
    throw new Error('Failed to sign certificate');
  }
}

/**
 * Verify a certificate's signature using the platform's public key
 *
 * @param certificateData - Certificate data
 * @param signature - Base64-encoded signature
 * @returns true if signature is valid
 */
export function verifyCertificateSignature(
  certificateData: CertificateData,
  signature: string
): boolean {
  const publicKey = process.env.PLATFORM_PUBLIC_KEY;

  if (!publicKey) {
    throw new Error('PLATFORM_PUBLIC_KEY environment variable not set');
  }

  // Recreate the signed data
  const dataToSign = JSON.stringify({
    sessionId: certificateData.sessionId,
    sessionHash: certificateData.sessionHash,
    humanPercentage: certificateData.humanPercentage,
    passLegal: certificateData.passLegal,
    issuedAt: certificateData.issuedAt,
    trackTitle: certificateData.trackTitle,
    artistName: certificateData.artistName,
  });

  // Hash the data
  const hash = crypto.createHash('sha256').update(dataToSign).digest();

  try {
    return crypto.verify(
      null,
      hash,
      {
        key: publicKey,
        format: 'pem',
        type: 'spki',
      },
      Buffer.from(signature, 'base64')
    );
  } catch (error) {
    console.error('Certificate verification error:', error);
    return false;
  }
}

// ============================================
// 6. Utility Functions
// ============================================

/**
 * Generate a random nonce for event signing
 *
 * @returns Hex-encoded random nonce (16 bytes)
 */
export function generateNonce(): string {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Generate a session secret for a new session
 *
 * @returns Hex-encoded random secret (32 bytes)
 */
export function generateSessionSecret(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Hash data with SHA-256
 *
 * @param data - Data to hash (string or Buffer)
 * @returns Hex-encoded hash
 */
export function sha256(data: string | Buffer): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * Hash data with SHA-256 and return Base64
 *
 * @param data - Data to hash
 * @returns Base64-encoded hash
 */
export function sha256Base64(data: string | Buffer): string {
  return crypto.createHash('sha256').update(data).digest('base64');
}

// ============================================
// Export all functions
// ============================================

export default {
  // Event processing
  canonicalizeEvent,
  computeContentHash,
  verifyEventSignature,

  // Hash chain
  appendToHashChain,
  getCurrentChainHash,
  clearChainCache,
  finalizeSessionHash,

  // Certificate signing
  signCertificate,
  verifyCertificateSignature,

  // Utilities
  generateNonce,
  generateSessionSecret,
  sha256,
  sha256Base64,
};
