# ProofOfMusic Compliance Mode - Implementation Plan

## Overview
This document provides a step-by-step implementation plan for building the ProofOfMusic Compliance Mode system. It builds in foundational layers, starting with cryptographic infrastructure and ending with user-facing features and AI platform integrations.

---

## PHASE 1: Cryptographic Foundation (Weeks 1-2)

### 1A. Database Schema Updates
**Goal:** Add cryptographic fields to support proof-of-human specification

**Current State:**
- Basic tables exist: `users`, `music_sessions`, `activity_logs`, `user_integrations`, `compliance_checklists`, `certificates`
- Missing: cryptographic proof fields

**Updates Needed:**

#### Users Table
```sql
ALTER TABLE users ADD COLUMN public_key TEXT;
```

#### Sessions Table
```sql
ALTER TABLE music_sessions ADD COLUMN human_seed_hash VARCHAR(64);
ALTER TABLE music_sessions ADD COLUMN final_hash VARCHAR(64);
ALTER TABLE music_sessions ADD COLUMN session_secret VARCHAR(64);
ALTER TABLE music_sessions ADD COLUMN pass_legal BOOLEAN DEFAULT FALSE;
```

#### Activity Logs Table (rename to `events`)
```sql
ALTER TABLE activity_logs RENAME TO events;
ALTER TABLE events ADD COLUMN content_hash VARCHAR(88); -- Base64 SHA-256
ALTER TABLE events ADD COLUMN signature TEXT;
ALTER TABLE events ADD COLUMN nonce VARCHAR(32);
ALTER TABLE events ADD COLUMN algorithm VARCHAR(50) DEFAULT 'ED25519';
ALTER TABLE events ADD COLUMN data JSON; -- Already exists as 'details'
ALTER TABLE events MODIFY COLUMN type VARCHAR(100); -- Expand for new event types
```

#### Certificates Table
```sql
ALTER TABLE certificates ADD COLUMN session_hash VARCHAR(64) NOT NULL;
ALTER TABLE certificates ADD COLUMN pass_legal BOOLEAN DEFAULT FALSE;
ALTER TABLE certificates ADD COLUMN cert_signature TEXT;
ALTER TABLE certificates ADD COLUMN algorithm VARCHAR(50) DEFAULT 'ED25519';
```

**Files to Update:**
- `drizzle/schema.ts` - Add new columns to table definitions
- `drizzle/migrations/` - Generate migration files with `pnpm db:push`

---

### 1B. Proof Engine Foundation
**Goal:** Build core cryptographic module for signing, verification, and hash chaining

**Create New File:** `server/_core/proofEngine.ts`

**Functions to Implement:**

```typescript
// 1. Canonicalization
export function canonicalizeEvent(data: any): string
  - Remove volatile fields (timestamp, signature, nonce, id)
  - Sort object keys deterministically
  - Return stable JSON string

// 2. Content Hashing
export function computeContentHash(
  event: PoHEvent,
  sessionSecret: string
): string
  - Combine canonical data + timestamp + nonce + sessionSecret
  - Compute SHA-256
  - Return hex or Base64 digest

// 3. Signature Verification
export function verifyEventSignature(
  event: PoHEvent,
  publicKey: string,
  sessionSecret: string
): boolean
  - Recompute content hash
  - Verify signature using user's public key (Ed25519)
  - Return true/false

// 4. Hash Chain Management
export function appendToHashChain(
  sessionId: string,
  eventHash: string
): Promise<string>
  - Fetch current chain hash from DB or cache
  - Compute: newHash = SHA-256(currentHash + eventHash)
  - Store and return new hash

export function finalizeSessionHash(
  sessionId: string
): Promise<string>
  - Fetch all events in order
  - Recompute entire chain from scratch
  - Return final hash

// 5. Certificate Signing
export function signCertificate(
  certificateData: any,
  platformPrivateKey: string
): string
  - Hash certificate data
  - Sign with platform's private key
  - Return Base64 signature
```

**Dependencies:**
- `crypto` (Node.js built-in)
- `tweetnacl` for Ed25519 signing (or use Node 15+ crypto.subtle)

---

### 1C. Key Management System
**Goal:** Generate and manage user keypairs securely

**Client-Side (Frontend):**

**Create New File:** `client/src/lib/crypto.ts`

```typescript
// 1. Generate User Keypair
export async function generateKeyPair(): Promise<{
  publicKey: string;
  privateKey: string;
}>
  - Use Web Crypto API: crypto.subtle.generateKey
  - Algorithm: Ed25519 or ECDSA with P-256
  - Export keys as Base64 strings

// 2. Encrypt Private Key
export async function encryptPrivateKey(
  privateKey: string,
  password: string
): Promise<{ encryptedKey: string; salt: string }>
  - Derive key from password using PBKDF2
  - Encrypt private key with AES-GCM
  - Return encrypted blob + salt

// 3. Store in IndexedDB
export async function storeKeypair(
  publicKey: string,
  encryptedPrivateKey: string,
  salt: string
): Promise<void>
  - Use `idb` library
  - Store in 'keypairs' object store

// 4. Sign Event
export async function signEvent(
  event: PoHEvent,
  privateKey: string,
  sessionSecret: string
): Promise<{ contentHash: string; signature: string }>
  - Canonicalize event data
  - Add timestamp, nonce, sessionSecret
  - Hash payload (SHA-256)
  - Sign hash with private key
  - Return signature
```

**Server-Side:**

**Update:** `server/routers.ts` - Add endpoint to register public key

```typescript
auth: router({
  registerPublicKey: protectedProcedure
    .input(z.object({ publicKey: z.string() }))
    .mutation(async ({ ctx, input }) => {
      // Store public key in users table
      await db.updateUser(ctx.user.id, { publicKey: input.publicKey });
      return { success: true };
    }),
}),
```

---

### 1D. Human Seed Validation
**Goal:** Enforce mandatory human seed on every session creation

**Update:** `server/routers.ts` - Modify `sessions.create` endpoint

```typescript
sessions: router({
  create: protectedProcedure
    .input(z.object({
      title: z.string().min(1),
      description: z.string().optional(),
      genre: z.string().optional(),
      mandatoryHumanSeed: z.object({
        type: z.enum(['melody_midi', 'lyrics', 'chord_progression', 'audio_recording']),
        data: z.string(), // Base64 encoded
        hash: z.string(), // SHA-256 of raw seed data
      }),
    }))
    .mutation(async ({ ctx, input }) => {
      // 1. Validate seed is non-empty
      if (!input.mandatoryHumanSeed.data) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Human seed is required' });
      }

      // 2. Verify hash
      const computedHash = sha256(Buffer.from(input.mandatoryHumanSeed.data, 'base64'));
      if (computedHash !== input.mandatoryHumanSeed.hash) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Seed hash mismatch' });
      }

      // 3. Generate session secret
      const sessionSecret = nanoid(32);

      // 4. Create session
      const result = await db.createMusicSession(ctx.user.id, {
        ...input,
        humanSeedHash: input.mandatoryHumanSeed.hash,
        sessionSecret,
      });

      return {
        success: true,
        sessionId: result.insertId,
        sessionSecret, // Return to client for event signing
      };
    }),
}),
```

**Frontend Component:**

**Create:** `client/src/components/SeedInput.tsx`

```typescript
// Form to capture human seed
// - File upload for MIDI/audio
// - Text area for lyrics
// - Chord progression input
// Compute SHA-256 hash of seed before submitting
```

---

## PHASE 2: Event Signing & Hash Chain (Weeks 2-3)

### 2A. Enhanced Event Types
**Goal:** Add post-AI editing event types to track human modifications

**Update:** `drizzle/schema.ts`

Add new event types to the `type` field enum:

```typescript
// Human creation events
'HUMAN_MELODY_CREATION'
'HUMAN_LYRIC_WRITING'
'HUMAN_ARRANGEMENT'
'HUMAN_MIXING'
'HUMAN_OVERDUB'
'HUMAN_STITCHING'
'MANUAL_STRUCTURING'
'HUMAN_MIXING_DECISION'

// AI generation events
'AI_GENERATION_UNMODIFIED'
'AI_GENERATION_MODIFIED'
'AI_MELODY'
'AI_LYRICS'

// Post-AI editing events (NEW)
'AI_OUTPUT_SELECTION'
'AI_CONTENT_TRIM'
'AI_CONTENT_REARRANGE'
'AI_PARAMETER_OVERRIDE'
'AI_MIDI_QUANTIZE_REMOVE'
'AI_LYRICS_REWRITE'

// Special events
'SEED_EVENT'
'FINAL_APPROVAL'
```

---

### 2B. Event Signing System
**Goal:** Sign events on client, verify on server

**Client-Side Flow:**

**Update:** `client/src/pages/sessions/[id].tsx`

```typescript
async function logActivity(activityData) {
  // 1. Add timestamp and nonce
  const event = {
    ...activityData,
    timestamp: new Date().toISOString(),
    nonce: generateNonce(),
  };

  // 2. Sign event
  const { contentHash, signature } = await signEvent(
    event,
    userPrivateKey,
    sessionSecret
  );

  // 3. Send to server
  await trpc.activities.log.mutate({
    ...event,
    contentHash,
    signature,
    algorithm: 'ED25519',
  });
}
```

**Server-Side Verification:**

**Update:** `server/routers.ts` - Modify `activities.log`

```typescript
activities: router({
  log: protectedProcedure
    .input(z.object({
      sessionId: z.number(),
      type: z.string(),
      source: z.enum(['HUMAN_INPUT', 'AI_GENERATION', 'HYBRID_COLLABORATION']),
      action: z.string(),
      category: z.string(),
      data: z.record(z.unknown()),
      timestamp: z.string(),
      nonce: z.string(),
      contentHash: z.string(),
      signature: z.string(),
      algorithm: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      // 1. Verify session ownership
      const session = await db.getMusicSession(input.sessionId);
      if (!session || session.userId !== ctx.user.id) {
        throw new TRPCError({ code: 'NOT_FOUND' });
      }

      // 2. Get user's public key
      const user = await db.getUserById(ctx.user.id);
      if (!user.publicKey) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'User public key not registered',
        });
      }

      // 3. Verify signature
      const isValid = await proofEngine.verifyEventSignature(
        input,
        user.publicKey,
        session.sessionSecret
      );

      if (!isValid) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Invalid signature',
        });
      }

      // 4. Update hash chain
      await proofEngine.appendToHashChain(input.sessionId, input.contentHash);

      // 5. Store event
      await db.logActivity(input);

      return { success: true };
    }),
}),
```

---

### 2C. Hash Chain Implementation
**Goal:** Maintain append-only hash chain for tamper detection

**Implementation in `server/_core/proofEngine.ts`:**

```typescript
// In-memory cache for current chain hashes
const chainCache = new Map<string, string>();

export async function appendToHashChain(
  sessionId: string,
  eventHash: string
): Promise<string> {
  // Get current hash (from cache or DB)
  let currentHash = chainCache.get(sessionId);

  if (!currentHash) {
    // First event in session - initialize
    currentHash = '0'.repeat(64); // Genesis hash
  }

  // Compute new hash: SHA-256(currentHash + eventHash)
  const newHash = sha256(currentHash + eventHash);

  // Update cache
  chainCache.set(sessionId, newHash);

  // Optionally store in DB for durability
  await db.updateSessionChainHash(sessionId, newHash);

  return newHash;
}

export async function finalizeSessionHash(
  sessionId: string
): Promise<string> {
  // Fetch all events in order
  const events = await db.getSessionActivities(sessionId);

  // Recompute chain from scratch
  let currentHash = '0'.repeat(64);
  for (const event of events) {
    currentHash = sha256(currentHash + event.contentHash);
  }

  return currentHash;
}
```

---

## PHASE 3: Legal Compliance & Certificate Signing (Weeks 3-4)

### 3A. Legal Compliance Scorer
**Goal:** Rule-based scorer that checks 5 conditions for legal compliance

**Create New File:** `server/_core/scoringService.ts`

```typescript
export interface LegalScore {
  passesLegal: boolean;
  checks: {
    hasSeed: boolean;
    hasSubstantialEdits: boolean; // >= 3 editing events
    hasSelection: boolean; // >= 1 AI_OUTPUT_SELECTION
    aiContentModified: boolean; // > 30% of AI content modified
    hasFinalApproval: boolean;
  };
  humanPercentage: number;
  editCount: number;
  aiCount: number;
}

export function calculateLegalScore(events: PoHEvent[]): LegalScore {
  let humanCount = 0;
  let aiCount = 0;
  let editCount = 0;
  let selectionCount = 0;
  let hasSeed = false;
  let hasFinalApproval = false;

  // Event type categorization
  const humanEventTypes = [
    'HUMAN_MELODY_CREATION',
    'HUMAN_LYRIC_WRITING',
    'HUMAN_ARRANGEMENT',
    'HUMAN_MIXING',
    'HUMAN_OVERDUB',
    'HUMAN_STITCHING',
    'MANUAL_STRUCTURING',
    'HUMAN_MIXING_DECISION',
  ];

  const editEventTypes = [
    'AI_CONTENT_TRIM',
    'AI_CONTENT_REARRANGE',
    'HUMAN_OVERDUB',
    'AI_LYRICS_REWRITE',
    'AI_PARAMETER_OVERRIDE',
    'HUMAN_STITCHING',
    'AI_MIDI_QUANTIZE_REMOVE',
  ];

  // Count events
  events.forEach(event => {
    if (humanEventTypes.includes(event.type)) {
      humanCount++;
    }
    if (event.source === 'AI_GENERATION') {
      aiCount++;
    }
    if (editEventTypes.includes(event.type)) {
      editCount++;
    }
    if (event.type === 'AI_OUTPUT_SELECTION') {
      selectionCount++;
    }
    if (event.type === 'SEED_EVENT') {
      hasSeed = true;
    }
    if (event.type === 'FINAL_APPROVAL') {
      hasFinalApproval = true;
    }
  });

  // Calculate percentages
  const totalEvents = humanCount + aiCount;
  const humanPercentage = totalEvents > 0 ? (humanCount / totalEvents) * 100 : 0;
  const modificationRatio = aiCount > 0 ? editCount / aiCount : 0;

  // Legal compliance checks
  const checks = {
    hasSeed,
    hasSubstantialEdits: editCount >= 3,
    hasSelection: selectionCount >= 1,
    aiContentModified: modificationRatio > 0.3,
    hasFinalApproval,
  };

  // Pass if ALL checks pass
  const passesLegal = Object.values(checks).every(check => check === true);

  return {
    passesLegal,
    checks,
    humanPercentage,
    editCount,
    aiCount,
  };
}
```

**Update:** `server/routers.ts` - Modify `sessions.update` (end session)

```typescript
update: protectedProcedure
  .input(z.object({
    sessionId: z.number(),
    status: z.enum(['completed']).optional(),
  }))
  .mutation(async ({ ctx, input }) => {
    if (input.status === 'completed') {
      // 1. Finalize hash chain
      const finalHash = await proofEngine.finalizeSessionHash(input.sessionId);

      // 2. Calculate legal score
      const events = await db.getSessionActivities(input.sessionId);
      const legalScore = scoringService.calculateLegalScore(events);

      // 3. Update session
      await db.updateMusicSession(input.sessionId, {
        status: 'completed',
        endedAt: new Date(),
        finalHash,
        humanPercentage: legalScore.humanPercentage,
        passLegal: legalScore.passesLegal,
      });

      return {
        success: true,
        finalHash,
        humanPercentage: legalScore.humanPercentage,
        passLegal: legalScore.passesLegal,
      };
    }
  }),
```

---

### 3B. Platform Certificate Signing
**Goal:** Platform signs certificates with its private key

**Generate Platform Keypair (One-time setup):**

```bash
# Run this once to generate platform keys
node -e "
const crypto = require('crypto');
const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
});
console.log('PUBLIC KEY:', publicKey);
console.log('PRIVATE KEY:', privateKey);
"
```

**Store in Environment Variables:**
```env
PLATFORM_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----..."
PLATFORM_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----..."
```

**Update:** `server/_core/proofEngine.ts`

```typescript
export function signCertificate(certificateData: any): string {
  const privateKey = process.env.PLATFORM_PRIVATE_KEY;
  if (!privateKey) {
    throw new Error('Platform private key not configured');
  }

  // Hash certificate data
  const dataString = JSON.stringify({
    sessionId: certificateData.sessionId,
    sessionHash: certificateData.sessionHash,
    humanPercentage: certificateData.humanPercentage,
    passLegal: certificateData.passLegal,
    issuedAt: certificateData.issuedAt,
  });

  const hash = crypto.createHash('sha256').update(dataString).digest();

  // Sign hash
  const signature = crypto.sign(null, hash, {
    key: privateKey,
    format: 'pem',
    type: 'pkcs8',
  });

  return signature.toString('base64');
}
```

**Update:** `server/routers.ts` - `certificates.generate`

```typescript
generate: protectedProcedure
  .input(z.object({
    sessionId: z.number(),
    trackTitle: z.string(),
    artistName: z.string(),
  }))
  .mutation(async ({ ctx, input }) => {
    const session = await db.getMusicSession(input.sessionId);

    // Prepare certificate data
    const certData = {
      sessionId: input.sessionId,
      sessionHash: session.finalHash,
      humanPercentage: parseFloat(session.humanPercentage),
      passLegal: session.passLegal,
      issuedAt: new Date().toISOString(),
      trackTitle: input.trackTitle,
      artistName: input.artistName,
    };

    // Sign certificate
    const certSignature = proofEngine.signCertificate(certData);

    // Store certificate
    const result = await db.createCertificate({
      ...certData,
      userId: ctx.user.id,
      certificateNumber: `POMT-${Date.now()}-${nanoid(8)}`,
      aiPercentage: 100 - parseFloat(session.humanPercentage),
      certSignature,
      algorithm: 'ED25519',
    });

    return { success: true, certificateId: result.insertId };
  }),
```

---

### 3C. Certificate Verification System
**Goal:** Public endpoint to verify certificate authenticity

**Update:** `server/routers.ts` - Add public verification endpoint

```typescript
certificates: router({
  verify: publicProcedure // No auth required
    .input(z.object({ certificateId: z.number() }))
    .query(async ({ input }) => {
      // 1. Fetch certificate
      const cert = await db.getCertificate(input.certificateId);
      if (!cert) {
        return {
          isValid: false,
          issues: ['Certificate not found'],
        };
      }

      // 2. Fetch session and events
      const session = await db.getMusicSession(cert.sessionId);
      const events = await db.getSessionActivities(cert.sessionId);

      // 3. Recompute session hash
      const recomputedHash = await proofEngine.finalizeSessionHash(cert.sessionId);

      // 4. Check hash match
      const sessionHashMatches = recomputedHash === cert.sessionHash;

      // 5. Verify platform signature
      const platformPublicKey = process.env.PLATFORM_PUBLIC_KEY;
      const certDataString = JSON.stringify({
        sessionId: cert.sessionId,
        sessionHash: cert.sessionHash,
        humanPercentage: parseFloat(cert.humanPercentage),
        passLegal: cert.passLegal,
        issuedAt: cert.issuedAt.toISOString(),
      });

      const hash = crypto.createHash('sha256').update(certDataString).digest();
      const signatureValid = crypto.verify(
        null,
        hash,
        { key: platformPublicKey, format: 'pem', type: 'spki' },
        Buffer.from(cert.certSignature, 'base64')
      );

      // Determine validity
      const isValid = sessionHashMatches && signatureValid;
      const issues = [];
      if (!sessionHashMatches) issues.push('Session hash mismatch - events may be tampered');
      if (!signatureValid) issues.push('Invalid platform signature');

      return {
        certificateId: cert.id,
        isValid,
        issues,
        sessionHashMatches,
        signatureValid,
        humanPercentage: parseFloat(cert.humanPercentage),
        passLegal: cert.passLegal,
        sessionId: cert.sessionId,
      };
    }),
}),
```

---

## PHASE 4: Fraud Detection & AI Platform Integration (Weeks 4-5)

### 4A. Fraud Detection Module
**Goal:** Detect automated/bot behavior

**Create New File:** `server/_core/fraudDetection.ts`

```typescript
export interface FraudFlags {
  perfectTiming: boolean;
  uniformVelocity: boolean;
  eventFlood: boolean;
  suspicious: boolean;
}

export function detectFraud(events: PoHEvent[]): FraudFlags {
  const midiEvents = events.filter(e =>
    e.type.includes('MIDI') && e.data.timing !== undefined
  );

  // 1. Perfect quantization check (>10% perfectly on grid)
  const perfectlyQuantized = midiEvents.filter(e => {
    const timing = e.data.timing as number;
    return timing % 0.25 === 0; // Quarter-note grid
  });
  const perfectTiming = midiEvents.length > 0 &&
    perfectlyQuantized.length / midiEvents.length > 0.1;

  // 2. Uniform velocity check (variance < 1)
  const velocities = midiEvents
    .map(e => e.data.velocity as number)
    .filter(v => v !== undefined);

  let uniformVelocity = false;
  if (velocities.length > 5) {
    const avg = velocities.reduce((a, b) => a + b, 0) / velocities.length;
    const variance = velocities.reduce(
      (sum, v) => sum + Math.pow(v - avg, 2),
      0
    ) / velocities.length;
    uniformVelocity = variance < 1;
  }

  // 3. Event flood check (>50 events per second)
  let eventFlood = false;
  if (events.length > 2) {
    const firstTime = new Date(events[0].timestamp).getTime();
    const lastTime = new Date(events[events.length - 1].timestamp).getTime();
    const durationSeconds = (lastTime - firstTime) / 1000;
    const eventsPerSecond = events.length / durationSeconds;
    eventFlood = eventsPerSecond > 50;
  }

  const suspicious = perfectTiming || uniformVelocity || eventFlood;

  return {
    perfectTiming,
    uniformVelocity,
    eventFlood,
    suspicious,
  };
}
```

**Update:** Run fraud detection during session finalization and store flags

---

### 4B. Suno API Integration
**Goal:** Wrap Suno API to auto-log AI generation events

**Create New File:** `server/_core/sunoIntegration.ts`

```typescript
import axios from 'axios';

export async function generateWithSuno(
  prompt: string,
  userApiKey: string,
  sessionId: number,
  userId: number
): Promise<{ trackUrl: string; trackId: string }> {
  // 1. Call Suno API
  const response = await axios.post('https://api.suno.ai/v1/generate', {
    prompt,
    // ... other Suno params
  }, {
    headers: { 'Authorization': `Bearer ${userApiKey}` },
  });

  const { track_url, track_id } = response.data;

  // 2. Auto-log AI generation event
  await db.logActivity({
    sessionId,
    userId,
    type: 'AI_GENERATION_UNMODIFIED',
    source: 'AI_GENERATION',
    action: 'generated_music_from_prompt',
    category: 'melody',
    description: `Suno generated track from prompt: "${prompt}"`,
    details: {
      prompt,
      trackId: track_id,
      platform: 'suno',
    },
    source: 'suno',
    // Note: This event should be signed on client
  });

  return { trackUrl: track_url, trackId: track_id };
}
```

**Add tRPC Endpoint:**

```typescript
integrations: router({
  generateSuno: protectedProcedure
    .input(z.object({
      sessionId: z.number(),
      prompt: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Get user's Suno API key
      const integration = await db.getUserIntegration(ctx.user.id, 'suno');
      if (!integration || !integration.apiKey) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Suno integration not connected',
        });
      }

      // Generate with Suno
      const result = await sunoIntegration.generateWithSuno(
        input.prompt,
        integration.apiKey,
        input.sessionId,
        ctx.user.id
      );

      return result;
    }),
}),
```

---

### 4C. Udio API Integration
**Goal:** Same as Suno but for Udio

**Create New File:** `server/_core/udioIntegration.ts`

(Similar structure to Suno integration)

---

## PHASE 5: Frontend UI & Visualization (Weeks 5-6)

### 5A. Activity Auto-Tracking UI
**Goal:** Build UI that makes it easy to log activities as you work

**Create:** `client/src/components/ActivityLogger.tsx`

```tsx
// Floating panel that stays on screen during session
// Quick buttons to log common activities:
// - "Added Human Melody" -> HUMAN_MELODY_CREATION
// - "Generated with AI" -> AI_GENERATION_UNMODIFIED
// - "Edited AI Output" -> AI_CONTENT_TRIM
// - "Selected AI Option" -> AI_OUTPUT_SELECTION
// Each button auto-signs and logs the event
```

---

### 5B. Key Generation Flow
**Goal:** Guide users through keypair generation on first use

**Create:** `client/src/components/KeySetup.tsx`

```tsx
// Step 1: Explain what keys are for
// Step 2: Enter password to encrypt private key
// Step 3: Generate keypair
// Step 4: Store in IndexedDB
// Step 5: Register public key with server
```

---

### 5C. Timeline Visualization
**Goal:** Visual chart showing human/AI/hybrid segments

**Create:** `client/src/components/TimelineChart.tsx`

```tsx
// Use recharts or d3
// Show stacked bar chart:
// - Green bars = human events
// - Purple bars = AI events
// - Yellow bars = hybrid/editing events
// Tooltips show event details
// Overlay shows editing actions on AI segments
```

---

## Priority Order

Based on dependencies, implement in this order:

1. **Phase 1A** - Database schema (foundation for everything)
2. **Phase 1B** - Proof engine (needed for signing/verification)
3. **Phase 1C** - Key management (needed for signing)
4. **Phase 1D** - Human seed validation (core requirement)
5. **Phase 2A** - Enhanced event types (needed for logging)
6. **Phase 2B** - Event signing (implements crypto proof)
7. **Phase 2C** - Hash chain (tamper detection)
8. **Phase 3A** - Legal scorer (needed for certificates)
9. **Phase 3B** - Certificate signing (implements trust)
10. **Phase 3C** - Verification (proves authenticity)
11. **Phase 4A** - Fraud detection (security enhancement)
12. **Phase 4B/C** - AI integrations (Suno/Udio)
13. **Phase 5A/B/C** - Frontend UI/UX (user-facing)

---

## Success Criteria

### Phase 1 Complete:
- [x] Events have cryptographic signatures
- [x] Users can generate and store keypairs
- [x] Sessions require human seeds
- [x] Database supports proof fields

### Phase 2 Complete:
- [x] All events are signed and verified
- [x] Hash chain maintains tamper-evident log
- [x] Enhanced event types capture post-AI editing

### Phase 3 Complete:
- [x] Legal compliance scorer evaluates sessions
- [x] Certificates are cryptographically signed
- [x] Public verification endpoint works

### Phase 4 Complete:
- [x] Fraud detection flags suspicious sessions
- [x] Suno/Udio API auto-logs AI generations

### Phase 5 Complete:
- [x] Users can easily log activities
- [x] Timeline visualizes human/AI contributions
- [x] Key setup flow guides new users

---

## Next Steps

Start with **Phase 1A: Database Schema Updates** to lay the foundation.
