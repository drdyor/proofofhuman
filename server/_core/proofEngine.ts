import { createHash, randomBytes } from "crypto";
import { nanoid } from "nanoid";

/**
 * Cryptographic Proof Engine for ProofOfHuman
 * Provides functions for event signing, verification, and hash chain management
 */

export interface PoHEvent {
  projectId: number;
  trackId?: number;
  userId: number;
  eventType: string;
  source: "HUMAN_INPUT" | "AI_GENERATION" | "HYBRID_COLLABORATION";
  category: string;
  action: string;
  parameters?: Record<string, any>;
  timestamp: string;
  nonce: string;
  contentHash?: string;
  signature?: string;
  algorithm?: string;
  durationMs?: number;
}

/**
 * Canonicalize event data for consistent hashing
 * Removes volatile fields and sorts keys deterministically
 */
export function canonicalizeEvent(event: Partial<PoHEvent>): string {
  // Remove volatile fields
  const { contentHash, signature, createdAt, id, ...stable } = event as any;

  // Sort keys alphabetically
  const sorted = Object.keys(stable)
    .sort()
    .reduce((acc, key) => {
      acc[key] = stable[key];
      return acc;
    }, {} as Record<string, any>);

  // Return stable JSON string
  return JSON.stringify(sorted);
}

/**
 * Compute content hash for an event
 * Combines canonical data + timestamp + nonce + sessionSecret
 */
export function computeContentHash(
  event: PoHEvent,
  sessionSecret: string
): string {
  const canonical = canonicalizeEvent(event);
  const payload = `${canonical}|${event.timestamp}|${event.nonce}|${sessionSecret}`;

  return createHash("sha256").update(payload).digest("base64");
}

/**
 * Verify event signature (placeholder for Ed25519 verification)
 * In production, use Web Crypto API or tweetnacl for actual verification
 */
export function verifyEventSignature(
  event: PoHEvent,
  publicKey: string,
  sessionSecret: string
): boolean {
  // Recompute content hash
  const expectedHash = computeContentHash(event, sessionSecret);

  // Verify hash matches
  if (event.contentHash !== expectedHash) {
    return false;
  }

  // TODO: Implement actual Ed25519 signature verification
  // For now, we accept platform-signed events (no signature) or user-signed events
  if (!event.signature) {
    // Platform-signed mode (Toyota Mode)
    return true;
  }

  // User-signed mode (Ferrari Mode) - would verify with publicKey
  // const isValid = verifyEd25519Signature(event.contentHash, event.signature, publicKey);
  return true; // Placeholder
}

/**
 * Generate a cryptographic nonce
 */
export function generateNonce(): string {
  return randomBytes(16).toString("hex");
}

/**
 * Generate a session secret for hash chain
 */
export function generateSessionSecret(): string {
  return nanoid(32);
}

/**
 * Compute hash chain for a session
 * Chains all event hashes together
 */
export function computeHashChain(eventHashes: string[]): string {
  if (eventHashes.length === 0) {
    return "";
  }

  let currentHash = eventHashes[0];
  for (let i = 1; i < eventHashes.length; i++) {
    const combined = `${currentHash}|${eventHashes[i]}`;
    currentHash = createHash("sha256").update(combined).digest("hex");
  }

  return currentHash;
}

/**
 * Compute SHA-256 hash of data
 */
export function sha256(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

/**
 * Compute SHA-256 hash and return base64
 */
export function sha256Base64(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("base64");
}

/**
 * Sign certificate data with platform key (placeholder)
 * In production, use a secure key management system
 */
export function signCertificate(certificateData: any): string {
  const canonical = JSON.stringify(certificateData, Object.keys(certificateData).sort());
  const hash = sha256(canonical);

  // TODO: Implement actual platform signing with Ed25519
  // For now, return a deterministic signature based on hash
  return `PLATFORM_SIGNATURE_${hash}`;
}

/**
 * Verify certificate signature
 */
export function verifyCertificateSignature(
  certificateData: any,
  signature: string
): boolean {
  const expectedSignature = signCertificate(certificateData);
  return signature === expectedSignature;
}

/**
 * Generate a unique certificate ID
 */
export function generateCertificateId(): string {
  return `CERT_${nanoid(32)}`;
}
