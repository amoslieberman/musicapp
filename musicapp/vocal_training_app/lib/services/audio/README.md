# Audio Services Layer

## Purpose
Handles audio playback scheduling and synthesis. Decoupled from UI and Score data structures.

## Components

### `audio_event.dart`
Represents a discrete audio event (note on/off).
- `type`: noteOn or noteOff
- `timeInSeconds`: When this event fires
- `pitch`: Note name (C4, D#5, etc.)
- `velocity`: Volume (0.0-1.0)

### `audio_backend.dart`
Abstract interface over audio playback. Implementations can use different libraries:
- Mock backend (for testing)
- `audioplayers` backend (Phase 2)
- Native audio backend (Phase 3+)

### `audio_scheduler.dart`
Timing engine. Converts absolute timestamps to playback events.
- Poll-based (50ms ticks)
- Decoupled from UI
- Fires events as time passes

### `audio_engine.dart`
Main orchestrator. Converts Score → AudioEvents → scheduled playback.
- `schedule(score)` — Convert score to events
- `play()` — Start playback
- `stop()` — Stop and reset
- Event listeners for UI feedback

## Design Principles

- **Decoupled from UI**: No Flutter imports, no state management
- **Testable**: Can test timing without audio backend
- **Event-driven**: UI subscribes to playback events
- **Extensible**: AudioBackend can be swapped

## Playback Flow

```
Score (JSON)
  ↓
AudioEngine.schedule()
  ├─ Convert notes → noteOn/noteOff events
  ├─ Sort by timestamp
  ├─ Store in AudioScheduler
  ↓
AudioScheduler timer starts (50ms ticks)
  ├─ Check if next event should fire
  ├─ Call AudioEngine._fireEvent()
  ├─ AudioEngine sends to AudioBackend (playNote/stopNote)
  ├─ AudioEngine notifies listeners (UI)
  ↓
UI updates (playback position, current note, etc.)
```

## Phase 1 vs Phase 2

**Phase 1 (now):**
- AudioEngine + AudioScheduler + MockBackend
- Logs events to console
- Tests verify timing logic
- Play button triggers scheduler

**Phase 2 (next):**
- Real audio synthesis (sine wave, samples)
- Connect AudioBackend to `audioplayers`
- Pitch-to-frequency conversion
- Volume control

## Testing Strategy

- Unit tests for AudioScheduler timing
- Unit tests for Score → Event conversion
- Mock backend for integration tests
- No actual audio during testing
