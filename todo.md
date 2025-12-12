# AI Music Studio - Cost-Optimized MIT-Licensed Implementation

## PHASE 1: Clone Real MIT-Licensed Repositories
- [x] Create third_party/ directory structure
- [x] Clone xavierfav/coala (MIT) - Audio feature extraction
- [x] Clone SonyResearch/MEGAMI (MIT) - Music mixing
- [x] Clone SonyResearch/soundreactor_vae (MIT) - Audio generation
- [x] Clone facebookresearch/audiocraft (MIT code)
- [x] Clone Stability-AI/stable-audio-tools (Apache-2)
- [x] Download audio_encoder_epoch_200.pt (9.1MB MIT checkpoint - included)
- [ ] Download musicgen-small weights (300MB MIT)
- [ ] Download stable-audio-open.pt (1.1GB community license)

## PHASE 2: COALA Audio Feature Extraction Service
- [x] Create services/coala_analyzer.py
- [x] Implement COALAAudioAnalyzer class
- [x] Load audio_encoder_epoch_200.pt model
- [x] Implement extract_features() method
- [x] Return 512-D embedding for audio files
- [x] Create FastAPI endpoint for Node.js integration
- [ ] Test COALA feature extraction on sample audio

## PHASE 3: Sony Research Provider Integration
- [ ] Create SonyMEGAMIProvider class
- [ ] Create SonySoundReactorProvider class
- [ ] Implement music mixing capabilities (MEGAMI)
- [ ] Implement video-to-audio generation (SoundReactor)
- [ ] Add to provider orchestrator
- [ ] Test Sony providers

## PHASE 4: Local Inference Setup (Zero API Cost)
- [ ] Create LocalMusicGenSmallProvider class
- [ ] Load musicgen-small model (300MB MIT weights)
- [ ] Implement local text-to-music generation
- [ ] Create LocalStableAudioProvider class
- [ ] Load stable-audio-open model (1.1GB)
- [ ] Implement local Stable Audio generation
- [ ] Update provider priority: Stable Audio > MusicGen-small > Sony > Eachlabs
- [ ] Remove all academic-only model references

## PHASE 5: COALA-Based Human-Likeness Scoring
- [ ] Create services/human-scoring.ts
- [ ] Implement HumanContributionAnalyzer class
- [ ] Extract COALA features for before/after audio
- [ ] Calculate activity score from edit events
- [ ] Combine COALA features + activity for final score
- [ ] Implement coalaImprovement calculation (15% minimum)
- [ ] Real-time human-likeness percentage display
- [ ] Before/after comparison in UI

## PHASE 6: Enhanced Compliance Checks
- [ ] Update compliance-checker.ts with COALA scores
- [ ] Minimum 30% human contribution score
- [ ] At least 3 distinct edit types
- [ ] Minimum 10 minutes editing duration
- [ ] Minimum 15% COALA improvement
- [ ] Final approval event required
- [ ] Real-time compliance status indicator
- [ ] Certificate only issued when all checks pass

## PHASE 7: Legal Attribution & Compliance
- [ ] Create THIRD_PARTY_LICENSES.md
- [x] Create root NOTICE file with all dependencies
- [ ] Add SPDX headers to copied code files
- [x] Add MIT license text for COALA
- [x] Add MIT license text for Sony Research models
- [x] Add MIT license text for MusicGen
- [x] Add Apache-2 license text for Stable Audio
- [ ] Create user-visible attribution page
- [x] Add "This product contains code © Meta Platforms, Inc. (MIT)"
- [x] Add "This product uses Stable Audio Open (Apache-2)"

## PHASE 8: Cost Optimization Tracking
- [ ] Track cost per generation metric
- [ ] Display "Local Generation - $0.00 API cost" in UI
- [ ] Show cost savings vs API providers
- [ ] Analytics dashboard for generation costs
- [ ] Performance metrics (<3s for human-likeness scoring)

## PHASE 9: UI Updates
- [ ] Display COALA human-likeness score in real-time
- [ ] Show before/after COALA improvement percentage
- [ ] Compliance checklist with COALA metrics
- [ ] Cost savings indicator
- [ ] Provider selection UI (local models prioritized)
- [ ] Educational content about MIT licensing

## PHASE 10: Testing & Validation
- [ ] Test COALA feature extraction
- [ ] Test Sony providers
- [ ] Test local MusicGen-small generation
- [ ] Test local Stable Audio generation
- [ ] Test human-likeness scoring accuracy
- [ ] Test compliance checks with COALA
- [ ] Verify all licenses are properly attributed
- [ ] Performance testing (<$0.005 per generation)

## SUCCESS METRICS
- **Cost per generation:** <$0.005 (target vs current $0.05-0.10)
- **Human detection accuracy:** >85% using COALA + events
- **Legal compliance:** 100% MIT/Apache licensed components
- **Performance:** <3 seconds for human-likeness scoring
- **Zero ongoing API costs** for music generation

## CRITICAL: What NOT to Use
- ❌ Any "academic-only" model weights
- ❌ MusicGen large (3.3B parameters - academic license)
- ❌ Any repository without clear MIT/Apache license
- ❌ Proprietary training data dependencies
- ❌ Fictional "coala-pytorch" package


## 🚀 DUAL-MODE PLATFORM: IMPORT & ENHANCE (ADDITIVE - NO DELETIONS)

### Golden Rules
- ❌ NOTHING GETS DELETED/MOVED/RENAMED
- ✅ EVERYTHING NEW HAS "_enh" SUFFIX OR "enhancement/" FOLDER
- ✅ ALL BEHIND ENABLE_ENHANCEMENT=true FLAG (default=false)

### Phase 1: Enhancement Directory Structure
- [x] Create enhancement/ root directory
- [x] Create enhancement/services/ for backend logic
- [x] Create enhancement/ui/ for React components
- [x] Create enhancement/api/ for tRPC routes
- [x] Create enhancement/features.ts for feature flags
- [ ] Create enhancement/index.ts for re-exports
- [x] Add ENABLE_ENHANCEMENT env variable (default=false)

### Phase 2: Clone Additional MIT Repositories
- [x] Clone ilaria-manco/word2wave (MIT, includes COALA!)
- [x] Clone microsoft/muzic (MIT, lyric-to-melody)
- [x] Verify Sony MEGAMI already cloned (professional mixing)
- [x] Create enhancement/third_party/ directory
- [ ] Copy LICENSE files to enhancement/THIRD_PARTY.md

### Phase 3: Audio Import & Analysis
- [x] Create enhancement/services/import.analyser.ts
- [x] Support Suno, Udio, MusicGen, generic WAV/MP3 import
- [x] Detect audio source automatically
- [x] Extract baseline COALA metrics
- [x] Analyze dynamic range, frequency balance, stereo width
- [x] Identify improvement opportunities
- [ ] Store baseline metrics in database

### Phase 4: Professional Enhancement Tools
- [x] Create enhancement/services/audio-enhancer.ts
- [x] Implement EQProcessor (professional equalization)
- [x] Implement Compressor (dynamic range control)
- [x] Implement Reverb (spatial enhancement)
- [x] Implement Limiter (loudness optimization)
- [x] Implement StereoEnhancer (width and imaging)
- [x] Create MasteringChain (combines all processors)
- [x] Track each enhancement as improvement event

### Phase 5: Enhancement UI Components
- [ ] Create enhancement/ui/ImportModal.tsx
- [ ] File upload with drag-and-drop
- [ ] Source detection display
- [ ] Create enhancement/ui/EnhancementPanel.tsx
- [ ] Professional enhancement controls (EQ, compression, etc.)
- [ ] Real-time preview with Wavesurfer.js (reuse existing)
- [ ] Create enhancement/ui/MetricsCompare.tsx
- [ ] Before/after metrics visualization
- [ ] Improvement percentage display
- [ ] Add /enhance route (parallel to /studio)

### Phase 6: Improvement Certificate System
- [ ] Create enhancement/services/improvement-cert.ts
- [ ] Calculate improvement metrics (dynamic range, frequency, etc.)
- [ ] Generate "Improvement Certificate" template
- [ ] Show before/after COALA scores
- [ ] Display professional enhancement score (0-100)
- [ ] Export as PDF with visual before/after comparison
- [ ] Add to existing certificate module (new branch only)

### Phase 7: Database & API
- [ ] Create enh_project table (references projects, nullable)
- [ ] Add imported_file, baseline, current, events columns
- [ ] Create enhancement/api/import.route.ts
- [ ] Create enhancement/api/enhance.route.ts
- [ ] Integrate with existing activity bus (enh_ prefix events)
- [ ] Add enhancement mode to existing compliance checks

### Phase 8: Provider Integration
- [ ] Create enhancement/services/word2wave.provider.ts
- [ ] Create enhancement/services/muzic-enh.provider.ts
- [ ] Create OrchestratorEnh class (parallel to existing)
- [ ] Feature flag gate for enhancement providers
- [ ] Reuse existing COALA client for metrics

### Phase 9: Cost Tracking & Metrics
- [ ] Track cost per enhancement (target: ≤$0.05)
- [ ] Measure quality uplift percentage (target: ≥25%)
- [ ] Track import-to-certificate time (target: <3min)
- [ ] Dashboard for enhancement metrics
- [ ] Zero regression testing on generation flow

### Success Metrics
- **Cost per enhancement:** ≤$0.05 (GPU amortized)
- **Average quality uplift:** ≥25% (baseline → enhanced)
- **Import → certificate time:** <3 minutes
- **Zero regression:** Existing generation flow unaffected

### Value Proposition Update
**From:** "Generate AI music with human proof"
**To:** "Transform any AI-generated music into professional-quality tracks + Generate with proof"

**Target Customers:**
- Suno/Udio users wanting professional sound
- Content creators using AI music
- Indies who can't afford professional mixing
- Anyone needing "human enhanced" certification

**Pricing Strategy:**
- Free tier: Basic enhancement + metrics
- Pro tier ($9.99): Professional mastering + certificate
- Enterprise: Bulk processing + API access
