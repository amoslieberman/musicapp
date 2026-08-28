# Audio Engine Architecture

## Overview
A cross-platform C++ audio sequencer library. Pre-calculates note timings based on BPM, plays them at wall-clock accurate times, supports live triggers, and handles tempo changes with position preservation.

## Core Design

### Principles
1. **Pre-calculated timing**: All note times calculated once at load time
2. **Wall-clock scheduler**: 50ms polling loop using elapsed time
3. **Concurrent mixing**: Multiple notes play simultaneously
4. **Platform-agnostic core**: C++ logic independent of audio backend
5. **No jitter**: Millisecond-accurate timing, no artifacts

### Layers

```
┌─────────────────────────────────────┐
│     Sequencer (Public API)          │  Manages state, score, playback
├─────────────────────────────────────┤
│  Scheduler    │  Mixer  │  Registry │  Timing, mixing, samples
├─────────────────────────────────────┤
│    AudioBackend (Interface)         │  Platform-specific audio
├─────────────────────────────────────┤
│ Oboe / AVAudio / WebAudio / Mock    │  Platform implementations
└─────────────────────────────────────┘
```

## Core Components

### 1. Sequencer (sequencer.h/cpp)
**Responsibility**: Main API, state machine, score management

```cpp
class Sequencer {
public:
  // Lifecycle
  void initialize();
  void loadScore(const SequencerScore& score);
  void release();

  // Playback control
  void play();
  void pause();
  void resume();
  void stop();
  void setTempo(int bpm);

  // Live triggers
  void triggerNote(const std::string& instrument, 
                   double frequencyHz, int durationMs, double velocity);

  // State queries
  double getPosition();      // Seconds elapsed
  SequencerState getState();
  bool isPlaying();

  // Callbacks
  void setNoteCallback(OnNoteTriggeredFn callback);

private:
  SequencerState state_;
  double currentPositionMs_;
  SequencerScore currentScore_;
  Scheduler scheduler_;
  Mixer mixer_;
  SampleRegistry registry_;
  AudioBackend* backend_;
  OnNoteTriggeredFn noteCallback_;
};
```

### 2. Scheduler (scheduler.h/cpp)
**Responsibility**: Time-based note triggering

```cpp
class Scheduler {
public:
  void setScore(const SequencerScore& score);
  void start();
  void pause();
  void resume();
  void stop();

  // Called by main loop (every 50ms)
  void tick(double elapsedMs);

  // Fires callback for notes that should trigger now
  void onTick(std::function<void(const Note&)> callback);

private:
  SequencerScore score_;
  double currentPositionMs_;
  int nextNoteIndex_;
  bool isPaused_;
};
```

### 3. Mixer (mixer.h/cpp)
**Responsibility**: Concurrent sample playback and mixing

```cpp
class Mixer {
public:
  // Add a note to play
  void playNote(const std::string& instrument, 
                double frequencyHz, int durationMs, double velocity);

  // Called by audio backend (every buffer, ~10-50ms)
  void fillBuffer(float* outputBuffer, int numSamples);

  // Generate samples for a given instrument
  void generateSamples(const std::string& instrument,
                       double frequencyHz, float* buffer, int numSamples);

private:
  struct ActiveNote {
    std::string instrument;
    double frequencyHz;
    int remainingSamples;
    double phaseAccumulator;
    float envelope;  // Gain
  };

  std::vector<ActiveNote> activeNotes_;
  int maxPolyphony_ = 32;
};
```

### 4. SampleRegistry (sample_registry.h/cpp)
**Responsibility**: Instrument definitions

```cpp
class SampleRegistry {
public:
  void registerInstrument(const std::string& name, 
                         InstrumentGenerator generator);

  InstrumentGenerator getInstrument(const std::string& name);

private:
  std::map<std::string, InstrumentGenerator> instruments_;
};

// Built-in: sine wave generator
void generateSineWave(double frequencyHz, float* buffer, 
                      int numSamples, int sampleRate);
```

### 5. AudioBackend (audio_backend.h)
**Responsibility**: Interface to platform audio systems

```cpp
class AudioBackend {
public:
  virtual void initialize(int sampleRate) = 0;
  virtual void start() = 0;
  virtual void pause() = 0;
  virtual void resume() = 0;
  virtual void stop() = 0;
  virtual void fillAudioBuffer(float* buffer, int numSamples) = 0;
  virtual ~AudioBackend() = default;
};
```

## State Machine

```
IDLE
  ↓ [load]
LOADED
  ↓ [play]
PLAYING ←→ PAUSED [pause/resume]
  ↓ [stop]          ↓ [stop]
IDLE              IDLE
```

## Timing System

**Input**: Score with times in milliseconds
**Output**: Notes triggered at precise wall-clock times

```
Load: 0ms
  ├─ Note 1: 0ms
  ├─ Note 2: 500ms
  └─ Note 3: 1000ms

Playback (50ms tick):
  Tick @0ms: trigger Note 1
  Tick @50ms: (no action)
  Tick @100ms: (no action)
  ...
  Tick @500ms: trigger Note 2
  ...
  Tick @1000ms: trigger Note 3
```

## Tempo Changes

**When tempo changes**:
1. Pause playback (saves current position in time, not beats)
2. Reschedule: Convert BPM and recalculate all note timings
3. Resume from saved position

**Example** (change from 120→240 BPM at position 250ms):
```
Original (120 BPM):
  Note 0: 0ms
  Note 1: 500ms
  Note 2: 1000ms

After change to 240 BPM (timings halved):
  Note 0: 0ms
  Note 1: 250ms
  Note 2: 500ms

Continue playing from 250ms (absolute time)
→ Next note triggers at new 250ms position
```

## Live Triggers

**Real-time note playback**, independent of schedule.

```
Main thread:
  [load score]
  [play]
  
User thread (or callback):
  [trigger note A]
  [trigger note B]
  
Audio thread:
  Mix scheduled notes + live notes
  Output combined audio
```

## Threading Model

**Single-threaded design** (for simplicity):
- Main thread: state control, scheduling
- Audio callback: mixer output (quick, minimal work)
- No locks needed initially

**Future**: Can add thread-safety if needed.

## Implementation Order

1. **Sequencer**: Basic state machine, core API
2. **Scheduler**: Time tracking, note triggering
3. **Mixer**: Audio generation (sine wave), concurrent playback
4. **SampleRegistry**: Instrument registry, built-in sine
5. **MockAudioBackend**: Capture events for testing
6. **Tests**: Run and verify all behavior
7. **Platform backend**: Android Oboe (if needed)

## Example: Play a Major Scale

```cpp
// Create score: C D E F G A B C (8 notes, 1 beat each, 120 BPM)
SequencerScore score;
score.notes = {
  {"sine", 0, 500, 261.63, 0.8},    // C4
  {"sine", 500, 500, 293.66, 0.8},  // D4
  {"sine", 1000, 500, 329.63, 0.8}, // E4
  {"sine", 1500, 500, 349.23, 0.8}, // F4
  {"sine", 2000, 500, 392.00, 0.8}, // G4
  {"sine", 2500, 500, 440.00, 0.8}, // A4
  {"sine", 3000, 500, 493.88, 0.8}, // B4
  {"sine", 3500, 500, 523.25, 0.8}  // C5
};

// Play
Sequencer sequencer;
sequencer.initialize();
sequencer.loadScore(score);
sequencer.play();

// Wait for completion
// Output: Smooth, clean major scale with no jitter
```

## Testing Strategy

- **Unit tests**: Each component independently
- **Integration tests**: Full playback flow
- **Mock backend**: Verify timing without platform audio
- **Ear test**: Listen and verify no artifacts
