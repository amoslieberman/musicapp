# Audio Engine Architecture

## Overview
A high-performance, cross-platform audio sequencer for vocal training applications. Designed to play pre-calculated note sequences with precise BPM-based timing and concurrent sample playback.

**Core principle**: Pre-calculate all note timings once based on BPM, then trigger samples at precise wall-clock times.

## Design Goals
1. **Audio Quality First**: Professional-grade output, no artifacts or timing jitter
2. **Cross-Platform**: Single C++ codebase compiles to WASM, Android NDK, iOS, and Flutter FFI
3. **Testability**: Comprehensive unit and integration tests with no platform dependencies
4. **Clarity**: Self-documenting code, minimal comments, clear responsibility boundaries

## Architecture

### Layer 1: Core Sequencer (Platform-Independent)
```
Sequencer
├── ScoreData (note events with pre-calculated timings)
├── Scheduler (wall-clock accurate timer)
├── SampleRegistry (loaded audio samples by pitch)
└── Mixer (concurrent sample playback)
```

**Sequencer**: Manages score state, calculates note timings, triggers callbacks
- Input: Score (array of notes with startTime, duration, pitch)
- Input: BPM (tempo)
- Output: onNoteTriggered(pitch, timeSeconds) callbacks
- State: isPlaying, currentPosition, elapsedTime

**Scheduler**: 50ms wall-clock poll loop
- Fires note events when wallClock >= calculatedTime
- Maintains position independent of frame rate
- No real-time constraints (runs in event loop, not audio callback)

**SampleRegistry**: PCM float data indexed by pitch
- Stores decoded samples for all pitches in score
- Load-time only (no dynamic loading during playback)
- Immutable after loading

**Mixer**: Real-time audio output
- Concurrent playback of multiple samples
- Float32 PCM mixing (gain + accumulation)
- Outputs to platform-specific audio backend

### Layer 2: Platform Adapters
- **WebAudio** (JavaScript/WASM): Web Audio API integration
- **Oboe** (Android): High-performance Android audio
- **AVFoundation** (iOS): Native iOS audio
- **Flutter FFI**: Dart bindings to C++ layer

### Layer 3: Testing
- **Unit Tests**: Sequencer logic, timing calculations, mixing
- **Integration Tests**: Full playback flow with synthetic audio
- **Mock Audio Backend**: In-memory output for deterministic testing

## Data Flow

```
load(score) 
  → validateScore()
  → calculateTimings(bpm)
  → preAllocateMixer()

play()
  → scheduler.start()
  → audioBackend.start()

[50ms polling]
  → scheduler.tick(wallClockTime)
  → if (note.calculatedTime <= wallClockTime) onNoteTriggered()
  → mixer.playSample(pitch)

resume() / pause() / stop()
  → scheduler.pause()
  → audioBackend.pause()
```

## Key Design Decisions

### Pre-Calculated Timings (Not Real-Time Calculated)
**Decision**: Calculate all note timings when score is loaded, before playback starts.

**Why**: 
- Eliminates timing jitter from real-time BPM calculations
- Simplifies scheduler logic (just compare wall-clock vs. stored time)
- BPM changes require full reschedule (not incremental)

**Tradeoff**: BPM changes reset playback position (must pause/reschedule/resume)

### Wall-Clock Scheduler (Not Sample-Accurate)
**Decision**: 50ms polling loop using wall-clock time, not audio callback.

**Why**:
- Simpler to test (no audio callback hell)
- More portable (no platform-specific audio threading)
- Sufficient for vocal training (50ms = ~2-3 ms jitter, imperceptible)

**Tradeoff**: Not sample-accurate like DAW sequencers

### Concurrent Mixing (Not Sequential)
**Decision**: Multiple samples can play simultaneously.

**Why**:
- Vocal training requires overlapping notes (e.g., arpeggio)
- More natural sound than sequential triggering

**Tradeoff**: More CPU intensive, but manageable for reasonable polyphony

## Testing Strategy

### Unit Tests (No Platform Dependencies)
- `test_sequencer.cpp`: timing calculations, state transitions
- `test_mixer.cpp`: sample mixing, gain/attenuation
- `test_score_validation.cpp`: score format validation

### Integration Tests
- `test_playback_flow.cpp`: load → play → pause → resume → stop
- `test_bpm_changes.cpp`: verify timing recalculation on BPM change
- `test_concurrent_playback.cpp`: verify multiple samples mix correctly

### Mock Audio Backend
- `MockAudioBackend`: captures audio output, verifies timing
- Allows testing without platform audio hardware

## Build System

```
audio_engine/
├── CMakeLists.txt (main build config)
├── src/
│   ├── sequencer.h/cpp
│   ├── scheduler.h/cpp
│   ├── mixer.h/cpp
│   ├── sample_registry.h/cpp
│   └── audio_backend.h (interface)
├── platforms/
│   ├── web/web_audio_backend.h/cpp
│   ├── android/oboe_backend.h/cpp
│   ├── ios/av_foundation_backend.h/cpp
│   └── mock/mock_backend.h/cpp
├── tests/
│   ├── CMakeLists.txt
│   ├── test_sequencer.cpp
│   ├── test_mixer.cpp
│   ├── test_playback_flow.cpp
│   └── fixtures/test_scores.h
└── ARCHITECTURE.md
```

## API Surface (C Interface)

```c
// Load a score
void engine_load_score(
  const char** pitches,    // ["C4", "D4", "E4", ...]
  double* start_times,     // [0.0, 1.0, 2.0, ...]
  double* durations,       // [0.5, 0.5, 0.5, ...]
  int num_notes,
  int bpm
);

// Playback control
void engine_play();
void engine_pause();
void engine_resume();
void engine_stop();

// State queries
double engine_get_elapsed_seconds();
int engine_get_state();  // 0=IDLE, 1=LOADED, 2=PLAYING, 3=PAUSED

// Audio callbacks
typedef void (*OnNoteTriggeredCallback)(const char* pitch, double position_seconds);
void engine_set_note_callback(OnNoteTriggeredCallback cb);
```

## Next Steps
1. Implement core Sequencer and Scheduler (platform-independent)
2. Implement MockAudioBackend
3. Write comprehensive unit tests
4. Implement Mixer
5. Implement platform-specific backends (Android Oboe first)
6. Integration testing across all platforms
