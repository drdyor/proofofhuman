/**
 * Client-Side Cryptography Module
 * Handles user keypair generation, storage, and event signing
 *
 * Phase 1C: Key Management System
 *
 * Security Features:
 * - Ed25519 keypair generation using Web Crypto API
 * - Private key encrypted with user password (PBKDF2 + AES-GCM)
 * - Secure storage in IndexedDB (not localStorage - XSS protection)
 * - Event signing with private key
 */

import { openDB, type IDBPDatabase } from 'idb';

// ============================================
// Constants
// ============================================

const DB_NAME = 'ProofOfMusicDB';
const DB_VERSION = 1;
const KEYPAIR_STORE = 'keypairs';
const PBKDF2_ITERATIONS = 100000; // 100k iterations for password derivation
const SALT_LENGTH = 16; // 16 bytes
const IV_LENGTH = 12; // 12 bytes for AES-GCM

// ============================================
// Type Definitions
// ============================================

export interface UserKeypair {
  publicKey: string; // Base64-encoded public key (PEM format)
  encryptedPrivateKey: string; // Base64-encoded encrypted private key
  salt: string; // Base64-encoded salt for PBKDF2
  algorithm: 'Ed25519' | 'ECDSA-P256';
  createdAt: string;
}

export interface EventSignature {
  contentHash: string; // Base64-encoded SHA-256 hash
  signature: string; // Base64-encoded signature
  nonce: string; // Hex-encoded random nonce
  algorithm: string;
}

// ============================================
// IndexedDB Setup
// ============================================

/**
 * Open or create the IndexedDB database
 */
async function getDB(): Promise<IDBPDatabase> {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // Create keypair object store if it doesn't exist
      if (!db.objectStoreNames.contains(KEYPAIR_STORE)) {
        db.createObjectStore(KEYPAIR_STORE);
      }
    },
  });
}

// ============================================
// 1. Keypair Generation
// ============================================

/**
 * Generate Ed25519 keypair using Web Crypto API
 *
 * @returns Promise<{ publicKey, privateKey }> in CryptoKey format
 */
async function generateEd25519Keypair(): Promise<CryptoKeyPair> {
  // Check if Ed25519 is supported
  try {
    const keypair = await crypto.subtle.generateKey(
      {
        name: 'Ed25519',
      } as any, // TypeScript doesn't have Ed25519 types yet
      true, // extractable
      ['sign', 'verify']
    );
    return keypair;
  } catch (error) {
    console.warn('Ed25519 not supported, falling back to ECDSA P-256');
    // Fallback to ECDSA if Ed25519 not available
    return generateECDSAKeypair();
  }
}

/**
 * Generate ECDSA P-256 keypair (fallback)
 */
async function generateECDSAKeypair(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey(
    {
      name: 'ECDSA',
      namedCurve: 'P-256',
    },
    true, // extractable
    ['sign', 'verify']
  );
}

/**
 * Export public key to PEM format (Base64)
 */
async function exportPublicKey(publicKey: CryptoKey): Promise<string> {
  const exported = await crypto.subtle.exportKey('spki', publicKey);
  const exportedAsBase64 = btoa(
    String.fromCharCode(...new Uint8Array(exported))
  );

  // Format as PEM
  const pem = `-----BEGIN PUBLIC KEY-----\n${exportedAsBase64}\n-----END PUBLIC KEY-----`;
  return pem;
}

/**
 * Export private key to raw bytes
 */
async function exportPrivateKey(privateKey: CryptoKey): Promise<ArrayBuffer> {
  return crypto.subtle.exportKey('pkcs8', privateKey);
}

// ============================================
// 2. Private Key Encryption
// ============================================

/**
 * Derive encryption key from user password using PBKDF2
 *
 * @param password - User's password
 * @param salt - Random salt (16 bytes)
 * @returns Promise<CryptoKey> for AES-GCM encryption
 */
async function deriveKeyFromPassword(
  password: string,
  salt: Uint8Array
): Promise<CryptoKey> {
  // Import password as key material
  const passwordKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  // Derive AES-GCM key using PBKDF2
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    passwordKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false, // not extractable
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt private key with user password
 *
 * @param privateKeyBytes - Raw private key bytes
 * @param password - User's password
 * @returns Promise<{ encrypted, salt, iv }> all Base64-encoded
 */
async function encryptPrivateKey(
  privateKeyBytes: ArrayBuffer,
  password: string
): Promise<{ encrypted: string; salt: string; iv: string }> {
  // Generate random salt
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));

  // Derive encryption key from password
  const encryptionKey = await deriveKeyFromPassword(password, salt);

  // Generate random IV (nonce) for AES-GCM
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));

  // Encrypt private key
  const encrypted = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
    },
    encryptionKey,
    privateKeyBytes
  );

  // Return Base64-encoded values
  return {
    encrypted: btoa(String.fromCharCode(...new Uint8Array(encrypted))),
    salt: btoa(String.fromCharCode(...salt)),
    iv: btoa(String.fromCharCode(...iv)),
  };
}

/**
 * Decrypt private key with user password
 *
 * @param encryptedBase64 - Base64-encoded encrypted key
 * @param password - User's password
 * @param saltBase64 - Base64-encoded salt
 * @param ivBase64 - Base64-encoded IV
 * @returns Promise<ArrayBuffer> decrypted private key bytes
 */
async function decryptPrivateKey(
  encryptedBase64: string,
  password: string,
  saltBase64: string,
  ivBase64: string
): Promise<ArrayBuffer> {
  // Decode Base64 values
  const encrypted = Uint8Array.from(atob(encryptedBase64), c => c.charCodeAt(0));
  const salt = Uint8Array.from(atob(saltBase64), c => c.charCodeAt(0));
  const iv = Uint8Array.from(atob(ivBase64), c => c.charCodeAt(0));

  // Derive encryption key from password
  const encryptionKey = await deriveKeyFromPassword(password, salt);

  // Decrypt private key
  try {
    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      encryptionKey,
      encrypted
    );
    return decrypted;
  } catch (error) {
    throw new Error('Failed to decrypt private key - incorrect password?');
  }
}

// ============================================
// 3. Keypair Storage (IndexedDB)
// ============================================

/**
 * Store encrypted keypair in IndexedDB
 *
 * @param userId - User ID
 * @param keypair - UserKeypair object
 */
async function storeKeypair(
  userId: number,
  keypair: UserKeypair
): Promise<void> {
  const db = await getDB();
  await db.put(KEYPAIR_STORE, keypair, `user_${userId}`);
}

/**
 * Retrieve keypair from IndexedDB
 *
 * @param userId - User ID
 * @returns Promise<UserKeypair | undefined>
 */
async function getKeypair(userId: number): Promise<UserKeypair | undefined> {
  const db = await getDB();
  return db.get(KEYPAIR_STORE, `user_${userId}`);
}

/**
 * Delete keypair from IndexedDB
 *
 * @param userId - User ID
 */
async function deleteKeypair(userId: number): Promise<void> {
  const db = await getDB();
  await db.delete(KEYPAIR_STORE, `user_${userId}`);
}

// ============================================
// 4. High-Level API - Keypair Management
// ============================================

/**
 * Generate and store a new keypair for the user
 * This is called once during user onboarding
 *
 * @param userId - User ID
 * @param password - Password to encrypt private key
 * @returns Promise<string> Base64-encoded public key (to send to server)
 */
export async function generateAndStoreKeypair(
  userId: number,
  password: string
): Promise<string> {
  // 1. Generate keypair
  const keypair = await generateEd25519Keypair();
  const algorithm = 'Ed25519'; // or 'ECDSA-P256' if fallback

  // 2. Export keys
  const publicKeyPem = await exportPublicKey(keypair.publicKey);
  const privateKeyBytes = await exportPrivateKey(keypair.privateKey);

  // 3. Encrypt private key
  const { encrypted, salt, iv } = await encryptPrivateKey(
    privateKeyBytes,
    password
  );

  // 4. Store in IndexedDB
  const userKeypair: UserKeypair = {
    publicKey: publicKeyPem,
    encryptedPrivateKey: `${encrypted}:${iv}`, // Store IV with encrypted data
    salt,
    algorithm,
    createdAt: new Date().toISOString(),
  };

  await storeKeypair(userId, userKeypair);

  // 5. Return public key to send to server
  return publicKeyPem;
}

/**
 * Check if user has a keypair stored
 *
 * @param userId - User ID
 * @returns Promise<boolean>
 */
export async function hasKeypair(userId: number): Promise<boolean> {
  const keypair = await getKeypair(userId);
  return keypair !== undefined;
}

/**
 * Load and decrypt private key
 *
 * @param userId - User ID
 * @param password - User's password
 * @returns Promise<CryptoKey> Decrypted private key
 */
export async function loadPrivateKey(
  userId: number,
  password: string
): Promise<CryptoKey> {
  const keypair = await getKeypair(userId);
  if (!keypair) {
    throw new Error('No keypair found for user');
  }

  // Parse encrypted key and IV
  const [encryptedBase64, ivBase64] = keypair.encryptedPrivateKey.split(':');

  // Decrypt private key
  const privateKeyBytes = await decryptPrivateKey(
    encryptedBase64,
    password,
    keypair.salt,
    ivBase64
  );

  // Import as CryptoKey
  const algorithm = keypair.algorithm === 'Ed25519'
    ? { name: 'Ed25519' } as any
    : { name: 'ECDSA', namedCurve: 'P-256' };

  return crypto.subtle.importKey(
    'pkcs8',
    privateKeyBytes,
    algorithm,
    false, // not extractable
    ['sign']
  );
}

// ============================================
// 5. Event Signing
// ============================================

/**
 * Sign an event with the user's private key
 *
 * @param eventData - Event data object
 * @param privateKey - User's private key (CryptoKey)
 * @param sessionSecret - Session-specific secret
 * @returns Promise<EventSignature>
 */
export async function signEvent(
  eventData: any,
  privateKey: CryptoKey,
  sessionSecret: string
): Promise<EventSignature> {
  // 1. Generate random nonce
  const nonceBytes = crypto.getRandomValues(new Uint8Array(16));
  const nonce = Array.from(nonceBytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');

  // 2. Canonicalize event data (same as server-side)
  const canonicalData = canonicalizeEventData(eventData.details || eventData.data);

  // 3. Create signing payload
  const payload = {
    data: canonicalData,
    type: eventData.type,
    source: eventData.source,
    action: eventData.action,
    category: eventData.category,
    timestamp: eventData.eventTimestamp || new Date().toISOString(),
    nonce,
    sessionSecret,
  };

  const payloadString = JSON.stringify(payload);

  // 4. Hash payload (SHA-256)
  const encoder = new TextEncoder();
  const payloadBytes = encoder.encode(payloadString);
  const hashBuffer = await crypto.subtle.digest('SHA-256', payloadBytes);
  const contentHash = btoa(String.fromCharCode(...new Uint8Array(hashBuffer)));

  // 5. Sign hash with private key
  const algorithm = privateKey.algorithm.name === 'Ed25519'
    ? { name: 'Ed25519' } as any
    : { name: 'ECDSA', hash: 'SHA-256' };

  const signatureBuffer = await crypto.subtle.sign(
    algorithm,
    privateKey,
    hashBuffer
  );

  const signature = btoa(String.fromCharCode(...new Uint8Array(signatureBuffer)));

  return {
    contentHash,
    signature,
    nonce,
    algorithm: privateKey.algorithm.name,
  };
}

/**
 * Canonicalize event data (client-side version)
 * Must match server-side canonicalization
 */
function canonicalizeEventData(data: any): string {
  if (data === null || data === undefined) {
    return JSON.stringify(null);
  }

  // Remove volatile fields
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

  // Deep sort object keys
  const sortedData = deepSortObject(cleanData);

  return JSON.stringify(sortedData);
}

/**
 * Deep sort object keys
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
// 6. Utility Functions
// ============================================

/**
 * Delete all stored keys (for security/logout)
 *
 * @param userId - User ID
 */
export async function clearKeys(userId: number): Promise<void> {
  await deleteKeypair(userId);
}

/**
 * Export functions
 */
export default {
  generateAndStoreKeypair,
  hasKeypair,
  loadPrivateKey,
  signEvent,
  clearKeys,
};
