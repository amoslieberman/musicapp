# Pre-Synthesis Refactoring Audit

**Date**: 2026-08-27  
**Status**: Planning phase - audit before refactoring begins  
**Goal**: Identify all synthesis code that must be removed/refactored

## Current Architecture Problems

### Problem 1: Real-Time Synthesis in Audio Callback
**Location**: `src/mixer.cpp` - `Mixer::fillBuffer()` method  
**Issue**: Calls `generateSineWave()` which does floating-point sine math 1000s of times per second  
**Impact**: CPU overload → buffer underruns → audio crackling

### Problem 2: Synthesis Called During Playback
**Location**: `src/mixer.cpp` - `triggerNote()` method  
**Issue**: Creates synthesis on-the-fly when note is triggered  
**Impact**: Timing jitter from synthesis computation time

### Problem 3: Phase Accumulator is Global State
**Location**: `src/mixer.cpp` - static variable in `generateSineWave()`  
**Issue**: Maintains phase across function calls, but not thread-safe  
**Impact**: Makes concurrency risky, doesn't scale with multiple notes

## Files Requiring Changes

### 1. **include/mixer.h**
**Current**:
- `void generateSineWave(double frequencyHz, float* buffer, int numSamples, double velocity)`
- No sample caching

**Required Changes**:
- Remove `generateSineWave()` signature
- Add sample cache: `std::map<std::string, std::vector<float>> sampleCache_`
- Add cache methods: `cacheSample()`, `getCachedSample()`
- Add playback method: `playPreSynthesizedSample()`
- Commit: "refactor: mixer header - add sample cache, remove synthesis"

### 2. **src/mixer.cpp**
**Current Code to Remove**:
- `void Mixer::generateSineWave()` - entire implementation
- `static double phaseAccumulator = 0.0` - global state
- All sine/cosine math: `std::sin(phaseAccumulator)`, phase increment logic
- Synthesis in `fillBuffer()` - replace with sample playback

**Current Code to Keep**:
- `void Mixer::fillBuffer()` - basic structure
- Note tracking and concurrent playback logic
- Gain mixing for polyphony

**New Code to Add**:
- `void Mixer::cacheSample(const std::string& key, const std::vector<float>& audio)`
- `std::vector<float>* Mixer::getCachedSample(const std::string& key)`
- `void Mixer::playPreSynthesizedSample(const std::string& key, float* buffer, int numSamples)`

**Commit sequence**:
1. "feat: mixer sample cache implementation"
2. "feat: mixer sample playback method"
3. "refactor: mixer fillBuffer now uses cached samples"
4. "refactor: remove generateSineWave from mixer.cpp"

### 3. **include/sample_synthesizer.h** (NEW FILE)
**Must Create**:
```cpp
class SampleSynthesizer {
public:
  SampleSynthesizer(int sampleRateHz);
  std::vector<float> synthesizeNote(double frequencyHz, int durationMs, double velocity);
  // For instruments with preload requirements
  std::map<std::string, std::vector<float>> synthesizeInstrumentNotes(
    const std::string& instrumentName,
    const std::vector<double>& frequenciesHz,
    int durationMs,
    double velocity
  );
};
```

**Commit**: "feat: create SampleSynthesizer class"

### 4. **src/sample_synthesizer.cpp** (NEW FILE)
**Must Create**:
- Implement `synthesizeNote()` - pre-compute complete audio buffer
- Use temporary double[] for sine math, convert to float
- Handle all edge cases: frequency validation, duration rounding
- No phase accumulator - start fresh for each synthesis

**Commit**: "impl: SampleSynthesizer synthesizes complete note audio"

### 5. **include/sequencer.h**
**Possible Changes**:
- May need to expose sample synthesizer reference
- May need cache getter for live triggers
- Likely no signature changes needed

**Commit**: "refactor: sequencer exposes synthesizer for live triggers (if needed)"

### 6. **src/sequencer.cpp**
**Changes Required**:
- In `loadScore()`: Extract instruments and notes from score
- Call `SampleSynthesizer::synthesizeNote()` for each unique note
- Store results in mixer cache via `mixer_.cacheSample()`
- Pre-compute synthesis is OK here (not in audio callback)

**Before example**:
```cpp
sequencer.loadScore(majorScale); // Only stored score data
// During playback: generateSineWave() synthesizes on-the-fly
```

**After example**:
```cpp
sequencer.loadScore(majorScale);
// Pre-synthesize all unique notes and cache them
for (const auto& note : majorScale.notes) {
  std::vector<float> audioBuffer = synthesizer.synthesizeNote(
    note.frequencyHz,
    note.durationMs,
    note.velocity
  );
  mixer_.cacheSample(key, audioBuffer);
}
// During playback: playback uses cached samples (zero synthesis)
```

**Commit**: "feat: sequencer pre-synthesizes all score notes on load"

### 7. **SCORE_SCHEMA.md**
**Changes Required**:
- Add `instruments` array to score format
- Each instrument specifies: name, type (sine for now), preloadNotes
- Example: `"instruments": [{"name": "sine", "type": "sine", "preloadNotes": ["C4", "D4", ...]}]`

**Commit**: "docs: score schema now specifies instruments and preload notes"

### 8. **include/types.h**
**Possible Changes**:
- Add optional `instruments` field to `SequencerScore` struct
- Add `PreloadNote` type if schema changes

**Commit**: "refactor: types.h adds instrument definitions to score"

## Search & Grep Checklist

**Before starting refactor**, grep for these patterns:

```bash
# Current synthesis code
grep -r "generateSineWave" .
grep -r "phaseAccumulator" .
grep -r "std::sin" .
grep -r "std::cos" .

# Verify NO synthesis in audio paths
grep -r "fillBuffer" . --include="*.cpp" --include="*.h"
grep -r "audioRenderCallback" . --include="*.cpp" --include="*.h"
```

**After refactor**, these should have ZERO hits in real-time paths.

## Validation Checklist

After each phase, verify:

- [ ] New code compiles without warnings
- [ ] Old code still compiles (don't delete yet)
- [ ] Unit tests for new code pass
- [ ] Integration tests still pass
- [ ] Audio still plays (no regression)
- [ ] No new compiler warnings introduced

## Final Validation

Before calling pre-synthesis refactor "complete":

1. **Syntax**: `grep -r "std::sin\|std::cos\|phaseAccumulator" src/mixer.cpp` → ZERO hits
2. **Logic**: `grep -r "fillBuffer" src/mixer.cpp` → does NOT call synthesis
3. **Performance**: `grep -r "generateSineWave" src/sequencer.cpp` → ZERO hits
4. **Tests**: All 60+ tests pass
5. **Audio**: `./sequencer_demo` on macOS plays smoothly, NO crackling
6. **Notes**: All 8 notes in major scale trigger correctly
7. **Concurrency**: Multiple notes play together without underruns

## Migration Path Summary

**Old Way**:
```
Score Load → Sequencer IDLE
Note Trigger (Scheduler) → generateSineWave() [real-time] → crackle
```

**New Way**:
```
Score Load → SampleSynthesizer → Mixer Cache [pre-compute]
Note Trigger (Scheduler) → Mixer::playPreSynthesizedSample() [playback]
```

## Files Modified Count

- **New**: 2 files (sample_synthesizer.h/cpp)
- **Modified**: 6 files (mixer.h/cpp, sequencer.h/cpp, types.h, SCORE_SCHEMA.md)
- **Reference/Docs**: 1 file (CLAUDE.md - already done)

## Next Session Start

1. Read this audit document
2. Run grep commands to verify synthesis locations
3. Start Phase 0 completion: create formal audit report
4. Then proceed to Phase 1 with score schema update

---

**Status**: Ready for implementation. No refactoring started yet. All old code intact.
