# CaptchaHarvester + Suno API Integration Guide

## Overview

This setup uses **CaptchaHarvester** (free, manual solving) instead of 2Captcha ($3/1000 solves) to enable Suno API access at zero cost.

## How It Works

1. **CaptchaHarvester** runs a local server where you manually solve hCaptchas in your browser
2. It provides tokens that **suno-api** uses for authentication
3. You solve CAPTCHAs on-demand when Suno requires them (~5-10 per day typically)

## Setup Steps

### 1. Get Your Suno Cookie

Already extracted from your HAR file:
```bash
# Cookie saved to:
/tmp/suno_full_cookie.txt
```

### 2. Start CaptchaHarvester

```bash
cd /home/ubuntu/ai-music-studio/services/CaptchaHarvester

# Get Suno's hCaptcha site key (usually: a6a1d5ce-612d-472d-8e37-7601408ffa41)
# Start harvester
python3 -m harvester \
  -k a6a1d5ce-612d-472d-8e37-7601408ffa41 \
  -d suno.com \
  -p 5000 \
  -b chrome
```

This will:
- Start server at `http://127.0.0.1:5000`
- Open Chrome browser automatically
- Show you hCaptcha challenges to solve

### 3. Configure Suno API

Create `.env` file in `services/suno-api/`:

```bash
# Suno cookie (from HAR file)
SUNO_COOKIE=<paste_from_/tmp/suno_full_cookie.txt>

# Leave 2Captcha empty (using CaptchaHarvester instead)
TWOCAPTCHA_KEY=

# CaptchaHarvester endpoint
CAPTCHA_HARVESTER_URL=http://127.0.0.1:5000/token

# Browser settings
BROWSER=chromium
BROWSER_HEADLESS=true
PORT=3001
```

### 4. Modify Suno API to Use Harvester

The suno-api needs to be configured to fetch tokens from CaptchaHarvester instead of 2Captcha.

**Option A: Use Harvester Directly**
```javascript
// In suno-api code, replace 2captcha calls with:
const response = await fetch('http://127.0.0.1:5000/token');
const { token } = await response.json();
```

**Option B: Manual Token Injection**
1. Solve CAPTCHA in harvester browser
2. Copy token from harvester console
3. Paste into suno-api when prompted

### 5. Start Services

```bash
# Terminal 1: Start CaptchaHarvester
cd /home/ubuntu/ai-music-studio/services/CaptchaHarvester
python3 -m harvester -k a6a1d5ce-612d-472d-8e37-7601408ffa41 -d suno.com -p 5000

# Terminal 2: Start Suno API
cd /home/ubuntu/ai-music-studio/services/suno-api
npm run dev

# Terminal 3: Start Main App
cd /home/ubuntu/ai-music-studio
pnpm dev
```

## Workflow

### When Generating Music:

1. User requests music generation via your app
2. App calls Suno API
3. If Suno requires CAPTCHA:
   - Suno API requests token from CaptchaHarvester
   - **You solve the CAPTCHA manually in the browser window**
   - Token is returned to Suno API
   - Generation continues
4. Music is generated and returned

### Frequency:

- **First use**: 1-2 CAPTCHAs to establish session
- **Ongoing**: ~1 CAPTCHA per 10-20 generations
- **Session expires**: 1-2 CAPTCHAs to re-authenticate

## Alternative: AudioCraft Fallback

If you don't want to solve CAPTCHAs at the moment, the system automatically falls back to **AudioCraft** (free, no CAPTCHAs).

```typescript
// Your multi-provider orchestrator handles this automatically:
// 1. Try Suno (requires CAPTCHA solving)
// 2. If Suno fails/unavailable → AudioCraft
// 3. If AudioCraft fails → Eachlabs
```

## Production Considerations

### For MVP/Testing:
- ✅ Use CaptchaHarvester (free, manual)
- ✅ Use AudioCraft as primary (no CAPTCHAs)
- ✅ Use Suno for demos/high-quality needs

### For Scale:
- Consider 2Captcha ($3/1000 = $0.003 each)
- Or use AudioCraft exclusively (free, unlimited)
- Or implement rate limiting to minimize CAPTCHA frequency

## Troubleshooting

### CaptchaHarvester won't start:
```bash
# Install missing dependencies
sudo pip3 install flask flask-cors requests
```

### Can't find Chrome:
```bash
# Use without browser flag, open manually
python3 -m harvester -k SITEKEY -d suno.com -p 5000
# Then visit http://127.0.0.1:5000 in your browser
```

### Suno cookie expired:
```bash
# Get new cookie from browser
# Follow steps in main README
# Update .env file
```

## Cost Comparison

| Method | Setup | Per-Use | Monthly (100 songs) |
|--------|-------|---------|---------------------|
| **CaptchaHarvester** | Free | Your time (~30s) | $0 |
| **2Captcha** | $3 min | $0.003 | $0.30 |
| **AudioCraft** | Free | Free | $0 |

## Recommendation

**For your MVP:**
1. Start with **AudioCraft only** (zero friction, zero cost)
2. Add **CaptchaHarvester + Suno** when you need premium quality for demos
3. Upgrade to **2Captcha** later if you need scale ($0.30/month for 100 songs is cheap)

Your multi-provider architecture makes this seamless - you can switch between providers without changing your application code.
