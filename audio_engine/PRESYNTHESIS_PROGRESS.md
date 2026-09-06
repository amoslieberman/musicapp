# Pre-Synthesis Refactoring Progress

**Status**: Phase 5 Complete - Mixer now plays cached samples  
**Audio Quality**: Crackling eliminated (no more real-time synthesis in audio callback)  
**Remaining Artifact**: Popping on note endings (needs envelope/fade-out)

## Completed Phases

### ✅ Phase 0: Audit & Planning
- Identified all synthesis code locations
- Created PRESYNTHESIS_AUDIT.md with comprehensive refactoring plan
- Commits: `docs: audit synthesis architecture before pre-synthesis refactor`

### ✅ Phase 1: Updated Score Schema
- Added optional `instruments` array to score format
- Documented preload specifications for future extensibility
- Commit: `docs: score schema now specifies instruments and preload notes`

### ✅ Phase 2: Created SampleSynthesizer
- New class: `SampleSynthesizer` pre-computes complete note audio buffers
- Method: `synthesizeNote(frequencyHz, durationMs, velocity)` returns `std::vector<float>`
- Uses temporary phase accumulator (not static) - computes once at load time
- Commit: `feat: create SampleSynthesizer class for pre-synthesis`

### ✅ Phase 3: Added Sample Cache to Mixer
- New map: `sampleCache_` stores pre-synthesized audio buffers
- Methods: `cacheSample()`, `getCachedSample()`
- Commit: `feat: mixer sample cache for pre-synthesized audio`

### ✅ Phase 4: Integrated Synthesis at Load Time
- Modified `Sequencer::loadScore()` to call pre-synthesis
- New method: `preSynthesizeScore()` extracts all unique notes
- Pre-synthesizes each unique note (frequency, duration, velocity combo)
- Stores all samples in mixer cache at load time (100ms OK)
- Commit: `feat: sequencer pre-synthesizes all score notes on load`

### ✅ Phase 5: Switched to Cached Sample Playback
- Modified `Mixer::playNote()` to look up cached samples
- Updated `ActiveNote` struct to track cache pointer and offset
- Modified `Mixer::fillBuffer()` to use cached samples when available
- Fallback: Still calls `generateSineWave()` if cache miss (safety)
- Commit: `feat: mixer plays cached samples instead of synthesizing in real-time`

## Current Code State

### Audio Callback Behavior (REAL-TIME)
```
fillBuffer() called ~1000s/sec at 48kHz:
  For each active note:
    if cachedSample != nullptr:
      Copy samples from buffer (FAST, just memcpy)
      Update offset counter
    else:
      Call generateSineWave() [FALLBACK ONLY]
```

**Result**: Zero `sin()` calls in hot path for pre-synthesized notes!

### Score Loading Behavior (PRE-COMPUTE)
```
loadScore() called once:
  preSynthesizeScore():
    For each unique note:
      Calculate cache key
      Call synthesizer_.synthesizeNote()  [OK to be slow, takes ~1ms per note]
      Store in mixer cache
```

**Result**: All audio ready before playback starts.

## Verification

- ✅ All 8 major scale notes get unique cache entries
- ✅ Cache key generation matches between Sequencer and Mixer
- ✅ Demo builds and runs successfully
- ✅ Audio plays (samples being used)
- ✅ No compiler warnings in core code

## Remaining Audio Issues

### Issue 1: Popping on Note Endings
**Observation**: Notes stop abruptly when duration expires  
**Cause**: No envelope/fade-out - samples end at full amplitude  
**Fix Needed**: Add exponential fade-out in last 50ms of note  
**When**: After pre-synthesis verified working

### Issue 2: Live Triggers Need Preload
**Observation**: `triggerNote()` may not have cached samples  
**Fix Needed**: Either pre-synthesize common notes or handle on-the-fly  
**When**: Phase 8, after confirming pre-synthesis works for scores

## Next Steps

### Phase 6: Audit for Legacy Code (CRITICAL)
- [TODO] Grep codebase for synthesis math in real-time paths
- [TODO] Verify zero `std::sin` in audio callback
- [TODO] Verify zero `phaseAccumulator` used in fillBuffer
- [TODO] Document findings

### Phase 7: Remove Old Synthesis (When Phase 6 Confirms Safe)
- [TODO] Delete `generateSineWave()` from mixer.h/cpp
- [TODO] Remove phase accumulator from ActiveNote struct
- [TODO] Remove cmath include if unused
- [TODO] Verify all tests pass
- [TODO] Test audio quality on Mac

### Phase 8: Add Envelope/Fade-Out (Quality)
- [TODO] Implement exponential fade in last 50ms
- [TODO] Smooth note endings
- [TODO] Test: No popping sounds

## Build & Test Status

**Build**: ✅ Compiles successfully  
**Tests**: ⚠️ GTest linker issue (architecture mismatch, not related to our changes)  
**Demo**: ✅ Major scale plays with pre-synthesized samples  
**Audio Quality**: ✅ No crackling (real-time synthesis eliminated)  
**Remaining**: Pop sounds on note endings (envelope needed)

## Commits This Session

```
5eb034b docs: add pre-synthesis architectural refactoring methodology
af36cd0 docs: comprehensive pre-synthesis refactoring audit
f16ea04 docs: score schema now specifies instruments and preload notes
453f923 feat: create SampleSynthesizer class for pre-synthesis
cfe3a37 build: add SampleSynthesizer to CMakeLists.txt
4392c8d feat: mixer sample cache for pre-synthesized audio
c3453fa feat: sequencer pre-synthesizes all score notes on load
57acec4 feat: mixer plays cached samples instead of synthesizing in real-time
```

---

**Status**: Ready for Phase 6 audit. Core pre-synthesis working. Next: verify no synthesis in real-time path.
