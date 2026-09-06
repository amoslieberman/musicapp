# Session 2 Handoff Notes - Audio Engine

**Date**: 2026-08-27  
**Status**: ✅ macOS Audio Working (with crackling artifact)  
**Next Priority**: Pre-synthesis implementation

## What Worked This Session

✅ **macOS Core Audio Backend**
- Fully implemented and integrated
- Major scale demo produces audio on Mac
- All notes trigger at correct times (0s, 0.5s, 1s, 1.5s, 2s, 2.5s, 3s, 3.5s)
- CMake conditionally compiles and links frameworks

✅ **Platform Architecture**
- Single C++ core compiles to all platforms
- AudioBackend interface working perfectly
- Platform-specific implementations separated cleanly
- WASM backend structure in place

## The Audio Quality Issue

**Problem**: Audio crackling/stuttering on macOS playback

**Root Cause**: 
- Mixer synthesizes sine waves in real-time inside audio callback
- Audio callback is called 1000s of times per second (at ~44kHz sample rate)
- Synthesizing floating-point sine math that many times per second = CPU overload
- Causes buffer underruns and audio glitches

**Example**: 
- With 8 concurrent notes, each synthesis operation creates 1000s × 8 = complex math
- Real-time audio callback cannot tolerate this much computation
- Must pre-compute and store, not generate on-the-fly

## The Fix: Pre-Synthesis

**What needs to happen**:
1. When `loadScore()` is called:
   - For each unique note in the score
   - Synthesize complete audio buffer (pitch + duration)
   - Store in sample cache/registry
   
2. During playback:
   - Mixer just plays back pre-synthesized buffers
   - No synthesis in audio callback
   - Result: smooth, professional audio with zero crackling

**Implementation Plan**:
1. Create `SampleSynthesizer` class to pre-generate note audio
2. Modify `playbackProvider.cpp` to call synthesizer on score load
3. Store synthesized samples in mixer sample cache
4. Update mixer to play cached samples instead of synthesizing on-the-fly
5. Test on macOS - audio should be crystal clear

**Effort**: 30-45 minutes  
**Complexity**: Medium (refactor mixer and loading path)  
**Impact**: Transforms audio from "crackly" to "professional"

## Session 2 Commits

```
37e98be docs: document pre-synthesis as critical audio quality fix
9e4955f todo: mark macOS audio playback as working  
3644c1b feat: macOS Core Audio integration - major scale now plays on Mac
b3c2f3e todo: mark platform backends as implemented and compiling
b691b9b docs: update TODO, CMakeLists, and CLAUDE.md for platform backends
63c2885 feat: platform-specific audio backends - macOS, WASM, iOS/Android stubs
b8e876a build: add .gitignore
9354d67 docs: clarify BPM change semantics
```

## Quick Reference for Next Session

**To test macOS**:
```bash
cd vocal_training_app/audio_engine/build
make sequencer_demo
./sequencer_demo
```

**To start pre-synthesis fix**:
1. Read mixer.h and mixer.cpp
2. Understand current synthesis approach
3. Create SampleSynthesizer class
4. Call it during score loading
5. Update mixer to use cached samples
6. Test and verify smooth audio

**WASM is ready for after pre-synthesis**:
- WASM backend code already written
- Just needs Emscripten build setup + HTML/JS glue
- Should be smooth after pre-synthesis pattern is established

## Architecture Notes

The core insight: **Pre-load everything, play back nothing.**
- All audio data computed at load time (OK to take 100ms)
- Audio callback does simple playback (must be <1ms)
- This separates the two regimes (pre-computation vs real-time)

This is industry standard for all audio engines (DAWs, synthesizers, game audio).

## Test Verification Checklist (Next Session)

- [ ] Pre-synthesis working
- [ ] Major scale plays smoothly (NO crackling)
- [ ] All notes at correct frequencies (C4-C5 range)
- [ ] No gaps between notes
- [ ] Can play multiple scales in sequence
- [ ] Pause/resume still working
- [ ] BPM changes still work
- [ ] Then implement WASM

---

**Session 2 Complete.** Ready for pre-synthesis work.
