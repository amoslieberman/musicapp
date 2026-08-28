# Audio Engine - Claude Implementation Instructions

**Strict guidelines for implementing this audio sequencer.**

## Core Mandate

Build a working, tested audio sequencer library that can play musical sequences. When complete:
- ✅ Library can be called programmatically
- ✅ Plays scores with precise timing
- ✅ Extensible instrument system (sine wave to start)
- ✅ All 60+ tests pass
- ✅ Demo: Major scale at 120 BPM

## Implementation Discipline

### 1. Follow the TODO List Strictly
- Work through phases in order (1→2→3→4→5→6)
- Mark tasks complete ONLY after tested and committed
- Update TODO.md after every session
- Never skip ahead or change order without user approval

### 2. Test-First
- Before implementing a feature: verify test exists
- Implement to make tests pass
- Run tests after every implementation piece
- Don't move to next feature until tests pass
- Commit only after tests pass

### 3. Commit After Each Logical Piece
- Small, frequent commits (not massive monolithic commits)
- Example: "impl: sequencer state machine" (single responsibility)
- Commit message format: `<type>: <description>`
  - Types: impl, fix, test, docs, refactor
  - Description: what changed and why (one sentence)
- After commit, run relevant tests immediately
- If commit breaks tests, fix and re-commit (don't force push)

### 4. Code Quality Rules
- **No comments except for non-obvious constraints** (let code speak)
- **Type-safe**: No raw pointers, use smart pointers (unique_ptr, shared_ptr)
- **Clear naming**: Variable/function names must be self-documenting
- **Single responsibility**: One class = one job
- **No defensive programming**: Trust internal code, validate at boundaries only
- **Error handling**: Throw specific exceptions, handle at top level

### 5. Testing Discipline
- Run all tests before committing
- Add new tests BEFORE implementing new features
- Tests define behavior, implementation follows
- Use MockAudioBackend for testing (no platform audio deps)
- Test both happy path and edge cases
- After tests pass: listen with human ears (if audio output)

### 6. Documentation
- ARCHITECTURE.md describes design (not implementation)
- API comments in headers (one line per function, no essays)
- README: build and run instructions (when ready)
- TODO.md: keep updated with current status
- Commit messages: technical context for future readers

### 7. Session Handoff Protocol
**Before Claude shuts down**:
1. Update TODO.md with exact current status
2. Mark the last commit with what's done/what's next
3. Note any in-progress work or blockers
4. Make sure all tests pass
5. All code committed (no uncommitted changes)

**When Claude resumes**:
1. Read TODO.md for current status
2. Check git log to see last work
3. Run all tests to verify baseline
4. Continue from next incomplete task in TODO.md

## Architecture Constraints

### What to Build
✅ Sequencer class - State machine, API
✅ Scheduler class - Time-based note triggering
✅ Mixer class - Audio generation, concurrent playback
✅ SampleRegistry - Instrument registry
✅ AudioBackend interface - Platform abstraction
✅ MockAudioBackend - Testing harness

### What NOT to Build (Yet)
❌ Seek/random-access playback (defer to v2)
❌ Platform-specific backends (Android/iOS/Web) (defer to v2)
❌ MIDI file parsing (convert in consumer app)
❌ Frequency-domain synthesis (keep it simple)
❌ Real-time parameter automation (too complex)
❌ Disk I/O or file loading (no audio files needed)

### Design Principles
1. **Pre-calculated timing** (not real-time calculated)
2. **Wall-clock scheduler** (simple polling loop)
3. **Concurrent mixing** (multiple notes at once)
4. **Platform agnostic** (pure C++, MockBackend for testing)
5. **Extensible instruments** (registry pattern)

## Code Structure

```
audio_engine/
├── include/
│   ├── sequencer.h
│   ├── scheduler.h
│   ├── mixer.h
│   ├── sample_registry.h
│   ├── audio_backend.h
│   └── types.h (shared types)
├── src/
│   ├── sequencer.cpp
│   ├── scheduler.cpp
│   ├── mixer.cpp
│   ├── sample_registry.cpp
│   ├── audio_backend.cpp (MockAudioBackend)
│   └── main.cpp (demo)
├── tests/
│   ├── test_helpers.h
│   ├── test_state_transitions.cpp
│   ├── test_timing_calculations.cpp
│   ├── test_tempo_changes.cpp
│   ├── test_note_triggering.cpp
│   └── test_live_triggers.cpp
├── CMakeLists.txt
├── ARCHITECTURE.md
├── REQUIREMENTS.md
├── SCORE_SCHEMA.md
├── TEST_PLAN.md
├── TODO.md (this file)
└── README.md (when complete)
```

## Debugging & Problem-Solving

### If Tests Fail
1. Read the test carefully - it defines expected behavior
2. Check git log to see what changed
3. Add temporary logging to understand state
4. Fix the implementation, not the test (test is spec)
5. Re-run tests until passing
6. Remove temporary logging
7. Commit the fix

### If Audio Sounds Wrong
1. Listen carefully - describe the artifact (clicks? silence? wrong pitch?)
2. Check timing calculations - print actual vs expected times
3. Check mixer - verify correct number of samples
4. Check sample rate - verify 48kHz used consistently
5. Verify note duration and velocity are correct
6. Check for floating point clipping (gain > 1.0)

### If Position Tracking Drifts
1. Verify elapsed time is calculated correctly
2. Check Scheduler::tick() increments position accurately
3. Verify pause/resume preserves position exactly
4. Check for floating point rounding errors
5. Add test case that catches the drift

## Handoff Checklist

Before closing this session:
- [ ] TODO.md updated with current phase/status
- [ ] All tests passing (or noted as broken with reason)
- [ ] All code committed (no uncommitted changes)
- [ ] No merge conflicts or rebase issues
- [ ] Fresh clone would build and run tests
- [ ] Last commit message describes state clearly

Example final commit message for session:
```
session: phase 2.1 complete - sequencer state machine working, all state tests passing
```

## Platform Backend Build Process

**For each new platform backend implementation, follow this process:**

1. **Create header file** (`include/audio_backend_PLATFORM.h`)
   - Inherit from AudioBackend interface
   - Declare platform-specific methods

2. **Create implementation** (`src/audio_backend_PLATFORM.cpp`)
   - Implement all virtual methods
   - Use platform audio API (Core Audio, AVAudioEngine, Oboe, Web Audio)
   - Ensure fillBuffer callback works correctly

3. **Update CMakeLists.txt**
   - Add conditional compilation for platform
   - Link platform-specific libraries (e.g., CoreAudio framework)

4. **Update TODO.md**
   - Mark backend as implemented/placeholder

5. **Commit**
   - One commit per platform backend
   - Message: `feat: PLATFORM backend using AUDIO_API`

6. **Test**
   - Rebuild locally: `rm -rf build && mkdir build && cd build && cmake .. && make`
   - Verify no compilation errors
   - Test with sequencer_demo if implementation is complete

## Major Architectural Change: Pre-Synthesis (Session 3+)

**When this is needed**: Real-time sine synthesis in audio callback causes crackling/buffer underruns.

**Core Insight**: Separate pre-computation (OK to be slow, 100ms) from real-time playback (must be <1ms).

**Additional Insight**: Score schema must specify which instruments and notes to pre-synthesize. Live triggers use pre-made samples.

### Pre-Synthesis Refactoring Discipline

**Phase 0: Audit & Planning** (Do this FIRST)
1. Document all files that currently synthesize audio
2. Trace data flow: score load → scheduler → mixer → audio callback
3. Identify all places that call `generateSineWave()`
4. List all synthesis parameters stored/used
5. Grep for all sin/cos calls - mark for removal
6. Create removal checklist in audit document
7. Commit audit as: `docs: audit synthesis architecture before pre-synthesis refactor`

**Phase 1: Update Score Schema** (Define preload requirements)
1. Add `instruments` array to score (each with name, type, preloadNotes)
2. Define which notes/frequencies should be pre-synthesized for each instrument
3. Update SCORE_SCHEMA.md with examples
4. Update types.h SequencerScore struct if needed
5. Commit as: `docs: score schema now specifies instruments and preload notes`

**Phase 2: Create SampleSynthesizer** (Build new architecture alongside old)
1. Create `include/sample_synthesizer.h` with SampleSynthesizer class
2. Implement `synthesizeNote(frequencyHz, durationMs, velocity)` → audio buffer
3. Implement `synthesizeInstrumentNotes(instrument, noteList)` → map of buffers
4. Write unit tests for SampleSynthesizer
5. Do NOT delete old synthesis yet
6. Commit as: `feat: add SampleSynthesizer class - pre-generate note audio`

**Phase 3: Add Sample Cache to Mixer** (Storage for synthesized audio)
1. Add `std::map` to Mixer for sample storage (key: frequency+duration+velocity)
2. Add `cacheSample(key, buffer)` method
3. Add `getCachedSample(key)` method
4. Write tests for cache operations
5. Commit as: `feat: mixer sample cache for pre-synthesized audio`

**Phase 4: Integrate Synthesis During Score Load** (Hook into loading path)
1. Modify `Sequencer::loadScore()` to extract instruments and notes from score
2. Call SampleSynthesizer for each unique note in score
3. Store synthesized samples in mixer cache
4. Test that cache is populated at load time
5. Commit as: `feat: pre-synthesize all score notes during loadScore()`

**Phase 5: Switch to Sample Playback** (Replace synthesis with cached samples)
1. Create `Mixer::playPreSynthesizedSample()` method for cache lookup
2. Modify note triggering to use cached samples
3. Verify old synthesize path still works (no deletion yet)
4. Test that notes use cached audio
5. Commit as: `feat: mixer plays cached samples for note events`

**Phase 6: Audit for Legacy Synthesis Code** (THIS IS CRITICAL - no remnants!)
1. Grep for `generateSineWave` - should NOT be in real-time paths
2. Grep for `sin(` and `cos(` - verify no synthesis in fillBuffer
3. Grep for `phaseAccumulator` - should not exist in Mixer
4. Check Mixer::fillBuffer() - should ONLY do playback, zero synthesis
5. Create detailed audit report
6. Document findings
7. Commit as: `docs: audit confirms zero synthesis in audio callback`

**Phase 7: Remove Old Synthesis** (Clean deletion, one piece at a time)
1. Remove `generateSineWave()` from mixer.h and mixer.cpp
2. Remove phase accumulator member variables
3. Remove synthesis-related includes (if unused)
4. Run full test suite - verify no regressions
5. Commit as: `refactor: remove real-time sine synthesis from mixer`

**Phase 8: Final Validation** (Comprehensive testing)
1. Run all unit tests - must pass
2. Rebuild demo: `rm -rf build && mkdir build && cd build && cmake .. && make`
3. Run sequencer_demo on macOS
4. Listen carefully - NO crackling, professional sound
5. Verify all notes trigger correctly
6. Verify concurrent playback works
7. Verify pause/resume/stop still work
8. Verify live triggers use cached samples
9. Check git diff for surprises
10. Commit as: `session: pre-synthesis refactor complete - zero crackling`

### Critical Rules for This Refactor

- **NEVER delete old code before new is proven working**
- **Always have two working paths during transition (old + new)**
- **Test ruthlessly after EVERY change** - crackling reappears = immediate rollback
- **Grep rigorously** - search for old patterns before committing
- **Zero synthetic math in audio callback** - that's the definition of success
- **If something breaks, understand it first** - don't force through
- **Document findings** - this is a reference for future architectural changes

### Anti-Patterns to Avoid

❌ Delete old synthesis immediately → breaks playback before new is ready  
❌ Mix old and new together → confuses which path is active  
❌ Skip testing after refactor → crackling silently returns  
❌ Leave dead code → future developers don't know what's deprecated  
❌ Change too many things at once → can't debug when it fails  
❌ Forget to update score schema → live triggers won't have preloaded samples  

✅ Build new code alongside old  
✅ Switch over smoothly with clear commits  
✅ Test ruthlessly after each switch  
✅ Delete old only when new is proven  
✅ One logical piece per commit  
✅ Update score schema for instrument preloading  

## Remember

This is a **production audio sequencer**. Audio quality is paramount:
- No jitter, no glitches, no artifacts
- Precise timing (±1ms tolerance)
- Clean, professional sound
- Extensible design for future instruments
- Testable at every step

Build incrementally, test obsessively, commit frequently.

**For pre-synthesis refactor**: Take as many steps as needed. The cost of mistakes is high (broken audio), so methodical refactoring is the right approach. This is how we ship quality.
