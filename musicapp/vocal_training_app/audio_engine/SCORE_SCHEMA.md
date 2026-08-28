# Sequencer Score Schema

The audio sequencer accepts a single score format: **Sequencer Score**.

This is a low-level, pre-calculated format ready for playback. No further conversion needed.

**Note**: Consumers of the sequencer (apps, higher-level libraries) are responsible for converting their own score formats to this sequencer score format. That conversion logic lives in a separate library, not in the sequencer.

---

## Sequencer Score

**Purpose**: Pre-calculated, ready to play. Sequencer plays these directly.

```json
{
  "version": "1.0",
  "sampleRateHz": 48000,
  "notes": [
    {
      "instrument": "sine",
      "timeMs": 0,
      "durationMs": 500,
      "frequencyHz": 261.63,
      "velocity": 0.8
    },
    {
      "instrument": "sine",
      "timeMs": 500,
      "durationMs": 500,
      "frequencyHz": 293.66,
      "velocity": 0.8
    },
    {
      "instrument": "sine",
      "timeMs": 1000,
      "durationMs": 250,
      "frequencyHz": 329.63,
      "velocity": 0.9
    },
    {
      "instrument": "sine",
      "timeMs": 1250,
      "durationMs": 500,
      "frequencyHz": 261.63,
      "velocity": 0.7
    }
  ]
}
```

### Sequencer Score Fields

**Metadata**:
- `version`: Schema version (string)
- `sampleRateHz`: Sample rate (integer, e.g., 48000)

**Per-Note** (pre-calculated, no further conversion):
- `instrument`: Instrument identifier (string)
- `timeMs`: Start time in milliseconds (integer)
- `durationMs`: Duration in milliseconds (integer)
- `frequencyHz`: Pitch in Hz (float, e.g., 261.63 for C4)
- `velocity`: Volume (0.0-1.0)
- `fadeOutMs`: Fade-out duration in milliseconds (integer, default 50ms) - optional

### Key Properties

- **Sorted by time**: Notes are pre-sorted by `timeMs` (ascending)
- **Pre-calculated**: All swing, tuplets, microtones, BPM math already applied
- **Ready to play**: Sequencer reads and plays, no further conversion needed
- **Granular**: Millisecond precision on timing, Hz precision on pitch
- **Self-contained**: Everything needed to play is in this score

---

## Instrument Preload Specification (Optional)

For optimal audio quality with pre-synthesis, scores can specify which instruments and notes should be pre-synthesized:

```json
{
  "version": "1.0",
  "sampleRateHz": 48000,
  "instruments": [
    {
      "name": "sine",
      "type": "sine",
      "preloadNotes": [
        {
          "frequencyHz": 261.63,
          "durationMs": 500,
          "velocity": 0.8
        },
        {
          "frequencyHz": 293.66,
          "durationMs": 500,
          "velocity": 0.8
        }
      ]
    }
  ],
  "notes": [...]
}
```

### Preload Fields

**Per-instrument**:
- `name`: Instrument identifier (string, e.g., "sine")
- `type`: Instrument type (string, affects synthesis algorithm)
- `preloadNotes`: Array of note specifications to pre-synthesize

**Per-preload note**:
- `frequencyHz`: Pitch in Hz (float)
- `durationMs`: Duration in milliseconds (integer)
- `velocity`: Volume (0.0-1.0)

### Preload Benefits

- **Performance**: All audio is synthesized once at load time (OK to take 100ms)
- **Quality**: Eliminates real-time synthesis CPU cost, eliminates crackling
- **Live Triggers**: Live-triggered notes can use pre-synthesized samples if frequency/duration matches
- **Extensibility**: When new instruments are added, this schema scales

### Backwards Compatibility

- `instruments` field is **optional**
- If omitted, sequencer pre-synthesizes all unique notes from the `notes` array automatically
- Existing scores without `instruments` field work unchanged

---

## Consumer Score Conversion (External)

Consumers of the sequencer are responsible for converting their own score formats to this sequencer score.

**Example conversion** (from beat-based to millisecond-based):

```
Input: Consumer score with beats
bpm = 120
note: startBeat=1.0, durationBeats=0.5, pitch="C4"

Conversion logic (in separate library):
timeMs = startBeat * (60000 / bpm) = 1.0 * (60000 / 120) = 500 ms
durationMs = durationBeats * (60000 / bpm) = 0.5 * (60000 / 120) = 250 ms
frequencyHz = pitch_to_hz("C4") = 261.63 Hz

Output: Sequencer score note
{
  "instrument": "sine",
  "timeMs": 500,
  "durationMs": 250,
  "frequencyHz": 261.63,
  "velocity": 0.8
}
```

This conversion belongs in a separate conversion library, not in the sequencer.
