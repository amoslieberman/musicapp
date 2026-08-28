# Audio Sequencer Architecture

## Overview

The audio sequencer uses a **pre-rendered buffer architecture** for sample-accurate, deterministic audio playback without real-time generation overhead.

**Key Principle:** Pre-calculate all audio upfront, then playback is just memory access (zero variable latency).

## Design Goals

- ✓ Sample-accurate timing (no variable latency)
- ✓ Deterministic callbacks (~2-3ms, constant)
- ✓ Support tempo changes without playback artifacts
- ✓ Clean state management (pause/resume/stop)
- ✓ Professional DAW-standard implementation

## State Machine

```
States: IDLE → LOADED → PLAYING
                 ↓        ↓
               (BPM)   PAUSED
                 ↓        ↓
              LOADED ← (resume)

IDLE:
  - No score loaded
  - No buffer allocated

LOADED:
  - Score loaded, samples in cache
  - Pre-rendered buffer ready
  - Can play() or setBpm()

PLAYING:
  - Audio stream active
  - Callback delivering samples
  - Can pause() or stop()

PAUSED:
  - Audio stream paused
  - currentBeatPosition saved
  - Can resume() or setBpm()
```

## Core Concept: Beat-Based Tracking

All playback position is tracked in **beats**, not frames. This decouples playback position from the audio buffer, allowing BPM changes without losing place.

**Beat Position:** Represents location in song as number of beats from start.
- Beat 0.0 = start of song
- Beat 4.0 = after 4 beats
- Independent of BPM or sample rate

**Frame Position:** Location in audio buffer as number of samples.
- Calculated from beat position: `frame = beat * (60/BPM) * sampleRate`
- Changes when BPM changes
- Implementation detail, not exposed to user

## Pre-Rendering Algorithm

When a score is loaded or BPM changes:

```
1. Calculate framesPerBeat = (60 / BPM) * sampleRate
   Example at 120 BPM: (60/120) * 44100 = 22,050 frames/beat

2. Allocate buffer: totalFrames = scoreEndBeat * framesPerBeat
   Example: 12-beat song at 120 BPM = 12 * 22,050 = 264,600 frames

3. For each note in score:
   a. Calculate: noteStartFrame = note.startTime * framesPerBeat
   b. Calculate: noteDurationFrames = note.duration * framesPerBeat
   c. Mix note's samples into buffer[noteStartFrame..noteEndFrame]

4. Normalize entire buffer to prevent clipping
   - Find max sample value
   - Scale all samples if max > 1.0
   - Keep headroom (scale to 0.95)

5. Buffer is ready for playback
   - Time: ~500ms-2s depending on song length
   - Memory: ~10 bytes per frame (mono float32)
   - 8-second song: ~3.5 MB
```

## Callback (Real-Time)

Runs every ~100ms when audio stream needs samples.

**Latency:** ~2-3ms constant (just memory access, no calculation)

```cpp
onAudioReady(outputBuffer, numFrames) {
    int64_t currentFrame = stream->getFramesRead();
    
    // Calculate offset if resuming from pause
    int offsetFrame = 0;
    if (currentBeatPosition > 0) {
        offsetFrame = currentBeatPosition * framesPerBeat;
    }
    
    // Copy pre-rendered samples
    for (i in 0..numFrames) {
        frameIndex = currentFrame + offsetFrame + i;
        outputBuffer[i] = preRenderedBuffer[frameIndex];
    }
}
```

**No calculation, no generation, just data access.**

## State Transitions

### scheduleScore(Score)
- **When:** User selects a score
- **What:**
  1. Load all piano samples into cache
  2. Store score notes (beat positions)
  3. Pre-render entire buffer at current BPM
  4. Transition to LOADED
- **Time:** 500ms-2s (happens once per score)
- **User sees:** Loading spinner, then ready to play

### play()
- **When:** User presses play
- **What:**
  1. Reset currentBeatPosition = 0.0
  2. Start audio stream
  3. Transition to PLAYING
- **Time:** <10ms
- **Latency:** First samples play ~20ms after press

### pause()
- **When:** User pauses mid-playback
- **What:**
  1. Get current frame from stream
  2. Convert to beat position: `currentBeatPosition = frame / framesPerBeat`
  3. Stop audio stream
  4. Transition to PAUSED
- **Time:** <5ms
- **Beat position saved:** Ready to resume from exact spot

### resume()
- **When:** User resumes from pause
- **What:**
  1. Restart audio stream
  2. Callback automatically uses saved currentBeatPosition as offset
  3. Transition to PLAYING
- **Time:** <10ms
- **Playback:** Continues from saved beat position

### setBpm(int newBpm)
- **When:** User changes tempo slider
- **What:**
  1. Pause playback (saves currentBeatPosition in beats)
  2. Update BPM
  3. Pre-render entire buffer with new BPM
  4. Transition to LOADED
- **Time:** 500ms-2s (re-render)
- **Result:** User can resume() from same beat in new tempo

### stop()
- **When:** User presses stop or score finishes
- **What:**
  1. Stop audio stream
  2. Close stream
  3. Reset currentBeatPosition = 0.0
  4. Transition to IDLE
- **Time:** <5ms
- **Ready for:** Loading new score

## Tempo Change Flow

Example: User at beat 4.0, changes from 120 BPM to 240 BPM

```
Before:
├─ currentBeatPosition = 4.0
├─ currentBpm = 120
├─ framesPerBeat = 22,050
└─ preRenderedBuffer calculated for 120 BPM

User changes BPM:
├─ pause() called
│  └─ currentBeatPosition stays 4.0 (in beats)
├─ currentBpm = 240
├─ preRenderBuffer()
│  └─ framesPerBeat = 11,025 (half, because 2x tempo)
│  └─ All notes recalculated at new frame positions
│  └─ Buffer is smaller (half duration at 2x speed)
├─ Transition to LOADED

User resumes:
├─ resume() called
├─ Callback calculates: offsetFrame = 4.0 * 11,025 = 44,100
├─ Continues from beat 4.0 in new buffer
└─ Audio at 240 BPM
```

**Beat position (4.0) never changes, only frame positions.**

## Data Structures

```cpp
class AudioSequencer {
    // State
    enum class State { IDLE, LOADED, PLAYING, PAUSED };
    State state = State::IDLE;
    
    // Beat tracking (frame-independent)
    double currentBeatPosition = 0.0;
    
    // Pre-rendered audio
    float* preRenderedBuffer = nullptr;
    int preRenderedFrames = 0;
    
    // Score definition (beat-based)
    std::vector<AudioNote> scoreNotes;  // startTime in beats
    
    // Settings
    int currentBpm = 120;
    int outputSampleRate = 44100;
    
    // Audio stream
    std::shared_ptr<oboe::AudioStream> stream;
    std::unique_ptr<OboeAudioCallback> callback;
    
    // Samples cache (preloaded)
    std::map<std::string, AudioSample> sampleCache;
};
```

## Timing Characteristics

| Operation | Duration | Latency | Notes |
|-----------|----------|---------|-------|
| Load score (scheduleScore) | 500ms-2s | - | One-time, happens once |
| Play | <10ms | ~20ms | First samples heard 20ms after press |
| Pause | <5ms | - | Instant |
| Resume | <10ms | ~5ms | Continues from saved position |
| Change BPM | 500ms-2s | - | Includes re-render, user paused |
| Callback execution | ~2-3ms constant | - | Just memory access, no generation |

## Memory Usage

```
8-second song:
├─ Pre-rendered buffer: 8s * 44100 Hz * 4 bytes = 1.4 MB
├─ Score notes: 50 notes * ~100 bytes = 5 KB
├─ Samples cache: depends on unique pitches
│  └─ 12 piano notes * 0.5-1s each * 44100 * 4 = ~25 MB
└─ Total: ~26.5 MB per score (very reasonable)
```

## Error Handling

```cpp
// BPM changes while playing
setState(PLAYING) && setBpm(240)
└─ pause() called automatically
└─ Pre-render begins
└─ Resume available when ready

// Score ends
currentFrame >= preRenderedFrames
└─ Callback returns silence
└─ onPositionUpdated callback notifies UI
└─ UI can auto-stop if needed

// Stream errors
requestStart() fails
└─ Log error, stay in state
└─ User can retry or switch to different score
```

## Advantages Over Real-Time Generation

| Aspect | Real-Time Generation | Pre-Rendered |
|--------|-------------------|----------------|
| Callback time | Variable (20-100ms) | Constant (2-3ms) |
| Latency | Variable | Predictable |
| BPM change | Glitches | Clean transition |
| CPU during playback | ~50% | ~5% |
| Timing accuracy | ±20ms | ±1ms |
| Suitable for singing along | Marginal | Excellent |

## Future Enhancements

- Streaming: For very long songs (>1 hour), could stream pre-rendered chunks
- Caching: Cache pre-rendered buffers by (scoreId, BPM) for instant tempo changes
- GPU rendering: Pre-render on GPU for faster processing
- Real-time effects: Add effects/reverb to pre-rendered buffer
