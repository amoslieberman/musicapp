# Audio Sequencer WASM API

JavaScript/WebAssembly interface for the audio engine. Enables cross-platform audio sequencing with real-time callbacks in Node.js or browsers.

## Building

```bash
./build_wasm.sh
```

Produces:
- `build_wasm/audio_sequencer_wasm.js` - JavaScript wrapper
- `build_wasm/audio_sequencer_wasm.wasm` - WebAssembly binary

## Initialization

```javascript
import AudioSequencer from './audio_sequencer_wasm.js';

const Module = await AudioSequencer();
Module._sequencer_create();
Module._sequencer_initialize();
```

## Lifecycle Functions

### `sequencer_create()`
Creates a new sequencer instance.

### `sequencer_initialize()`
Initializes the audio backend and sample synthesis.

### `sequencer_delete()`
Cleans up and destroys the sequencer.

### `sequencer_release()`
Releases audio backend resources (stop playback and cleanup).

## Playback Control

### `sequencer_play()`
Start playback from position 0. Transitions IDLE → PLAYING.

### `sequencer_pause()`
Pause playback. Transitions PLAYING → PAUSED. Preserves position.

### `sequencer_resume()`
Resume playback from paused position. Transitions PAUSED → PLAYING.

### `sequencer_stop()`
Stop playback completely. Resets position to 0. Transitions to IDLE.

### `sequencer_setTempo(bpm)`
Set playback tempo in beats per minute.
- **bpm** (int): Beats per minute

## Score Loading

### `sequencer_loadScore(scoreJson)`
Load a score from JSON string. Pre-synthesizes all notes and caches audio.

**JSON Format:**
```json
{
  "version": "1.0",
  "sampleRateHz": 48000,
  "notes": [
    {
      "instrument": "drum",
      "timeMs": 0,
      "durationMs": 100,
      "frequencyHz": 80,
      "velocity": 0.8,
      "fadeOutMs": 50
    }
  ]
}
```

**Fields:**
- `instrument` (string): Instrument name ("drum", "piano", "sine", etc.)
- `timeMs` (int): When note starts (milliseconds from score start)
- `durationMs` (int): How long note plays (milliseconds)
- `frequencyHz` (double): Pitch in Hz (e.g., 261.63 for C4)
- `velocity` (double): Volume 0.0-1.0
- `fadeOutMs` (int, optional): Fade-out envelope (default 50ms)

## Live Triggering

### `sequencer_triggerNote(instrument, frequencyHz, durationMs, velocity)`
Trigger a single note immediately (polyphonic).

- **instrument** (string): Instrument type
- **frequencyHz** (double): Pitch in Hz
- **durationMs** (int): Duration in milliseconds
- **velocity** (double): Volume 0.0-1.0

**Example:**
```javascript
Module._sequencer_triggerNote("drum", 80, 100, 0.8);  // Kick drum
```

## Real-Time Event Callbacks

### `sequencer_setEventCallback(callback)`
Register callback fired when notes trigger. **Called from real-time audio thread** - keep callback fast (<1ms).

**Callback receives `NoteEventData` struct:**
```c
typedef struct {
  const char* instrument;      // Instrument name
  double frequencyHz;          // Frequency in Hz
  double positionSeconds;      // Position in score (seconds)
  long long timestampMs;       // Epoch milliseconds
} NoteEventData;
```

**JavaScript Example:**
```javascript
const eventCallback = (event) => {
  console.log(`Note: ${event.instrument} @ ${event.frequencyHz}Hz`);
};

Module._sequencer_setEventCallback(eventCallback);
```

## Status Queries

### `sequencer_getState()` → int
Returns current state:
- `0` = IDLE (stopped)
- `1` = LOADED (score loaded, not playing)
- `2` = PLAYING (actively playing)
- `3` = PAUSED (paused)

### `sequencer_getPosition()` → double
Returns current playback position in seconds (float).

### `sequencer_isPlaying()` → int
Returns 1 if playing, 0 otherwise.

## Audio Buffer Access

### `mixer_fillBuffer(buffer, numSamples)`
Fill audio buffer with samples. Call from Web Audio worklet.

- **buffer** (float*): Pointer to output buffer
- **numSamples** (int): Number of samples to generate

### `mixer_clear()`
Clear mixer state (silence all active notes).

## Memory Management

### `allocate_buffer(numSamples)` → float*
Allocate heap memory for audio buffer (float array).

### `free_buffer(buffer)`
Free allocated buffer.

## Web Audio Integration

```javascript
const audioContext = new AudioContext();
const worklet = await audioContext.audioWorklet.addModule('worklet.js');
const node = new AudioWorkletNode(audioContext, 'audio-processor', {
  processorOptions: { module: Module }
});
node.connect(audioContext.destination);
```

**Worklet processor (worklet.js):**
```javascript
class AudioProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.module = options.processorOptions.module;
  }

  process(inputs, outputs, parameters) {
    const outputBuffer = outputs[0][0];
    this.module._mixer_fillBuffer(outputBuffer.byteOffset, outputBuffer.length);
    return true;
  }
}
registerProcessor('audio-processor', AudioProcessor);
```

## Performance

- **Latency**: <5ms from trigger to audio output (depends on buffer size)
- **Polyphony**: Unlimited concurrent notes
- **Synthesis**: Pre-computed at score load time (100ms acceptable)
- **Real-time path**: Zero synthesis, pure sample playback

## Example: Simple Drum Pattern

```javascript
import AudioSequencer from './audio_sequencer_wasm.js';

const Module = await AudioSequencer();
Module._sequencer_create();
Module._sequencer_initialize();

// Register event callback
Module._sequencer_setEventCallback((event) => {
  console.log(`🎶 ${event.instrument}`);
});

// Load drum pattern
const score = {
  version: "1.0",
  sampleRateHz: 48000,
  notes: [
    {instrument: "drum", timeMs: 0, durationMs: 100, frequencyHz: 80, velocity: 0.8},
    {instrument: "drum", timeMs: 250, durationMs: 100, frequencyHz: 150, velocity: 0.7},
    {instrument: "drum", timeMs: 500, durationMs: 100, frequencyHz: 200, velocity: 0.6}
  ]
};

const scorePtr = Module.allocate(
  Module.intArrayFromString(JSON.stringify(score)),
  'i8',
  Module.ALLOC_NORMAL
);
Module._sequencer_loadScore(scorePtr);
Module._free(scorePtr);

// Play
Module._sequencer_play();
```

## Troubleshooting

**Module not loading:**
- Ensure both .js and .wasm files are in same directory
- Check CORS headers in browser
- Try loading with `await import()` instead of `<script>`

**No audio output:**
- Call `sequencer_initialize()` after `sequencer_create()`
- Connect output to Web Audio destination
- Check browser console for errors

**Crackling/artifacts:**
- Reduce buffer size for lower latency
- Verify sample rates match (48kHz default)
- Check CPU usage - synthesis takes time

**Events not firing:**
- Verify callback is registered before loading score
- Keep callback function fast (<1ms)
- Check event log in browser console
