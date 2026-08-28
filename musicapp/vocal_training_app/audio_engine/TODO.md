# Audio Engine - Master TODO List

**Status**: Planning → Implementation  
**Goal**: Implement, test, and demo major scale playback at 120 BPM  
**Last Updated**: 2026-08-27

---

## Phase 1: Core Infrastructure [IN PROGRESS]

- [x] Requirements.md - Spec document
- [x] SCORE_SCHEMA.md - Score format definition
- [x] Test suite stubs (60+ tests)
- [x] TEST_PLAN.md - Testing overview
- [x] ARCHITECTURE.md - Design document
- [ ] CLAUDE.md - Strict project instructions
- [ ] Set up include/ directory with headers
- [ ] Set up src/ directory structure

**Phase 1 Completion**: All foundational docs + directory structure

---

## Phase 2: Core Sequencer Implementation [BLOCKED]

### 2.1 Sequencer Class
- [ ] sequencer.h - Header with public API
- [ ] sequencer.cpp - State machine, lifecycle
- [ ] Test: State transitions (IDLE→LOADED→PLAYING→PAUSED→IDLE)
- [ ] Commit: "impl: core sequencer with state machine"

### 2.2 Scheduler Class
- [ ] scheduler.h - Time-based note triggering
- [ ] scheduler.cpp - 50ms tick loop, note index tracking
- [ ] Test: Note triggering at correct times
- [ ] Test: Position tracking
- [ ] Commit: "impl: scheduler with wall-clock timing"

### 2.3 Mixer Class
- [ ] mixer.h - Audio mixing interface
- [ ] mixer.cpp - Concurrent sample playback
- [ ] generateSineWave() - Sine wave synthesis (261.63-523.25 Hz)
- [ ] Test: Audio generation (sine wave correctness)
- [ ] Test: Concurrent mixing (32 voices)
- [ ] Commit: "impl: mixer with sine wave synthesis"

### 2.4 SampleRegistry Class
- [ ] sample_registry.h - Instrument registry
- [ ] sample_registry.cpp - Basic implementation
- [ ] Register built-in "sine" instrument
- [ ] Commit: "impl: sample registry with sine instrument"

**Phase 2 Completion**: All core classes implemented, basic tests pass

---

## Phase 3: Audio Backend & Playback [BLOCKED]

### 3.1 AudioBackend Interface
- [ ] audio_backend.h - Abstract base class
- [ ] MockAudioBackend - Event capture for testing
- [ ] Commit: "impl: audio backend interface and mock"

### 3.2 Main Playback Loop
- [ ] main.cpp - Sequencer instantiation
- [ ] Initialize → Load → Play → Wait → Cleanup
- [ ] 50ms tick loop for scheduler
- [ ] Audio buffer filling for mixer
- [ ] Commit: "impl: main playback loop"

### 3.3 Callback System
- [ ] OnNoteTriggered callback registration
- [ ] Note callback firing in scheduler
- [ ] Test: Callback timing and parameters
- [ ] Commit: "impl: note callback system"

**Phase 3 Completion**: Full playback pipeline working

---

## Phase 4: Testing & Validation [BLOCKED]

### 4.1 Run Test Suite
- [ ] Compile tests with CMake
- [ ] test_state_transitions.cpp passes
- [ ] test_timing_calculations.cpp passes
- [ ] test_tempo_changes.cpp passes
- [ ] test_note_triggering.cpp passes
- [ ] test_live_triggers.cpp passes
- [ ] Commit: "test: all 60+ tests passing"

### 4.2 Integration Testing
- [ ] Load sample score
- [ ] Verify timing accuracy (±1ms)
- [ ] Verify no position drift
- [ ] Verify clean playback (no glitches)
- [ ] Commit: "test: integration tests passing"

**Phase 4 Completion**: Test suite fully passing, confidence in implementation

---

## Phase 5: Demo - Major Scale Playback [BLOCKED]

### 5.1 Create Major Scale Score
- [ ] Define 8 notes: C D E F G A B C (1 beat each, 120 BPM)
- [ ] Times: 0, 500, 1000, 1500, 2000, 2500, 3000, 3500 ms
- [ ] Frequencies: 261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25 Hz
- [ ] Velocity: 0.8 for all notes

### 5.2 Playback Demo
- [ ] Load major scale score
- [ ] Play at 120 BPM
- [ ] Verify: All 8 notes play correctly
- [ ] Verify: Timing is smooth (no jitter)
- [ ] Verify: Audio is clean (no artifacts/clicks)
- [ ] Listen with human ears - sounds professional
- [ ] Commit: "demo: major scale playback at 120 BPM - working"

### 5.3 Extended Demo
- [ ] Pause at note 4, resume from same position
- [ ] Change tempo to 240 BPM, continue playback
- [ ] Trigger live note while playing
- [ ] Verify all features work together

**Phase 5 Completion**: Major scale plays smoothly, all features demo'd

---

## Phase 6: Documentation & Cleanup [BLOCKED]

- [ ] Update README.md with build/run instructions
- [ ] Document all public APIs with comments
- [ ] Clean up any temporary files
- [ ] Final review of code quality
- [ ] Commit: "docs: final documentation and cleanup"

**Phase 6 Completion**: Ready for production use

---

## Blockers / Issues

None yet.

---

## Implementation Notes

- **Language**: C++ (C++17 standard)
- **Build**: CMake
- **Testing**: Google Test (GTest)
- **No platform dependencies initially** (test with MockAudioBackend)
- **Commit after each logical piece** for recovery
- **Keep this TODO updated** after each phase/task

---

## Quick Status Check

**Current Phase**: 1 (Core Infrastructure)  
**Completed**: Requirements, schema, tests, architecture  
**Next**: CLAUDE.md, then Phase 2 implementation  
**Estimated Duration**: 4-6 hours for full completion (including demo)

---

## Success Criteria

✅ Major scale (C D E F G A B C) plays at 120 BPM  
✅ No jitter or timing drift  
✅ Smooth, professional-sounding audio  
✅ All 60+ tests pass  
✅ Code is clean, well-structured, documented  
✅ Can be extended to other instruments/platforms  

---
