/**
 * Client-side cryptography utilities for ProofOfHuman
 * Handles keypair generation, encryption, and event signing
 */

export interface KeyPair {
  publicKey: string;
  privateKey: string;
}

/**
 * Generate Ed25519 keypair using Web Crypto API
 * Returns base64-encoded keys
 */
export async function generateKeyPair(): Promise<KeyPair> {
  try {
    // Generate Ed25519 keypair
    const keyPair = await crypto.subtle.generateKey(
      {
        name: "Ed25519",
      } as any, // Ed25519 is not in all TypeScript definitions yet
      true,
      ["sign", "verify"]
    );

    // Export public key
    const publicKeyBuffer = await crypto.subtle.exportKey("spki", keyPair.publicKey);
    const publicKey = bufferToBase64(publicKeyBuffer);

    // Export private key
    const privateKeyBuffer = await crypto.subtle.exportKey("pkcs8", keyPair.privateKey);
    const privateKey = bufferToBase64(privateKeyBuffer);

    return { publicKey, privateKey };
  } catch (error) {
    console.error("Ed25519 not supported, falling back to ECDSA", error);

    // Fallback to ECDSA P-256 if Ed25519 is not supported
    const keyPair = await crypto.subtle.generateKey(
      {
        name: "ECDSA",
        namedCurve: "P-256",
      },
      true,
      ["sign", "verify"]
    );

    const publicKeyBuffer = await crypto.subtle.exportKey("spki", keyPair.publicKey);
    const publicKey = bufferToBase64(publicKeyBuffer);

    const privateKeyBuffer = await crypto.subtle.exportKey("pkcs8", keyPair.privateKey);
    const privateKey = bufferToBase64(privateKeyBuffer);

    return { publicKey, privateKey };
  }
}

/**
 * Encrypt private key with password using AES-GCM
 */
export async function encryptPrivateKey(
  privateKey: string,
  password: string
): Promise<{ encryptedKey: string; salt: string; iv: string }> {
  // Generate salt
  const saltArray = crypto.getRandomValues(new Uint8Array(16));
  const salt = saltArray.buffer;

  // Derive key from password using PBKDF2
  const passwordKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  const derivedKey = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt,
      iterations: 100000,
      hash: "SHA-256",
    },
    passwordKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"]
  );

  // Generate IV
  const ivArray = crypto.getRandomValues(new Uint8Array(12));
  const iv = ivArray.buffer;

  // Encrypt private key
  const encrypted = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv,
    },
    derivedKey,
    new TextEncoder().encode(privateKey)
  );

  return {
    encryptedKey: bufferToBase64(encrypted),
    salt: bufferToBase64(salt),
    iv: bufferToBase64(iv),
  };
}

/**
 * Decrypt private key with password
 */
export async function decryptPrivateKey(
  encryptedKey: string,
  password: string,
  salt: string,
  iv: string
): Promise<string> {
  // Derive key from password
  const passwordKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

    const derivedKey = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: base64ToBuffer(salt) as ArrayBuffer,
      iterations: 100000,
      hash: "SHA-256",
    },
    passwordKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );

  // Decrypt
  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: base64ToBuffer(iv) as ArrayBuffer,
    },
    derivedKey,
    base64ToBuffer(encryptedKey)
  );

  return new TextDecoder().decode(decrypted);
}

/**
 * Sign event data with private key
 */
export async function signEvent(
  eventData: any,
  privateKey: string,
  sessionSecret: string
): Promise<{ contentHash: string; signature: string }> {
  // Canonicalize event
  const canonical = canonicalizeEvent(eventData);

  // Add timestamp, nonce, sessionSecret
  const timestamp = eventData.timestamp || new Date().toISOString();
  const nonce = eventData.nonce || generateNonce();
  const payload = `${canonical}|${timestamp}|${nonce}|${sessionSecret}`;

  // Compute content hash
  const contentHash = await sha256(payload);

  // Import private key
  try {
    const keyData = base64ToBuffer(privateKey);
    const cryptoKey = await crypto.subtle.importKey(
      "pkcs8",
      keyData,
      {
        name: "Ed25519",
      } as any,
      false,
      ["sign"]
    );

    // Sign the content hash
    const signatureBuffer = await crypto.subtle.sign(
      {
        name: "Ed25519",
      } as any,
      cryptoKey,
      new TextEncoder().encode(contentHash)
    );

    const signature = bufferToBase64(signatureBuffer);

    return { contentHash, signature };
  } catch (error) {
    console.error("Ed25519 signing failed, falling back to ECDSA", error);

    // Fallback to ECDSA
    const keyData = base64ToBuffer(privateKey);
    const cryptoKey = await crypto.subtle.importKey(
      "pkcs8",
      keyData,
      {
        name: "ECDSA",
        namedCurve: "P-256",
      },
      false,
      ["sign"]
    );

    const signatureBuffer = await crypto.subtle.sign(
      {
        name: "ECDSA",
        hash: { name: "SHA-256" },
      },
      cryptoKey,
      new TextEncoder().encode(contentHash)
    );

    const signature = bufferToBase64(signatureBuffer);

    return { contentHash, signature };
  }
}

/**
 * Canonicalize event data (same as server-side)
 */
function canonicalizeEvent(event: any): string {
  const { contentHash, signature, createdAt, id, ...stable } = event;

  const sorted = Object.keys(stable)
    .sort()
    .reduce((acc, key) => {
      acc[key] = stable[key];
      return acc;
    }, {} as Record<string, any>);

  return JSON.stringify(sorted);
}

/**
 * Generate cryptographic nonce
 */
export function generateNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Compute SHA-256 hash
 */
export async function sha256(data: string): Promise<string> {
  const buffer = new TextEncoder().encode(data);
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  return bufferToBase64(hashBuffer);
}

/**
 * Convert ArrayBuffer to base64
 */
function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Convert base64 to ArrayBuffer
 */
function base64ToBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Store keypair in IndexedDB
 */
export async function storeKeypair(
  publicKey: string,
  encryptedPrivateKey: string,
  salt: string,
  iv: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("ProofOfHuman", 1);

    request.onerror = () => reject(request.error);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains("keypairs")) {
        db.createObjectStore("keypairs", { keyPath: "id" });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(["keypairs"], "readwrite");
      const store = transaction.objectStore("keypairs");

      store.put({
        id: "user_keypair",
        publicKey,
        encryptedPrivateKey,
        salt,
        iv,
        createdAt: new Date().toISOString(),
      });

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

/**
 * Retrieve keypair from IndexedDB
 */
export async function getKeypair(): Promise<{
  publicKey: string;
  encryptedPrivateKey: string;
  salt: string;
  iv: string;
} | null> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("ProofOfHuman", 1);

    request.onerror = () => reject(request.error);

    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(["keypairs"], "readonly");
      const store = transaction.objectStore("keypairs");
      const getRequest = store.get("user_keypair");

      getRequest.onsuccess = () => {
        resolve(getRequest.result || null);
      };

      getRequest.onerror = () => reject(getRequest.error);
    };
  });
}

/**
 * Delete keypair from IndexedDB
 */
export async function deleteKeypair(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("ProofOfHuman", 1);

    request.onerror = () => reject(request.error);

    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(["keypairs"], "readwrite");
      const store = transaction.objectStore("keypairs");
      store.delete("user_keypair");

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  });
}
