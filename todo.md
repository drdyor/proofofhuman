# AI Music Studio - Production-Grade TODO

## Phase 1: Multi-Provider Orchestrator
- [x] Create provider interface and base classes
- [ ] Implement Suno API provider (gcui-art/suno-api integration)
- [ ] Implement AudioCraft provider (self-hosted)
- [x] Implement Eachlabs provider (already done, refactor)
- [x] Build intelligent provider selection logic
- [x] Provider health checking and fallback
- [ ] Provider cost tracking and analytics
- [ ] Request Suno cookie configuration
- [ ] Request 2Captcha API key for Suno

## Phase 2: AudioCraft Self-Hosted
- [ ] Install AudioCraft dependencies (PyTorch, audiocraft)
- [ ] Download MusicGen models (small, medium, large)
- [ ] Create AudioCraft inference server (FastAPI)
- [ ] Implement text-to-music endpoint
- [ ] Implement melody conditioning endpoint
- [ ] Model caching and optimization
- [ ] GPU acceleration setup
- [ ] Health check endpoint

## Phase 3: Advanced Audio Processing
- [ ] Install FFmpeg and audio processing libraries
- [ ] Tempo modification (librosa time_stretch)
- [ ] Pitch shifting (librosa pitch_shift)
- [ ] Audio effects (pedalboard: reverb, delay, EQ, compression)
- [ ] Stem separation (Spleeter or Demucs)
- [ ] Audio normalization and mastering
- [ ] Format conversion (MP3, WAV, OGG, FLAC)
- [ ] Waveform trimming and splicing
- [ ] Batch processing queue

## Phase 4: Audio Editing Interface
- [x] Install Wavesurfer.js and plugins
- [x] Waveform visualization
- [x] Playback controls (play, pause, seek, speed, volume)
- [x] Regions plugin for trimming and selection
- [ ] Envelope plugin for fade in/out and volume curves
- [x] Timeline plugin for time markers
- [x] Minimap plugin for navigation
- [x] Real-time waveform updates
- [ ] Zoom and scroll controls
- [ ] Multi-track support

## Phase 5: Event Signing & Legal Compliance
- [ ] Client-side event signing before submission
- [ ] Server-side signature verification
- [ ] Nonce generation to prevent replay attacks
- [ ] Timestamp validation (prevent backdating)
- [ ] Legal compliance scoring (5 checks)
  - [ ] Mandatory human seed present
  - [ ] Minimum 30% human contribution
  - [ ] At least 3 distinct edit types
  - [ ] Session duration > 10 minutes
  - [ ] Final approval event logged
- [ ] Real-time compliance status display
- [ ] Pass/fail determination for certificate eligibility

## Phase 6: Certificates & Reports
- [ ] Platform-signed certificate generation
- [ ] Certificate verification endpoint (public, no auth)
- [ ] Human Contribution Report generator
- [ ] Edit history timeline with percentages
- [ ] Exportable formats (JSON, PDF)
- [ ] QR code generation for verification
- [ ] Certificate preview with beautiful design
- [ ] Shareable verification links
- [ ] Multi-provider attribution in certificates

## Phase 7: Embeddable Widget
- [ ] Public embed route (/embed/[trackId])
- [ ] Iframe-embeddable player with waveform
- [ ] Edit history display in widget
- [ ] Compliance badge in widget
- [ ] Verification link in widget
- [ ] Responsive embed sizing
- [ ] Copy embed code functionality
- [ ] Provider attribution display

## Phase 8: Professional UI & Dashboard
- [ ] Dashboard layout with sidebar navigation
- [x] Project creation wizard with seed upload
- [x] Provider selection UI (Suno/AudioCraft/Eachlabs)
- [x] Session detail page with audio player
- [x] Edit tools panel with visual controls
- [x] Activity timeline with color-coded events
- [ ] Compliance checklist visualization
- [ ] Certificate gallery page
- [ ] Settings page with keypair management
- [ ] Analytics dashboard (sessions, compliance rate, human %, provider usage)
- [ ] Cost tracking per provider
- [x] Educational content page about copyright
- [x] Dark/light theme support
- [x] Responsive design for mobile

## Phase 9: Testing & Quality
- [x] Vitest tests for all tRPC procedures
- [x] Provider orchestrator tests
- [ ] Cryptographic verification tests
- [ ] Hash chain integrity tests
- [ ] Compliance scoring tests
- [ ] Certificate generation tests
- [ ] Audio processing tests
- [ ] Suno API integration tests
- [ ] AudioCraft integration tests
- [ ] Frontend component tests
- [ ] End-to-end user flow tests

## Phase 10: Production Readiness
- [ ] Error monitoring setup
- [ ] Rate limiting for API endpoints
- [ ] CORS configuration
- [ ] Security headers
- [ ] Database backup strategy
- [ ] CDN for static assets
- [ ] SSL certificate configuration
- [ ] User documentation
- [ ] Developer API documentation
- [ ] Legal compliance guide
- [ ] Provider setup guides (Suno, AudioCraft)
- [ ] Deployment checklist
- [ ] Performance optimization
- [ ] Load testing


## Suno API Clone Integration
- [x] Clone gcui-art/suno-api repository into project
- [x] Set up as git submodule or separate service
- [x] Configure environment variables for Suno cookie
- [x] Install Node.js dependencies for suno-api
- [ ] Create startup script to run suno-api alongside main app
- [ ] Configure proxy to route /suno-api/* to suno-api service
- [ ] Test Suno API integration with SunoProvider


## CaptchaHarvester Integration (Zero-Cost CAPTCHA Solving)
- [x] Clone CaptchaHarvester repository
- [x] Install Python dependencies for harvester
- [ ] Configure harvester for hCaptcha
- [ ] Create startup script for harvester
- [ ] Integrate harvester tokens with suno-api
- [x] Document manual CAPTCHA solving workflow
- [ ] Test end-to-end Suno generation with harvester
