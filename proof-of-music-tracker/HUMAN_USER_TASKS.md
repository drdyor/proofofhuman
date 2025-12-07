# Human User Tasks - ProofOfMusic Compliance Mode

This document lists all manual tasks that **you** (the human user) need to complete for the system to work. These are tasks that cannot be automated and require your direct action.

---

## 🗂️ Task Categories

- [x] = Completed
- [ ] = Not started
- [⏳] = In progress

---

## 📦 1. Environment & Dependencies Setup

### 1.1 Database Setup
- [ ] **Create MySQL Database**
  - Option A: Local MySQL installation
  - Option B: Cloud MySQL (AWS RDS, PlanetScale, etc.)
  - Option C: Supabase Postgres (recommended in blueprint - requires switching from MySQL)

- [ ] **Set DATABASE_URL environment variable**
  ```bash
  # Create .env file in project root:
  DATABASE_URL="mysql://username:password@host:port/database_name"
  # OR for Supabase:
  DATABASE_URL="postgresql://username:password@host:port/database_name"
  ```

- [ ] **Run database migrations**
  ```bash
  cd proof-of-music-tracker
  npm run db:push
  ```

### 1.2 Environment Variables
Create a `.env` file in the project root with the following:

```bash
# Database
DATABASE_URL="mysql://user:password@localhost:3306/proof_of_music"

# Platform Cryptographic Keys (generate in step 2)
PLATFORM_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----
...your key here...
-----END PRIVATE KEY-----"

PLATFORM_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----
...your key here...
-----END PUBLIC KEY-----"

# App Configuration
NODE_ENV="development"
PORT="3000"

# Optional: Suno API (Phase 4B)
SUNO_API_KEY="your-suno-api-key"

# Optional: Udio API (Phase 4C)
UDIO_API_KEY="your-udio-api-key"
```

---

## 🔐 2. Generate Platform Cryptographic Keys

**Purpose:** These keys are used to sign certificates, proving they were issued by ProofOfMusic.

### 2.1 Generate Ed25519 Keypair (Recommended)

Run this command **once** to generate platform keys:

```bash
node -e "
const crypto = require('crypto');
const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
});
console.log('=== PLATFORM PUBLIC KEY ===');
console.log(publicKey);
console.log('=== PLATFORM PRIVATE KEY (KEEP SECRET!) ===');
console.log(privateKey);
"
```

- [ ] **Run the command above**
- [ ] **Copy the PUBLIC KEY** to `.env` as `PLATFORM_PUBLIC_KEY`
- [ ] **Copy the PRIVATE KEY** to `.env` as `PLATFORM_PRIVATE_KEY`
- [ ] **CRITICAL:** Store private key securely (never commit to git!)

**⚠️ SECURITY WARNING:**
- The private key is like your master password - keep it secret!
- Add `.env` to `.gitignore` (already done if using the template)
- Consider using a secret manager (AWS Secrets Manager, etc.) in production

---

## 🧪 3. Testing & Verification Tasks

### 3.1 Manual Testing Checklist

Once implementation is complete, test these flows:

#### Phase 1 - Foundation
- [ ] **Database Connection**
  - Run `npm run db:push` successfully
  - Verify all tables created (users, music_sessions, activity_logs, etc.)

- [ ] **Proof Engine**
  - Run tests: `npm test`
  - All 19+ tests should pass

#### Phase 2 - Event Signing
- [ ] **Key Generation (Client-side)**
  - Open app in browser
  - Complete key generation flow
  - Verify keys stored in IndexedDB (browser DevTools > Application > IndexedDB)

- [ ] **Create Session with Human Seed**
  - Start new session
  - Upload MIDI file or enter lyrics as seed
  - Verify session created with `humanSeedHash`

- [ ] **Log Events**
  - Manually log a "Human Melody Creation" event
  - Verify event appears in database with signature
  - Check `contentHash` and `signature` fields are populated

#### Phase 3 - Certificates
- [ ] **End Session & Generate Certificate**
  - End an active session
  - Verify certificate generated
  - Check `passLegal` status (should be true/false based on events)

- [ ] **Verify Certificate**
  - Navigate to `/verify/{certificateId}`
  - Verify certificate shows as valid
  - Check signature verification passes

---

## 🎨 4. User Interface Tasks

### 4.1 First-Time Setup Flow
Once frontend is built, complete these steps:

- [ ] **Sign Up / Create Account**
  - Register new user account
  - Verify email (if email verification enabled)

- [ ] **Generate Keypair**
  - Complete one-time key generation wizard
  - Set password for encrypting private key
  - Verify public key registered to your account

- [ ] **Create First Session**
  - Click "New Session"
  - Provide human seed (MIDI, lyrics, or audio)
  - Verify session starts

- [ ] **Log Your First Activity**
  - Use the activity logger to record:
    - Human melody creation
    - AI generation (if integrated)
    - Editing an AI output

- [ ] **Generate Your First Certificate**
  - End the session
  - Fill in track title and artist name
  - Generate certificate
  - Download certificate (PDF or JSON)

---

## 🔌 5. Integration Tasks (Optional - Phase 4)

### 5.1 Suno Integration
- [ ] **Get Suno API Key**
  - Sign up at suno.ai
  - Generate API key from dashboard
  - Add to `.env` as `SUNO_API_KEY`

- [ ] **Connect Suno in App**
  - Go to Settings > Integrations
  - Click "Connect Suno"
  - Enter API key
  - Test generation (generate a track)

### 5.2 Udio Integration
- [ ] **Get Udio API Key**
  - Sign up at udio.com
  - Generate API key
  - Add to `.env` as `UDIO_API_KEY`

- [ ] **Connect Udio in App**
  - Go to Settings > Integrations
  - Click "Connect Udio"
  - Test generation

---

## 📝 6. Configuration Tasks

### 6.1 Legal Compliance Thresholds
Review and potentially modify these values in the code if needed:

**File:** `server/_core/scoringService.ts` (Phase 3A)

```typescript
// Default thresholds - you can customize these:
const MINIMUM_EDITS = 3;           // Minimum editing events required
const MINIMUM_SELECTIONS = 1;      // Minimum AI output selections
const MINIMUM_AI_MODIFICATION = 0.3; // 30% of AI content must be modified
```

- [ ] **Review default thresholds**
- [ ] **Adjust if needed** based on legal requirements
- [ ] **Document your compliance criteria** for PRO submissions

### 6.2 Session Expiration (Optional)
Decide how long sessions can remain active:

- [ ] **Set session timeout** (default: no timeout)
- [ ] **Configure auto-close** for inactive sessions

---

## 🚀 7. Deployment Tasks (Production)

### 7.1 Pre-Deployment Checklist
- [ ] **Review .env for production values**
  - Use production database
  - Use secure platform keys
  - Set `NODE_ENV=production`

- [ ] **Set up secret management**
  - Move `PLATFORM_PRIVATE_KEY` to secure vault
  - Use environment variable injection (not .env file)

- [ ] **Configure CORS**
  - Update allowed origins in `server/_core/index.ts`
  - Restrict to your domain only

- [ ] **Enable HTTPS**
  - Obtain SSL certificate
  - Configure reverse proxy (nginx, etc.)

### 7.2 Database Migration (Production)
- [ ] **Backup existing database** (if applicable)
- [ ] **Run migrations** on production DB
- [ ] **Verify data integrity**

### 7.3 Monitoring Setup
- [ ] **Set up error tracking** (Sentry, LogRocket, etc.)
- [ ] **Configure logging** (Winston, Pino, etc.)
- [ ] **Set up uptime monitoring** (UptimeRobot, etc.)

---

## 🧑‍💻 8. Developer Tasks (Ongoing)

### 8.1 Code Review
As each phase is completed, review:

- [ ] **Phase 1A** - Database schema looks correct
- [ ] **Phase 1B** - Proof engine tests pass
- [ ] **Phase 1C** - Key management works in browser
- [ ] **Phase 1D** - Human seed validation enforced
- [ ] **Phase 2A** - All event types supported
- [ ] **Phase 2B** - Event signing works end-to-end
- [ ] **Phase 2C** - Hash chain updates correctly
- [ ] **Phase 3A** - Legal scorer gives expected results
- [ ] **Phase 3B** - Certificates are signed
- [ ] **Phase 3C** - Verification endpoint works

### 8.2 Testing Scenarios
Create test cases for:

- [ ] **Valid session** - Passes all 5 legal checks
- [ ] **Invalid session** - Missing human seed
- [ ] **Tampered session** - Modified event order
- [ ] **Edge cases** - Empty session, single event, etc.

---

## 📋 9. Documentation Tasks

### 9.1 User Documentation
- [ ] **Write user guide** for creating sessions
- [ ] **Document seed requirements** (what qualifies as human seed)
- [ ] **Explain legal compliance** (what makes a certificate valid)
- [ ] **Create FAQ** for common questions

### 9.2 API Documentation
- [ ] **Document API endpoints** (if exposing to plugins)
- [ ] **Create integration guide** for DAW plugins
- [ ] **Write webhook documentation** (Phase 3)

---

## 🎯 10. Acceptance Criteria (How to know it's working)

### Minimum Viable Product (MVP) Complete When:

✅ **User Can:**
1. Create account and generate keypair
2. Start session with mandatory human seed
3. Log human and AI activities (manually or via integration)
4. End session and receive compliance score
5. Generate certificate with cryptographic signature
6. Verify certificate on public page

✅ **System Can:**
1. Cryptographically sign all events
2. Maintain tamper-evident hash chain
3. Compute legal compliance (5 checks)
4. Sign certificates with platform key
5. Verify certificate authenticity

✅ **Security:**
1. Private keys never leave client (stored in IndexedDB)
2. All events signed by user
3. All certificates signed by platform
4. Hash chain detects tampering
5. Platform keys secured in environment

---

## 🆘 Common Issues & Troubleshooting

### Issue: Database connection fails
- **Solution:** Check `DATABASE_URL` in `.env`
- Verify database is running
- Test connection: `mysql -u user -p` or use GUI tool

### Issue: Tests fail
- **Solution:** Run `npm install` to ensure dependencies
- Check Node version (requires Node 18+)
- Clear node_modules and reinstall

### Issue: Keys not working
- **Solution:** Ensure `.env` file is in correct location (project root)
- Verify keys are in PEM format (start with `-----BEGIN`)
- Regenerate keys if corrupted

### Issue: Signature verification fails
- **Solution:** Check session secret matches between client/server
- Verify nonce is unique for each event
- Ensure timestamp format is consistent

---

## 📞 Getting Help

If you encounter issues:

1. **Check IMPLEMENTATION_PLAN.md** for technical details
2. **Review test files** for working examples
3. **Check console logs** for error messages
4. **Ask Claude** with specific error messages

---

## ✅ Quick Start Checklist (Do These First!)

1. [ ] Create `.env` file
2. [ ] Set `DATABASE_URL`
3. [ ] Generate platform keys
4. [ ] Add keys to `.env`
5. [ ] Run `npm install`
6. [ ] Run `npm run db:push`
7. [ ] Run `npm test` (should pass)
8. [ ] Run `npm run dev` (start server)

**Once these are done, you're ready to start using the system!**

---

## 📊 Progress Tracking

Update this section as you complete tasks:

- **Phase 1A:** Database Schema ✅ (Complete)
- **Phase 1B:** Proof Engine ✅ (Complete)
- **Phase 1C:** Key Management ⏳ (Next)
- **Phase 1D:** Human Seed Validation ⏳ (Next)
- **Environment Setup:** [ ] Not started
- **Database Setup:** [ ] Not started
- **Platform Keys:** [ ] Not started
- **First Test Session:** [ ] Not started
- **First Certificate:** [ ] Not started

---

**Last Updated:** 2025-12-04
**Current Phase:** 1B (Proof Engine) - Complete
**Next Manual Task:** Set up `.env` file and generate platform keys
