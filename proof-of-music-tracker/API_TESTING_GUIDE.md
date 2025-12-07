# Proof-of-Music API Testing Guide

## 1. Overview

The **Proof-of-Music (PoM)** API is a cryptographic proof system that tracks human vs AI contributions in music production. It enables musicians to generate legally-compliant certificates for PRO (Performance Rights Organization) submissions and copyright purposes.

### Complete User Journey

```
1. Register Public Key (Ed25519)
   ↓
2. Create Session with Mandatory Human Seed
   ↓
3. Log Activity Events (Signed with Private Key)
   ↓
4. Complete Session (Triggers Compliance Check)
   ↓
5. Generate Certificate (Platform-Signed)
   ↓
6. Verify Certificate (Public Endpoint)
```

---

## 2. Prerequisites & Setup

### Required Software
- **Node.js**: v18+ recommended
- **pnpm**: v10+ (or npm with --legacy-peer-deps flag)
- **MySQL**: 8.0+

### Environment Variables

Create a `.env` file in the project root:

```bash
# Database
DATABASE_URL="mysql://user:password@localhost:3306/proofofmusic"

# OAuth (if using)
GOOGLE_CLIENT_ID="your-client-id"
GOOGLE_CLIENT_SECRET="your-client-secret"

# Platform Keys (for certificate signing)
# Generate with: node -e "const c=require('crypto');const{publicKey,privateKey}=c.generateKeyPairSync('ed25519',{publicKeyEncoding:{type:'spki',format:'pem'},privateKeyEncoding:{type:'pkcs8',format:'pem'}});console.log('Public:\n'+publicKey+'\nPrivate:\n'+privateKey)"
PLATFORM_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----"
PLATFORM_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"

# Server
PORT=3000
NODE_ENV=development
```

### Installation & Setup

```bash
# 1. Install dependencies
pnpm install
# OR with npm
npm install --legacy-peer-deps

# 2. Run database migrations
pnpm db:push
# OR
npm run db:push

# 3. (Optional) Run migration SQL manually if needed
mysql -u user -p proofofmusic < drizzle/0002_add_cryptographic_proof_fields.sql

# 4. Start development server
pnpm dev
# OR
npm run dev
```

The server will start on **http://localhost:3000** (or next available port).

### API Base URL

All tRPC endpoints are available at:
```
http://localhost:3000/api/trpc
```

---

## 3. Key Concepts for Testing

### Human Seed

Every music session **must** start with a **mandatory human seed** to prevent AI-only works from being certified. Valid seed types:

- `melody_midi` - At least 4 bars of human-played MIDI
- `lyrics` - At least 2 lines of original text
- `chord_progression` - At least 2 chords
- `audio_recording` - Human-recorded audio (5+ seconds)
- `hummed_melody` - Hummed/sung melody recording

The seed is hashed (SHA-256) and stored. See `server/_core/seedValidation.ts:19-25` for validation rules.

### Signed Events

Every activity event must be **cryptographically signed** by the user's Ed25519 private key.

**What gets signed:**
```javascript
const eventData = {
  sessionId: 123,
  type: "HUMAN_LYRIC_WRITING",
  source: "HUMAN_INPUT",
  action: "wrote_verse",
  category: "lyrics",
  description: "Wrote verse 1",
  details: { text: "..." },
  platform: "manual",
  duration: 120,
  nonce: "abc123...",
  eventTimestamp: "2025-01-15T10:30:00.000Z"
};

// Canonicalize + hash + sign
const canonical = JSON.stringify(eventData, Object.keys(eventData).sort());
const contentHash = SHA256(canonical + sessionSecret);
const signature = Ed25519.sign(contentHash, privateKey);
```

**Algorithm**: Ed25519 (see `server/_core/proofEngine.ts:24-44` for canonicalization)

### Sessions vs Activities vs Certificates

- **Session**: A single music creation project (one track)
- **Activity**: Individual logged events (lyric edits, AI generations, etc.)
- **Certificate**: Final proof document issued after session completion

---

## 4. Step 1 – Register Public Key (Auth)

### Endpoint

```
POST /api/trpc/auth.registerPublicKey
```

### Purpose

Register the user's Ed25519 public key so the backend can verify signed events.

### Request Body (tRPC format)

```json
{
  "publicKey": "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEA7GqKlPz8aP6kG9QbJ3xH2vN4LmR5K8Wp9Xc1YdE0ZnM=\n-----END PUBLIC KEY-----"
}
```

### cURL Example

```bash
# Assuming you're already authenticated (have session cookie)
curl -X POST http://localhost:3000/api/trpc/auth.registerPublicKey \
  -H "Content-Type: application/json" \
  -d '{
    "publicKey": "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEA7GqKlPz8aP6kG9QbJ3xH2vN4LmR5K8Wp9Xc1YdE0ZnM=\n-----END PUBLIC KEY-----"
  }'
```

### Expected Response

```json
{
  "result": {
    "data": {
      "success": true,
      "message": "Public key registered successfully"
    }
  }
}
```

### Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `UNAUTHORIZED` | No active session | Log in first via OAuth |
| `BAD_REQUEST` | Invalid PEM format | Use proper Ed25519 public key in PEM format |

### Checking if Key Exists

```bash
curl -X GET http://localhost:3000/api/trpc/auth.hasPublicKey
```

Response:
```json
{
  "result": {
    "data": {
      "hasPublicKey": true
    }
  }
}
```

---

## 5. Step 2 – Create Session with Human Seed

### Endpoint

```
POST /api/trpc/sessions.create
```

### Purpose

Start a new music session with a **mandatory human seed**. The backend validates the seed and auto-logs a `SEED_EVENT`.

### Request Body

```json
{
  "title": "My First Track",
  "description": "Test track for Proof-of-Music",
  "genre": "Electronic",
  "mandatoryHumanSeed": {
    "type": "lyrics",
    "data": "VGhpcyBpcyBteSBvcmlnaW5hbCBseXJpYwpXcml0dGVuIGJ5IGh1bWFuIGhhbmRz",
    "hash": "a3c5e8f1b2d4c6a7e9f0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2",
    "metadata": {
      "title": "Original Lyrics",
      "topic": "Life reflections"
    }
  }
}
```

**Field Explanations:**
- `mandatoryHumanSeed.type`: One of: `melody_midi`, `lyrics`, `chord_progression`, `audio_recording`, `hummed_melody`
- `mandatoryHumanSeed.data`: Base64-encoded seed data
- `mandatoryHumanSeed.hash`: SHA-256 hash of the decoded `data` (hex format)

### cURL Example

```bash
curl -X POST http://localhost:3000/api/trpc/sessions.create \
  -H "Content-Type: application/json" \
  -H "Cookie: your-session-cookie" \
  -d '{
    "title": "My First Track",
    "description": "Test track for Proof-of-Music",
    "genre": "Electronic",
    "mandatoryHumanSeed": {
      "type": "lyrics",
      "data": "VGhpcyBpcyBteSBvcmlnaW5hbCBseXJpYwpXcml0dGVuIGJ5IGh1bWFuIGhhbmRz",
      "hash": "a3c5e8f1b2d4c6a7e9f0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2",
      "metadata": {
        "title": "Original Lyrics"
      }
    }
  }'
```

### Expected Response

```json
{
  "result": {
    "data": {
      "sessionId": 42,
      "sessionSecret": "7f3b9e2c8a1d5f4e6b8c9a2d3e5f7b1c8e9d2a4f6c8e1b3d5a7f9c2e4b6d8a1",
      "message": "Session created with valid human seed"
    }
  }
}
```

**IMPORTANT**: Save the `sessionSecret` – you'll need it to sign activity events!

### Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `BAD_REQUEST: Seed validation failed` | Invalid seed hash or data too short | Ensure hash matches SHA-256 of data, meet minimum requirements |
| `BAD_REQUEST: Invalid seed type` | Typo in `type` field | Use exact enum values: `lyrics`, `melody_midi`, etc. |
| `UNAUTHORIZED` | Not logged in | Authenticate first |

### Reference

- Seed validation: `server/_core/seedValidation.ts:164-217`
- Session creation: `server/routers.ts` (sessions router)

---

## 6. Step 3 – Log Activity Events (Signed)

### Endpoint

```
POST /api/trpc/activities.log
```

### Purpose

Log a signed activity event (human action or AI generation) to the session.

### What to Sign

See `server/_core/proofEngine.ts:24-44` for canonicalization logic.

**Simplified signature process:**
```javascript
// 1. Canonicalize event data (sorted JSON)
const eventData = {
  sessionId, type, source, action, category,
  description, details, platform, duration,
  nonce, eventTimestamp
};
const canonical = JSON.stringify(eventData, Object.keys(eventData).sort());

// 2. Compute content hash
const contentHash = SHA256(canonical + sessionSecret);

// 3. Sign with Ed25519 private key
const signature = Ed25519Sign(contentHash, privateKey);
```

### Request Body

```json
{
  "sessionId": 42,
  "type": "HUMAN_LYRIC_WRITING",
  "source": "HUMAN_INPUT",
  "action": "wrote_verse",
  "category": "lyrics",
  "description": "Wrote verse 1 about childhood memories",
  "details": {
    "text": "Walking down the street where I grew up...",
    "lineCount": 4,
    "wordCount": 32
  },
  "platform": "manual",
  "duration": 180,
  "eventTimestamp": "2025-01-15T10:30:00.000Z",
  "contentHash": "b4d8f9e3c2a1e5d7f8b6c9e2a4d1f3e5b7c8d9a2e4f1c3b5d7a9e8c2f4b6d8a1",
  "signature": "MEUCIQDx3kF9...(base64-encoded Ed25519 signature)",
  "nonce": "7a3e9f2b5d8c1e4f6a9c2b5e8d1f4a7c9e2b5d8a1f4c7e9b2d5a8c1e4f7b9d2",
  "algorithm": "ED25519"
}
```

**Field Types (see `shared/pohTypes.ts`):**
- `type`: Event type string (e.g., `HUMAN_LYRIC_WRITING`, `AI_GENERATION_MODIFIED`, `AI_OUTPUT_SELECTION`)
- `source`: `HUMAN_INPUT` | `AI_GENERATION` | `HYBRID_COLLABORATION` | `SYSTEM_AUTOMATION`
- `category`: `melody` | `harmony` | `lyrics` | `tempo` | `recording` | `editing` | `arrangement` | `mixing` | `mastering` | `other`
- `platform`: `suno` | `udio` | `ableton` | `logic_pro` | `manual` | etc.

### cURL Example

```bash
# NOTE: Replace CONTENT_HASH and SIGNATURE with real values computed client-side
curl -X POST http://localhost:3000/api/trpc/activities.log \
  -H "Content-Type: application/json" \
  -H "Cookie: your-session-cookie" \
  -d '{
    "sessionId": 42,
    "type": "HUMAN_LYRIC_WRITING",
    "source": "HUMAN_INPUT",
    "action": "wrote_verse",
    "category": "lyrics",
    "description": "Wrote verse 1",
    "details": { "text": "..." },
    "platform": "manual",
    "duration": 180,
    "eventTimestamp": "2025-01-15T10:30:00.000Z",
    "contentHash": "REPLACE_WITH_REAL_HASH",
    "signature": "REPLACE_WITH_REAL_SIGNATURE",
    "nonce": "7a3e9f2b5d8c1e4f6a9c2b5e8d1f4a7c",
    "algorithm": "ED25519"
  }'
```

### Expected Response

```json
{
  "result": {
    "data": {
      "success": true,
      "chainHash": "f3e8d2c1a5b7e9f4c2d8a1e6b3f5c7e9d2a4b6f8c1e3d5a7f9b2e4c6d8a1e3",
      "message": "Activity logged successfully"
    }
  }
}
```

### Example Event Types

**Human Events:**
- `SEED_EVENT` (auto-logged on session creation)
- `HUMAN_MELODY_CREATION`
- `HUMAN_LYRIC_WRITING`
- `HUMAN_ARRANGEMENT`
- `HUMAN_MIXING`
- `HUMAN_RECORDING`

**AI Events:**
- `AI_GENERATION_UNMODIFIED`
- `AI_GENERATION_MODIFIED`
- `AI_MELODY`
- `AI_LYRICS`

**Post-AI Editing (critical for legal compliance):**
- `AI_OUTPUT_SELECTION` – User selects from multiple AI options
- `AI_CONTENT_TRIM` – Cutting/trimming AI content
- `AI_CONTENT_REARRANGE` – Rearranging AI sections
- `AI_LYRICS_REWRITE` – Editing AI-generated lyrics
- `AI_PARAMETER_OVERRIDE` – Manual EQ/effects tweaks

**Special Events:**
- `FINAL_APPROVAL` – Must be logged before completing session

### Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `FORBIDDEN: Invalid signature` | Signature verification failed | Ensure correct canonicalization, hash, and signing with user's private key |
| `BAD_REQUEST: Session not active` | Session already completed | Create a new session |
| `BAD_REQUEST: Missing nonce` | Nonce field empty | Generate random 32-character hex nonce |

### Reference

- Event signing: `server/_core/proofEngine.ts:46-78`
- Signature verification: `server/routers.ts` (activities router)

---

## 7. Step 4 – Complete Session

### Endpoint

```
POST /api/trpc/sessions.update
```

### Purpose

Mark the session as complete. This triggers:
1. **Final hash chain computation** (proves event integrity)
2. **Legal compliance check** (5 mandatory checks)
3. **Session finalization** (no more events can be added)

### Request Body

```json
{
  "sessionId": 42,
  "status": "completed"
}
```

### cURL Example

```bash
curl -X POST http://localhost:3000/api/trpc/sessions.update \
  -H "Content-Type: application/json" \
  -H "Cookie: your-session-cookie" \
  -d '{
    "sessionId": 42,
    "status": "completed"
  }'
```

### Expected Response (if all compliance checks pass)

```json
{
  "result": {
    "data": {
      "success": true,
      "sessionId": 42,
      "finalHash": "9e7f3c2a1d5e8b4f6c9a2e5d8b1f4c7a9e2d5f8b1c4e7a9d2f5c8e1b4d7a9c2",
      "passLegal": true,
      "humanPercentage": 65.5,
      "aiPercentage": 34.5,
      "checks": {
        "hasSeed": true,
        "hasSubstantialEdits": true,
        "hasSelection": true,
        "aiContentModified": true,
        "hasFinalApproval": true
      }
    }
  }
}
```

### Legal Compliance Checks (All 5 Must Pass)

| Check | Requirement | Reference |
|-------|-------------|-----------|
| **hasSeed** | Session has `SEED_EVENT` (auto-logged on creation) | `server/_core/scoringService.ts:134-136` |
| **hasSubstantialEdits** | >= 3 editing events (e.g., `AI_CONTENT_TRIM`, `AI_LYRICS_REWRITE`) | `server/_core/scoringService.ts:162` |
| **hasSelection** | >= 1 `AI_OUTPUT_SELECTION` event | `server/_core/scoringService.ts:165` |
| **aiContentModified** | > 30% of AI content was edited | `server/_core/scoringService.ts:168` |
| **hasFinalApproval** | `FINAL_APPROVAL` event present | `server/_core/scoringService.ts:171` |

### Example Response (if compliance fails)

```json
{
  "result": {
    "data": {
      "success": true,
      "sessionId": 42,
      "finalHash": "...",
      "passLegal": false,
      "humanPercentage": 20.0,
      "aiPercentage": 80.0,
      "checks": {
        "hasSeed": true,
        "hasSubstantialEdits": false,  // ❌ Only 1 edit logged
        "hasSelection": true,
        "aiContentModified": false,     // ❌ Only 10% modified
        "hasFinalApproval": false       // ❌ Missing FINAL_APPROVAL event
      }
    }
  }
}
```

**Note**: Even if `passLegal: false`, the session is finalized. You can still generate a certificate, but it will show non-compliant status.

### Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `NOT_FOUND: Session not found` | Invalid sessionId | Check sessionId from Step 2 response |
| `BAD_REQUEST: Session already completed` | Status already set to completed | Cannot modify completed sessions |

---

## 8. Step 5 – Generate Certificate

### Endpoint

```
POST /api/trpc/certificates.generate
```

### Purpose

Generate a platform-signed certificate proving the session's human/AI contribution split.

### Prerequisites

- Session must be `completed` (see Step 4)
- Session must have `finalHash` computed

### Request Body

```json
{
  "sessionId": 42,
  "trackTitle": "Midnight Reflections",
  "artistName": "Jane Doe",
  "genre": "Electronic"
}
```

### cURL Example

```bash
curl -X POST http://localhost:3000/api/trpc/certificates.generate \
  -H "Content-Type: application/json" \
  -H "Cookie: your-session-cookie" \
  -d '{
    "sessionId": 42,
    "trackTitle": "Midnight Reflections",
    "artistName": "Jane Doe",
    "genre": "Electronic"
  }'
```

### Expected Response

```json
{
  "result": {
    "data": {
      "success": true,
      "certificateId": 17,
      "certificateNumber": "POMT-1736931200000-A7bX9k2L",
      "humanPercentage": 65.5,
      "aiPercentage": 34.5,
      "passLegal": true,
      "contributionBreakdown": {
        "human": { "count": 12, "percentage": 65.5 },
        "ai": { "count": 7, "percentage": 34.5 },
        "byCategory": {
          "lyrics": { "human": 5, "ai": 1 },
          "melody": { "human": 3, "ai": 4 },
          "arrangement": { "human": 2, "ai": 1 },
          "mixing": { "human": 2, "ai": 1 }
        }
      }
    }
  }
}
```

**Field Explanations:**
- `certificateNumber`: Unique ID (format: `POMT-{timestamp}-{nanoid}`)
- `passLegal`: Whether session meets all 5 legal compliance checks
- `contributionBreakdown`: Detailed breakdown by category

### Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `BAD_REQUEST: Session not completed` | Session status != "completed" | Complete session first (Step 4) |
| `BAD_REQUEST: Session missing finalHash` | Session finalization failed | Check session completion logs |
| `INTERNAL_SERVER_ERROR: Failed to sign certificate` | Platform private key missing/invalid | Check `PLATFORM_PRIVATE_KEY` in .env |

### Reference

- Certificate generation: `server/routers.ts` (certificates.generate)
- Platform signing: `server/_core/proofEngine.ts:128-164`

---

## 9. Step 6 – Verify Certificate (Public Endpoint)

### Endpoint

```
GET /api/trpc/certificates.verify?certificateId={id}
```

**Note:** This is a **public endpoint** (no authentication required).

### Purpose

Verify the authenticity of a certificate by:
1. Recomputing the session hash from all events
2. Verifying the platform's cryptographic signature
3. Recalculating legal compliance

Anyone can verify any certificate using just the certificateId.

### Query Parameters

- `certificateId` (number): The certificate ID to verify

### cURL Example

```bash
curl -X GET "http://localhost:3000/api/trpc/certificates.verify?input=%7B%22certificateId%22%3A17%7D"
```

**Simplified (use browser or Postman):**
```
GET http://localhost:3000/api/trpc/certificates.verify?certificateId=17
```

### Expected Response (Valid Certificate)

```json
{
  "result": {
    "data": {
      "isValid": true,
      "issues": [],
      "sessionHashMatches": true,
      "signatureValid": true,
      "complianceMatches": true,
      "certificate": {
        "id": 17,
        "certificateNumber": "POMT-1736931200000-A7bX9k2L",
        "trackTitle": "Midnight Reflections",
        "artistName": "Jane Doe",
        "genre": "Electronic",
        "humanPercentage": 65.5,
        "aiPercentage": 34.5,
        "passLegal": true,
        "sessionHash": "9e7f3c2a1d5e8b4f6c9a2e5d8b1f4c7a9e2d5f8b1c4e7a9d2f5c8e1b4d7a9c2",
        "issuedAt": "2025-01-15T12:00:00.000Z",
        "status": "active"
      },
      "recomputedCompliance": {
        "passesLegal": true,
        "humanPercentage": 65.5,
        "aiPercentage": 34.5,
        "checks": {
          "hasSeed": true,
          "hasSubstantialEdits": true,
          "hasSelection": true,
          "aiContentModified": true,
          "hasFinalApproval": true
        }
      }
    }
  }
}
```

### Expected Response (Tampered Certificate)

```json
{
  "result": {
    "data": {
      "isValid": false,
      "issues": [
        "Session hash mismatch - events may have been tampered with",
        "Platform signature verification failed"
      ],
      "sessionHashMatches": false,
      "signatureValid": false,
      "complianceMatches": true
    }
  }
}
```

### Verification Checks

| Check | What It Verifies | Reference |
|-------|------------------|-----------|
| **sessionHashMatches** | Hash chain recomputes correctly from events | `server/_core/proofEngine.ts:106-118` |
| **signatureValid** | Platform's Ed25519 signature is authentic | `server/_core/proofEngine.ts:166-186` |
| **complianceMatches** | Recalculated compliance matches certificate | `server/_core/scoringService.ts:99-187` |

### Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `NOT_FOUND: Certificate not found` | Invalid certificateId | Check certificate ID from Step 5 |

---

## 10. Running the Full Flow with curl (Copy-Paste Section)

### Prerequisites
- Server running on http://localhost:3000
- You have a valid session cookie (from OAuth login)
- You have an Ed25519 keypair (public/private keys)

### Complete Test Script

```bash
#!/bin/bash

# Configuration
BASE_URL="http://localhost:3000/api/trpc"
COOKIE="your-session-cookie-here"

# Your Ed25519 keys (generate these first)
PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEA7GqKlPz8aP6kG9QbJ3xH2vN4LmR5K8Wp9Xc1YdE0ZnM=\n-----END PUBLIC KEY-----"

# Step 1: Register Public Key
echo "==== Step 1: Register Public Key ===="
curl -X POST "$BASE_URL/auth.registerPublicKey" \
  -H "Content-Type: application/json" \
  -H "Cookie: $COOKIE" \
  -d "{\"publicKey\":\"$PUBLIC_KEY\"}"
echo -e "\n"

# Step 2: Create Session with Human Seed
echo "==== Step 2: Create Session ===="
SEED_DATA=$(echo -n "These are my original lyrics\nWritten by human hands" | base64)
SEED_HASH=$(echo -n "$SEED_DATA" | sha256sum | awk '{print $1}')

SESSION_RESPONSE=$(curl -s -X POST "$BASE_URL/sessions.create" \
  -H "Content-Type: application/json" \
  -H "Cookie: $COOKIE" \
  -d "{
    \"title\":\"Test Track\",
    \"description\":\"Full flow test\",
    \"genre\":\"Electronic\",
    \"mandatoryHumanSeed\":{
      \"type\":\"lyrics\",
      \"data\":\"$SEED_DATA\",
      \"hash\":\"$SEED_HASH\",
      \"metadata\":{\"title\":\"Original Lyrics\"}
    }
  }")

echo "$SESSION_RESPONSE"
SESSION_ID=$(echo "$SESSION_RESPONSE" | jq -r '.result.data.sessionId')
SESSION_SECRET=$(echo "$SESSION_RESPONSE" | jq -r '.result.data.sessionSecret')
echo "Session ID: $SESSION_ID"
echo "Session Secret: $SESSION_SECRET"
echo -e "\n"

# Step 3: Log Activity Events
echo "==== Step 3: Log Activity Events ===="

# Event 1: Human lyric writing
# NOTE: In production, you'd compute contentHash and signature client-side
# For demo purposes, using placeholder values
curl -X POST "$BASE_URL/activities.log" \
  -H "Content-Type: application/json" \
  -H "Cookie: $COOKIE" \
  -d "{
    \"sessionId\":$SESSION_ID,
    \"type\":\"HUMAN_LYRIC_WRITING\",
    \"source\":\"HUMAN_INPUT\",
    \"action\":\"wrote_verse\",
    \"category\":\"lyrics\",
    \"description\":\"Wrote verse 1\",
    \"details\":{\"text\":\"Verse 1 content\"},
    \"platform\":\"manual\",
    \"duration\":120,
    \"eventTimestamp\":\"$(date -u +%Y-%m-%dT%H:%M:%S.000Z)\",
    \"contentHash\":\"PLACEHOLDER_HASH_1\",
    \"signature\":\"PLACEHOLDER_SIGNATURE_1\",
    \"nonce\":\"$(openssl rand -hex 16)\",
    \"algorithm\":\"ED25519\"
  }"
echo -e "\n"

# Event 2: AI generation
curl -X POST "$BASE_URL/activities.log" \
  -H "Content-Type: application/json" \
  -H "Cookie: $COOKIE" \
  -d "{
    \"sessionId\":$SESSION_ID,
    \"type\":\"AI_MELODY\",
    \"source\":\"AI_GENERATION\",
    \"action\":\"generated_melody\",
    \"category\":\"melody\",
    \"description\":\"AI generated melody\",
    \"details\":{\"platform\":\"suno\"},
    \"platform\":\"suno\",
    \"duration\":30,
    \"eventTimestamp\":\"$(date -u +%Y-%m-%dT%H:%M:%S.000Z)\",
    \"contentHash\":\"PLACEHOLDER_HASH_2\",
    \"signature\":\"PLACEHOLDER_SIGNATURE_2\",
    \"nonce\":\"$(openssl rand -hex 16)\",
    \"algorithm\":\"ED25519\"
  }"
echo -e "\n"

# Event 3: AI output selection (required for compliance)
curl -X POST "$BASE_URL/activities.log" \
  -H "Content-Type: application/json" \
  -H "Cookie: $COOKIE" \
  -d "{
    \"sessionId\":$SESSION_ID,
    \"type\":\"AI_OUTPUT_SELECTION\",
    \"source\":\"HUMAN_INPUT\",
    \"action\":\"selected_option\",
    \"category\":\"melody\",
    \"description\":\"Selected best melody from 3 options\",
    \"details\":{\"selectedIndex\":2},
    \"platform\":\"suno\",
    \"duration\":10,
    \"eventTimestamp\":\"$(date -u +%Y-%m-%dT%H:%M:%S.000Z)\",
    \"contentHash\":\"PLACEHOLDER_HASH_3\",
    \"signature\":\"PLACEHOLDER_SIGNATURE_3\",
    \"nonce\":\"$(openssl rand -hex 16)\",
    \"algorithm\":\"ED25519\"
  }"
echo -e "\n"

# Event 4: AI content editing (required for compliance)
for i in {1..3}; do
  curl -X POST "$BASE_URL/activities.log" \
    -H "Content-Type: application/json" \
    -H "Cookie: $COOKIE" \
    -d "{
      \"sessionId\":$SESSION_ID,
      \"type\":\"AI_CONTENT_TRIM\",
      \"source\":\"HUMAN_INPUT\",
      \"action\":\"trimmed_section\",
      \"category\":\"editing\",
      \"description\":\"Trimmed AI melody section $i\",
      \"details\":{\"trimmedBars\":2},
      \"platform\":\"manual\",
      \"duration\":20,
      \"eventTimestamp\":\"$(date -u +%Y-%m-%dT%H:%M:%S.000Z)\",
      \"contentHash\":\"PLACEHOLDER_HASH_EDIT_$i\",
      \"signature\":\"PLACEHOLDER_SIGNATURE_EDIT_$i\",
      \"nonce\":\"$(openssl rand -hex 16)\",
      \"algorithm\":\"ED25519\"
    }"
  echo -e "\n"
  sleep 1
done

# Event 5: Final approval (required for compliance)
curl -X POST "$BASE_URL/activities.log" \
  -H "Content-Type: application/json" \
  -H "Cookie: $COOKIE" \
  -d "{
    \"sessionId\":$SESSION_ID,
    \"type\":\"FINAL_APPROVAL\",
    \"source\":\"HUMAN_INPUT\",
    \"action\":\"approved_final\",
    \"category\":\"other\",
    \"description\":\"Final approval of track\",
    \"details\":{\"approved\":true},
    \"platform\":\"manual\",
    \"duration\":5,
    \"eventTimestamp\":\"$(date -u +%Y-%m-%dT%H:%M:%S.000Z)\",
    \"contentHash\":\"PLACEHOLDER_HASH_APPROVAL\",
    \"signature\":\"PLACEHOLDER_SIGNATURE_APPROVAL\",
    \"nonce\":\"$(openssl rand -hex 16)\",
    \"algorithm\":\"ED25519\"
  }"
echo -e "\n"

# Step 4: Complete Session
echo "==== Step 4: Complete Session ===="
COMPLETE_RESPONSE=$(curl -s -X POST "$BASE_URL/sessions.update" \
  -H "Content-Type: application/json" \
  -H "Cookie: $COOKIE" \
  -d "{
    \"sessionId\":$SESSION_ID,
    \"status\":\"completed\"
  }")
echo "$COMPLETE_RESPONSE"
PASS_LEGAL=$(echo "$COMPLETE_RESPONSE" | jq -r '.result.data.passLegal')
echo "Pass Legal: $PASS_LEGAL"
echo -e "\n"

# Step 5: Generate Certificate
echo "==== Step 5: Generate Certificate ===="
CERT_RESPONSE=$(curl -s -X POST "$BASE_URL/certificates.generate" \
  -H "Content-Type: application/json" \
  -H "Cookie: $COOKIE" \
  -d "{
    \"sessionId\":$SESSION_ID,
    \"trackTitle\":\"Test Track\",
    \"artistName\":\"Jane Doe\",
    \"genre\":\"Electronic\"
  }")
echo "$CERT_RESPONSE"
CERT_ID=$(echo "$CERT_RESPONSE" | jq -r '.result.data.certificateId')
CERT_NUMBER=$(echo "$CERT_RESPONSE" | jq -r '.result.data.certificateNumber')
echo "Certificate ID: $CERT_ID"
echo "Certificate Number: $CERT_NUMBER"
echo -e "\n"

# Step 6: Verify Certificate (Public Endpoint - No Auth)
echo "==== Step 6: Verify Certificate ===="
curl -s -X GET "$BASE_URL/certificates.verify?input=%7B%22certificateId%22%3A$CERT_ID%7D" | jq '.'
echo -e "\n"

echo "==== Full Flow Complete ===="
```

**Note:** This script uses placeholder hashes and signatures. In production, you must:
1. Canonicalize each event (sorted JSON)
2. Compute SHA-256(canonical + sessionSecret)
3. Sign with Ed25519 private key

See `client/src/lib/crypto.ts` for production implementation.

---

## 11. Postman Collection (Optional)

### Importing into Postman

1. Copy the JSON below to a file: `ProofOfMusic.postman_collection.json`
2. Open Postman → Import → Upload file
3. Set environment variable `BASE_URL` = `http://localhost:3000/api/trpc`
4. Set environment variable `COOKIE` = your session cookie

### Collection JSON

```json
{
  "info": {
    "name": "Proof-of-Music API",
    "description": "Complete API test collection for Proof-of-Music",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "variable": [
    {
      "key": "BASE_URL",
      "value": "http://localhost:3000/api/trpc"
    },
    {
      "key": "SESSION_ID",
      "value": ""
    },
    {
      "key": "SESSION_SECRET",
      "value": ""
    },
    {
      "key": "CERT_ID",
      "value": ""
    }
  ],
  "item": [
    {
      "name": "1. Register Public Key",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "url": "{{BASE_URL}}/auth.registerPublicKey",
        "body": {
          "mode": "raw",
          "raw": "{\n  \"publicKey\": \"-----BEGIN PUBLIC KEY-----\\nMCowBQYDK2VwAyEA...\\n-----END PUBLIC KEY-----\"\n}"
        }
      }
    },
    {
      "name": "2. Create Session",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "url": "{{BASE_URL}}/sessions.create",
        "body": {
          "mode": "raw",
          "raw": "{\n  \"title\": \"My Track\",\n  \"description\": \"Test\",\n  \"genre\": \"Electronic\",\n  \"mandatoryHumanSeed\": {\n    \"type\": \"lyrics\",\n    \"data\": \"VGVzdCBseXJpY3M=\",\n    \"hash\": \"a3c5e8f1b2d4c6a7e9f0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2\"\n  }\n}"
        }
      },
      "event": [
        {
          "listen": "test",
          "script": {
            "exec": [
              "const response = pm.response.json();",
              "pm.environment.set('SESSION_ID', response.result.data.sessionId);",
              "pm.environment.set('SESSION_SECRET', response.result.data.sessionSecret);"
            ]
          }
        }
      ]
    },
    {
      "name": "3. Log Activity",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "url": "{{BASE_URL}}/activities.log",
        "body": {
          "mode": "raw",
          "raw": "{\n  \"sessionId\": {{SESSION_ID}},\n  \"type\": \"HUMAN_LYRIC_WRITING\",\n  \"source\": \"HUMAN_INPUT\",\n  \"action\": \"wrote_verse\",\n  \"category\": \"lyrics\",\n  \"description\": \"Wrote verse 1\",\n  \"details\": {\"text\": \"test\"},\n  \"platform\": \"manual\",\n  \"duration\": 120,\n  \"eventTimestamp\": \"2025-01-15T10:00:00.000Z\",\n  \"contentHash\": \"REPLACE\",\n  \"signature\": \"REPLACE\",\n  \"nonce\": \"abc123\",\n  \"algorithm\": \"ED25519\"\n}"
        }
      }
    },
    {
      "name": "4. Complete Session",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "url": "{{BASE_URL}}/sessions.update",
        "body": {
          "mode": "raw",
          "raw": "{\n  \"sessionId\": {{SESSION_ID}},\n  \"status\": \"completed\"\n}"
        }
      }
    },
    {
      "name": "5. Generate Certificate",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "url": "{{BASE_URL}}/certificates.generate",
        "body": {
          "mode": "raw",
          "raw": "{\n  \"sessionId\": {{SESSION_ID}},\n  \"trackTitle\": \"Test Track\",\n  \"artistName\": \"Jane Doe\",\n  \"genre\": \"Electronic\"\n}"
        }
      },
      "event": [
        {
          "listen": "test",
          "script": {
            "exec": [
              "const response = pm.response.json();",
              "pm.environment.set('CERT_ID', response.result.data.certificateId);"
            ]
          }
        }
      ]
    },
    {
      "name": "6. Verify Certificate",
      "request": {
        "method": "GET",
        "header": [],
        "url": {
          "raw": "{{BASE_URL}}/certificates.verify?input={\"certificateId\":{{CERT_ID}}}",
          "host": ["{{BASE_URL}}"],
          "path": ["certificates.verify"],
          "query": [
            {
              "key": "input",
              "value": "{\"certificateId\":{{CERT_ID}}}"
            }
          ]
        }
      }
    }
  ]
}
```

---

## 12. Troubleshooting

### Database Issues

| Error | Cause | Fix |
|-------|-------|-----|
| `Database not available` | DATABASE_URL not set or incorrect | Check .env file, verify MySQL is running |
| `Table doesn't exist` | Migrations not run | Run `pnpm db:push` or execute SQL manually |
| `Connection refused` | MySQL not running | Start MySQL: `brew services start mysql` (macOS) |

### Authentication Issues

| Error | Cause | Fix |
|-------|-------|-----|
| `UNAUTHORIZED` | No session cookie | Log in via OAuth first: `GET /api/oauth/login/google` |
| `FORBIDDEN: Invalid signature` | Wrong private key or canonicalization error | Verify event canonicalization matches `server/_core/proofEngine.ts:24-44` |
| `FORBIDDEN: Public key not found` | User hasn't registered key yet | Call `auth.registerPublicKey` first |

### Seed Validation Issues

| Error | Cause | Fix |
|-------|-------|-----|
| `Seed validation failed: Hash mismatch` | Incorrect SHA-256 hash | Recompute: `SHA256(base64Decode(data))` |
| `Seed data too short` | Doesn't meet minimum requirements | See `server/_core/seedValidation.ts:58-147` for minimums |
| `Invalid seed type` | Typo or unsupported type | Use: `lyrics`, `melody_midi`, `chord_progression`, `audio_recording`, `hummed_melody` |

### Legal Compliance Issues

| Error | Cause | Fix |
|-------|-------|-----|
| `passLegal: false` (insufficient edits) | Less than 3 editing events | Log at least 3 of: `AI_CONTENT_TRIM`, `AI_LYRICS_REWRITE`, `AI_CONTENT_REARRANGE`, etc. |
| `passLegal: false` (no selection) | No `AI_OUTPUT_SELECTION` event | Log at least 1 `AI_OUTPUT_SELECTION` event |
| `passLegal: false` (no approval) | Missing `FINAL_APPROVAL` | Log `FINAL_APPROVAL` before completing session |
| `passLegal: false` (AI not modified) | Edit ratio < 30% | Log more editing events relative to AI events |

### Certificate Generation Issues

| Error | Cause | Fix |
|-------|-------|-----|
| `Session not completed` | Status != "completed" | Call `sessions.update` with `status: "completed"` first |
| `Failed to sign certificate` | Platform private key missing | Set `PLATFORM_PRIVATE_KEY` in .env |
| `Missing finalHash` | Session completion failed | Check server logs for hash chain errors |

### Code Reference for Debugging

| Component | File Path | Line Range |
|-----------|-----------|------------|
| Router definitions | `server/routers.ts` | All endpoints |
| Seed validation | `server/_core/seedValidation.ts` | 164-217 |
| Legal compliance scoring | `server/_core/scoringService.ts` | 99-187 |
| Event canonicalization | `server/_core/proofEngine.ts` | 24-44 |
| Signature verification | `server/_core/proofEngine.ts` | 46-78 |
| Hash chain computation | `server/_core/proofEngine.ts` | 106-118 |
| Certificate signing | `server/_core/proofEngine.ts` | 128-164 |
| Database queries | `server/db.ts` | All functions |

### Getting More Help

1. **Check server logs**: `pnpm dev` shows detailed error messages
2. **Enable verbose logging**: Set `LOG_LEVEL=debug` in .env
3. **Inspect database**: Use MySQL client to check table contents
4. **Verify env vars**: Run `node -e "require('dotenv').config(); console.log(process.env)"`
5. **Test crypto**: Run unit tests: `pnpm test` (see `server/_core/proofEngine.test.ts`)

### Common Development Workflow Issues

| Issue | Cause | Fix |
|-------|-------|-----|
| Port already in use | Previous server still running | Kill process: `lsof -ti:3000 \| xargs kill -9` |
| npm install fails | Peer dependency conflicts | Use `npm install --legacy-peer-deps` or `pnpm install` |
| TypeScript errors | Missing types or version mismatch | Run `pnpm check` to see all type errors |
| Vite build fails | Client-side import errors | Check browser console for import errors |

---

## Quick Reference Card

```
┌─────────────────────────────────────────────────────────────┐
│ Proof-of-Music API Quick Reference                         │
├─────────────────────────────────────────────────────────────┤
│ Base URL:  http://localhost:3000/api/trpc                  │
│                                                             │
│ Workflow:                                                   │
│   1. POST auth.registerPublicKey                           │
│   2. POST sessions.create (with human seed)                │
│   3. POST activities.log (signed events)                   │
│   4. POST sessions.update (status: "completed")            │
│   5. POST certificates.generate                            │
│   6. GET  certificates.verify (public)                     │
│                                                             │
│ Legal Compliance (5 checks):                               │
│   ✓ Has seed (auto)                                        │
│   ✓ >= 3 editing events                                    │
│   ✓ >= 1 AI_OUTPUT_SELECTION                               │
│   ✓ > 30% AI content modified                              │
│   ✓ FINAL_APPROVAL event                                   │
│                                                             │
│ Event Signing:                                             │
│   1. Canonicalize (sorted JSON)                            │
│   2. contentHash = SHA256(canonical + sessionSecret)       │
│   3. signature = Ed25519Sign(contentHash, privateKey)      │
└─────────────────────────────────────────────────────────────┘
```

---

**Document Version**: 1.0
**Last Updated**: 2025-01-15
**Maintained by**: ProofOfMusic Team
