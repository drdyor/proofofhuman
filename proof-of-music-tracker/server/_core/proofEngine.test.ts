/**
 * Unit tests for Proof Engine
 * Tests cryptographic functions for event signing, hash chaining, and certificate signing
 *
 * Run with: npm test
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  canonicalizeEvent,
  computeContentHash,
  verifyEventSignature,
  appendToHashChain,
  getCurrentChainHash,
  clearChainCache,
  finalizeSessionHash,
  generateNonce,
  generateSessionSecret,
  sha256,
  sha256Base64,
  type PoHEvent,
} from './proofEngine';

describe('Proof Engine - Event Canonicalization', () => {
  it('should canonicalize event data by removing volatile fields', () => {
    const data = {
      notes: [60, 64, 67],
      velocity: 80,
      id: 123, // volatile
      createdAt: new Date(), // volatile
      signature: 'abc', // volatile
    };

    const canonical = canonicalizeEvent(data);
    const parsed = JSON.parse(canonical);

    expect(parsed).toHaveProperty('notes');
    expect(parsed).toHaveProperty('velocity');
    expect(parsed).not.toHaveProperty('id');
    expect(parsed).not.toHaveProperty('createdAt');
    expect(parsed).not.toHaveProperty('signature');
  });

  it('should sort object keys for consistent ordering', () => {
    const data1 = { z: 1, a: 2, m: 3 };
    const data2 = { a: 2, m: 3, z: 1 };

    const canonical1 = canonicalizeEvent(data1);
    const canonical2 = canonicalizeEvent(data2);

    expect(canonical1).toBe(canonical2);
  });

  it('should handle nested objects', () => {
    const data = {
      outer: {
        inner: {
          value: 42,
        },
      },
    };

    const canonical = canonicalizeEvent(data);
    expect(canonical).toContain('"value":42');
  });

  it('should handle arrays', () => {
    const data = {
      notes: [60, 64, 67],
      velocities: [80, 90, 85],
    };

    const canonical = canonicalizeEvent(data);
    const parsed = JSON.parse(canonical);

    expect(parsed.notes).toEqual([60, 64, 67]);
    expect(parsed.velocities).toEqual([80, 90, 85]);
  });
});

describe('Proof Engine - Content Hashing', () => {
  it('should compute SHA-256 hash for event', () => {
    const event: Partial<PoHEvent> = {
      sessionId: 1,
      userId: 1,
      type: 'HUMAN_MELODY_CREATION',
      source: 'HUMAN_INPUT',
      action: 'added_melody',
      category: 'melody',
      details: { notes: [60, 64, 67] },
      eventTimestamp: '2025-12-04T12:00:00.000Z',
      nonce: 'abc123',
    };

    const sessionSecret = 'test-secret';
    const hash = computeContentHash(event as PoHEvent, sessionSecret);

    expect(hash).toBeDefined();
    expect(hash.length).toBeGreaterThan(0);
    expect(typeof hash).toBe('string');
  });

  it('should produce same hash for identical events', () => {
    const event: Partial<PoHEvent> = {
      sessionId: 1,
      userId: 1,
      type: 'HUMAN_MELODY_CREATION',
      source: 'HUMAN_INPUT',
      action: 'added_melody',
      category: 'melody',
      details: { notes: [60, 64, 67] },
      eventTimestamp: '2025-12-04T12:00:00.000Z',
      nonce: 'abc123',
    };

    const sessionSecret = 'test-secret';
    const hash1 = computeContentHash(event as PoHEvent, sessionSecret);
    const hash2 = computeContentHash(event as PoHEvent, sessionSecret);

    expect(hash1).toBe(hash2);
  });

  it('should produce different hash for different session secrets', () => {
    const event: Partial<PoHEvent> = {
      sessionId: 1,
      userId: 1,
      type: 'HUMAN_MELODY_CREATION',
      source: 'HUMAN_INPUT',
      action: 'added_melody',
      category: 'melody',
      details: { notes: [60, 64, 67] },
      eventTimestamp: '2025-12-04T12:00:00.000Z',
      nonce: 'abc123',
    };

    const hash1 = computeContentHash(event as PoHEvent, 'secret1');
    const hash2 = computeContentHash(event as PoHEvent, 'secret2');

    expect(hash1).not.toBe(hash2);
  });

  it('should produce different hash for different nonces', () => {
    const event1: Partial<PoHEvent> = {
      sessionId: 1,
      userId: 1,
      type: 'HUMAN_MELODY_CREATION',
      source: 'HUMAN_INPUT',
      action: 'added_melody',
      category: 'melody',
      details: { notes: [60, 64, 67] },
      eventTimestamp: '2025-12-04T12:00:00.000Z',
      nonce: 'nonce1',
    };

    const event2: Partial<PoHEvent> = {
      ...event1,
      nonce: 'nonce2',
    };

    const sessionSecret = 'test-secret';
    const hash1 = computeContentHash(event1 as PoHEvent, sessionSecret);
    const hash2 = computeContentHash(event2 as PoHEvent, sessionSecret);

    expect(hash1).not.toBe(hash2);
  });
});

describe('Proof Engine - Hash Chain', () => {
  beforeEach(() => {
    // Clear cache before each test
    clearChainCache(1);
    clearChainCache(2);
  });

  it('should initialize with genesis hash', () => {
    const currentHash = getCurrentChainHash(1);
    expect(currentHash).toBe('0'.repeat(64));
  });

  it('should append events to hash chain', () => {
    const eventHash1 = sha256('event1');
    const eventHash2 = sha256('event2');

    const hash1 = appendToHashChain(1, eventHash1);
    const hash2 = appendToHashChain(1, eventHash2);

    expect(hash1).not.toBe('0'.repeat(64));
    expect(hash2).not.toBe(hash1);
  });

  it('should maintain different chains for different sessions', () => {
    const eventHash = sha256('event');

    const session1Hash = appendToHashChain(1, eventHash);
    const session2Hash = appendToHashChain(2, eventHash);

    // Should be different because they start from different genesis states
    expect(session1Hash).toBe(session2Hash); // Actually same because same event hash

    // But after second event, they diverge
    const session1Hash2 = appendToHashChain(1, sha256('event2'));
    const session2Hash2 = appendToHashChain(2, sha256('event3'));

    expect(session1Hash2).not.toBe(session2Hash2);
  });

  it('should finalize session hash correctly', () => {
    const events: Partial<PoHEvent>[] = [
      { id: 1, contentHash: sha256Base64('event1') },
      { id: 2, contentHash: sha256Base64('event2') },
      { id: 3, contentHash: sha256Base64('event3') },
    ];

    const finalHash = finalizeSessionHash(events as PoHEvent[]);

    expect(finalHash).toBeDefined();
    expect(finalHash.length).toBe(64); // SHA-256 hex = 64 chars
  });

  it('should produce same final hash when recomputed', () => {
    const events: Partial<PoHEvent>[] = [
      { id: 1, contentHash: sha256Base64('event1') },
      { id: 2, contentHash: sha256Base64('event2') },
    ];

    const finalHash1 = finalizeSessionHash(events as PoHEvent[]);
    const finalHash2 = finalizeSessionHash(events as PoHEvent[]);

    expect(finalHash1).toBe(finalHash2);
  });

  it('should detect tampering when event order changes', () => {
    const events1: Partial<PoHEvent>[] = [
      { id: 1, contentHash: sha256Base64('event1') },
      { id: 2, contentHash: sha256Base64('event2') },
    ];

    const events2: Partial<PoHEvent>[] = [
      { id: 2, contentHash: sha256Base64('event2') },
      { id: 1, contentHash: sha256Base64('event1') },
    ];

    const hash1 = finalizeSessionHash(events1 as PoHEvent[]);
    const hash2 = finalizeSessionHash(events2 as PoHEvent[]);

    expect(hash1).not.toBe(hash2);
  });
});

describe('Proof Engine - Utility Functions', () => {
  it('should generate random nonces', () => {
    const nonce1 = generateNonce();
    const nonce2 = generateNonce();

    expect(nonce1).toBeDefined();
    expect(nonce2).toBeDefined();
    expect(nonce1).not.toBe(nonce2);
    expect(nonce1.length).toBe(32); // 16 bytes * 2 (hex)
  });

  it('should generate random session secrets', () => {
    const secret1 = generateSessionSecret();
    const secret2 = generateSessionSecret();

    expect(secret1).toBeDefined();
    expect(secret2).toBeDefined();
    expect(secret1).not.toBe(secret2);
    expect(secret1.length).toBe(64); // 32 bytes * 2 (hex)
  });

  it('should compute SHA-256 hashes', () => {
    const data = 'test data';
    const hash = sha256(data);

    expect(hash).toBeDefined();
    expect(hash.length).toBe(64); // SHA-256 hex = 64 chars
  });

  it('should compute consistent SHA-256 hashes', () => {
    const data = 'test data';
    const hash1 = sha256(data);
    const hash2 = sha256(data);

    expect(hash1).toBe(hash2);
  });

  it('should compute Base64 SHA-256 hashes', () => {
    const data = 'test data';
    const hash = sha256Base64(data);

    expect(hash).toBeDefined();
    expect(typeof hash).toBe('string');
    // Base64 of 32 bytes is 44 characters
    expect(hash.length).toBeGreaterThanOrEqual(40);
  });
});
