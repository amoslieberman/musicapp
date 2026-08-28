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

## Remember

This is a **production audio sequencer**. Audio quality is paramount:
- No jitter, no glitches, no artifacts
- Precise timing (±1ms tolerance)
- Clean, professional sound
- Extensible design for future instruments
- Testable at every step

Build incrementally, test obsessively, commit frequently.
