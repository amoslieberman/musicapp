# Audio Engine - Requirements

## Overview
A generic, cross-platform audio sequencer library for playing note sequences with precise timing, multiple instruments, and real-time tempo control.

## Functional Requirements

### 1. Score Playback
- **Input**: Score data in a defined schema (see below)
- **Output**: Audio playback through platform-specific audio backend
- **Guarantee**: No jitter, no static, smooth playback

### 2. Score Format
The sequencer defines a schema, but the format is versioned to allow future evolution.

**Core fields** (at minimum):
- `version`: Schema version (for future compatibility)
- `notes`: Array of note objects
  - `instrument`: String identifier (e.g., "sine", "piano", "sample_set_x")
  - `pitch`: Note pitch (MIDI number, frequency Hz, or note name - TBD)
  - `startTime`: When to play (in beats, TBD)
  - `duration`: How long to play (in beats, TBD)
  - `velocity`: Volume/amplitude (0.0-1.0)
- `tempo`: BPM (beats per minute)
- `timeSignature`: Time signature (e.g., "4/4", for context)

**Optional fields** (extensible):
- Metadata (title, description, etc.)
- Additional instrument-specific parameters

**Note**: Schema may evolve. Consumers must handle unknown fields gracefully.

**Example Score (JSON)**:
```json
{
  "version": "1.0",
  "title": "Simple Melody",
  "bpm": 120,
  "timeSignature": "4/4",
  "totalBeats": 16,
  "beatsPerMeasure": 4,
  "notes": [
    {
      "instrument": "sine",
      "pitch": "C4",
      "startTime": 0.0,
      "duration": 1.0,
      "velocity": 0.8
    },
    {
      "instrument": "sine",
      "pitch": "D4",
      "startTime": 1.0,
      "duration": 1.0,
      "velocity": 0.8
    },
    {
      "instrument": "sine",
      "pitch": "E4",
      "startTime": 2.0,
      "duration": 2.0,
      "velocity": 0.9
    }
  ]
}
```

### 3. Playback Control
- `play()`: Start playback from beginning
- `pause()`: Pause at current position (preserves state for resume)
- `resume()`: Continue from paused position
- `stop()`: Stop and reset to beginning

### 4. Tempo Management
- Set tempo at load time
- Change tempo during playback
- **On tempo change**:
  - Recalculate all note timings based on new BPM
  - Resume playback from same beat position (not same second)
  - No audible glitch or discontinuity

### 5. Pre-Loading & Pre-Calculation
- **Pre-load**: Load all samples/synthesize all sounds before playback starts
- **Pre-calculate**: Calculate exact play times for all notes based on BPM
- **Guarantee**: No loading delays, no timing calculations during playback
- **Result**: Smooth, jitter-free playback

### 6. Instrument System (Pluggable)
The sequencer has an instrument registry where consumers register implementations.

**Built-in instruments**:
- `sine`: Simple sine wave synthesizer
  - Input: pitch (Hz or MIDI), duration, velocity
  - Output: PCM float samples

**Future instruments**:
- Sample sets (piano, bells, etc.)
- FM synthesis
- Wavetable synthesis
- External audio libraries

**Extensibility**: Consumers can register custom instruments at engine initialization.

### 7. Live Note Triggers
- Accept live note trigger events on-demand (e.g., user-pressed key, MIDI input)
- Play on the next available audio buffer (latency acceptable, ~10-50ms typical)
- Can be triggered anytime, whether or not score is playing
- Format: `(instrument, frequencyHz, durationMs, velocity)`
- Mixed with pre-loaded score playback in real-time
- Not pre-calculated or pre-loaded (real-time only)

### 8. State Queries
- `getCurrentPosition()`: Elapsed time in seconds
- `getState()`: Playback state (IDLE, LOADED, PLAYING, PAUSED)
- `isPlaying()`: Boolean

### 9. Callbacks
- `onNoteTriggered(instrument, pitch, position)`: Fired when a note starts playing
- Optional: Instruments may provide additional callbacks

## Non-Functional Requirements

### Performance
- Smooth playback at all common BPMs (40-240 BPM)
- No glitches, artifacts, or dropouts
- Support concurrent playback of multiple notes (polyphony)

### Quality
- Professional-grade audio (no aliasing, appropriate sample rate)
- Accurate timing (millisecond-level precision)
- Clean synthesized audio (sine wave: no harmonics/noise)

### Portability
- Single C++ codebase
- Compiles to:
  - WebAssembly (browser)
  - Android (via NDK)
  - iOS (via native code)
  - Flutter FFI (mobile UI framework)

### Testability
- Unit tests for core logic (no platform dependencies)
- Integration tests for full playback flow
- Mock audio backend for deterministic testing

## Decisions Made

1. **Score format**: Custom JSON (MIDI-inspired)
   - Human-readable, version-controlled
   - Flexible for future extensions

2. **Pitch representation**: Note names (C4, D4, etc.), with future support for microtones
   - Example: "C4", "C#4", "Db4", or with cents offset "C4+50" for microtones
   - TBD: Exact microtone notation

3. **Time units**: Beats-based (standard music notation)
   - Score defines: `totalBeats`, `beatsPerMeasure`, `bpm`
   - Sequencer calculates: timePerBeat = 60000 / bpm (in milliseconds)
   - All timings derived from beat positions

4. **Sample rate**: **48kHz** (cross-platform standard)
   - iOS: 48kHz (AVAudioEngine native)
   - Android: 48kHz (Oboe native)
   - WASM: 48kHz (Web Audio API modern default)
   - Rationale: Consistent across all platforms, native for modern devices

5. **Polyphony limit**: **32 concurrent voices** (starting point)
   - Mobile devices can comfortably handle 16-32 voices for simple synthesis
   - Oboe recommendation: 16+
   - Can tune upward after testing if needed
   - Rationale: Safe for phones, covers most vocal training scenarios

6. **Seek/Position API**: Defer to v2
   - For now: Only pause/resume supported
   - Future: Arbitrary seek if needed

## API Preview

### Playback Control
```c
void sequencer_load_score(const SequencerScore* score);
void sequencer_play();
void sequencer_pause();
void sequencer_resume();
void sequencer_stop();
void sequencer_set_tempo(int bpm);

double sequencer_get_position();    // Elapsed seconds
int sequencer_get_state();          // IDLE=0, LOADED=1, PLAYING=2, PAUSED=3
```

### Live Triggers
```c
void sequencer_trigger_note(
  const char* instrument,
  double frequency_hz,
  int duration_ms,
  double velocity
);
```

### Callbacks
```c
typedef void (*OnNoteTriggeredFn)(
  const char* instrument,
  double frequency_hz,
  double position_seconds
);

void sequencer_set_note_callback(OnNoteTriggeredFn callback);
```

## Success Criteria
- ✅ Smooth playback with zero jitter
- ✅ Pause/resume preserves exact position
- ✅ Tempo changes recalculate without audible artifacts
- ✅ Live triggers play on next available buffer
- ✅ Live triggers mix with score playback
- ✅ Extensible instrument system
- ✅ Comprehensive test coverage
- ✅ Compiles on iOS, Android, WASM with identical behavior
