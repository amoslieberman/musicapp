# Audio Engine - Test Plan

## Overview
Comprehensive test suite defining sequencer behavior before implementation.

**Approach**: Test-first development. Tests define expected behavior, implementation follows.

## Test Files

### 1. test_state_transitions.cpp (14 tests)
**Purpose**: Verify state machine correctness

Tests:
- Initial state is IDLE
- Load → LOADED transition
- Play → PLAYING transition
- Pause → PAUSED transition  
- Resume → PLAYING transition
- Stop → IDLE transition
- Pause/resume preserves position
- Complete playback auto-stops
- State queries work correctly
- Position queries work correctly

### 2. test_timing_calculations.cpp (10 tests)
**Purpose**: Verify timing math accuracy

Tests:
- Beat to milliseconds conversion (at various BPMs)
- Notes sorted by time
- Position advances linearly
- Timing accuracy within tolerance
- Pause preserves position
- Fractional beat timing
- Large/small BPM handling
- Note durations correct

### 3. test_tempo_changes.cpp (12 tests)
**Purpose**: Verify tempo changes work without artifacts

Tests:
- Set tempo at load time
- Tempo changes recalculate timings
- Change tempo while playing
- Change tempo while paused
- Position preserved during change
- Change near note start/end
- Multiple tempo changes
- Extreme tempo differences
- Active synthesis not interrupted
- Works with live triggers

### 4. test_note_triggering.cpp (11 tests)
**Purpose**: Verify notes trigger at correct times

Tests:
- First note at score start
- Subsequent notes at correct times
- Concurrent notes trigger together
- Callback parameters correct
- No notes before start time
- No notes missed
- Notes trigger after resume
- Notes trigger after tempo change
- Triggering precision (±1ms)
- Duration independent of triggering
- Works with concurrency

### 5. test_live_triggers.cpp (13 tests)
**Purpose**: Verify real-time note triggering

Tests:
- Trigger while idle/playing/paused
- Multiple triggers concurrently
- Correct frequency/duration/velocity
- Mixes with scheduled notes
- Doesn't affect schedule
- Large and small durations
- Polyphony limits (32 concurrent)
- Works with tempo changes
- Callback fired
- Zero/max velocity handling

## Test Execution

```bash
mkdir -p audio_engine/build
cd audio_engine/build
cmake ..
make
./audio_sequencer_tests
```

## Coverage

**Total Tests**: 60+  
**Coverage Areas**:
- State machine (5 states × 3 transitions each)
- Timing calculations (beat/ms, accuracy, drift)
- Tempo changes (calculation, position preservation)
- Note scheduling (trigger time, ordering, concurrency)
- Live triggers (real-time playback, mixing)
- Edge cases (zero velocity, extreme tempos, rapid changes)

## Success Criteria

- All 60+ tests pass
- No timing drift over long sequences (>100 notes)
- No position loss during pause/resume
- No audible glitches during tempo changes
- All notes triggered within ±1ms tolerance
- Concurrent playback (32 voices) without underruns

## Next Steps (After Tests Pass)

1. Implement core Sequencer class (state machine, position tracking)
2. Implement Scheduler (wall-clock timing)
3. Implement mock audio backend
4. Implement Mixer (concurrent sample output)
5. Implement platform-specific backends (Android Oboe first)

## Test Infrastructure Notes

- **test_helpers.h**: Common structures and utilities
- **MockAudioBackend**: Captures events for verification
- **No platform dependencies**: All tests run on desktop (no Android/iOS SDKs needed)
- **GTest framework**: Standard C++ testing library
