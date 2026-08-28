# Score Schema

Two-layer score architecture:

1. **Consumer Score** (High-level): Human-friendly, expressive
   - Time in beats, pitch in note names
   - Consumers create these
   - Converted to sequencer score at load time

2. **Sequencer Score** (Low-level): Precise, pre-calculated
   - Time in milliseconds, pitch in Hz
   - Sequencer plays these directly
   - No further conversion needed

---

## Layer 1: Consumer Score (High-Level)

**Purpose**: Users/apps create these. Expressive and human-readable.

```json
{
  "version": "1.0",
  "metadata": {
    "title": "My Song",
    "description": "A test score",
    "composer": "User"
  },
  "tempo": {
    "bpm": 120
  },
  "timeSignature": "4/4",
  "notes": [
    {
      "instrument": "sine",
      "pitch": "C4",
      "startBeat": 0.0,
      "durationBeats": 1.0,
      "velocity": 0.8
    },
    {
      "instrument": "sine",
      "pitch": "D4",
      "startBeat": 1.0,
      "durationBeats": 1.0,
      "velocity": 0.8
    },
    {
      "instrument": "sine",
      "pitch": "E4",
      "startBeat": 2.0,
      "durationBeats": 0.5,
      "velocity": 0.9,
      "swing": true,
      "swingAmount": 0.5
    },
    {
      "instrument": "sine",
      "pitch": "C4+50",
      "startBeat": 3.0,
      "durationBeats": 1.0,
      "velocity": 0.7
    }
  ]
}
```

### Consumer Score Fields

**Metadata**:
- `version`: Schema version (string, e.g., "1.0")
- `metadata`: Object with title, description, composer (optional)
- `tempo.bpm`: Beats per minute (integer)
- `timeSignature`: Time signature for context (string, e.g., "4/4")

**Per-Note**:
- `instrument`: Instrument identifier (string, e.g., "sine", "piano")
- `pitch`: Pitch in one of these formats:
  - Note name: "C4", "D4", "Bb5" (scientific pitch notation)
  - With microtones: "C4+50" (C4 plus 50 cents), "D4-25" (D4 minus 25 cents)
  - Direct frequency: Can be specified in Hz (TBD format)
- `startBeat`: Start time in beats (float, e.g., 0.0, 1.5, 2.25)
- `durationBeats`: Duration in beats (float)
- `velocity`: Volume/amplitude (0.0-1.0)
- `swing` (optional): Boolean, whether to apply swing
- `swingAmount` (optional): 0.0-1.0, swing intensity (0.0 = no swing, 1.0 = full triplet swing)
- Custom fields allowed (forward compatibility)

### Conversion to Sequencer Score

At load time, the consumer score is converted:

```
for each note in consumer_score:
  timeMs = (startBeat / bpm * 60) * 1000
  durationMs = (durationBeats / bpm * 60) * 1000
  frequencyHz = pitch_to_frequency(pitch)
  
  if swing:
    timeMs += apply_swing(timeMs, swingAmount)
  
  sequencer_note = {
    instrument: instrument,
    timeMs: timeMs,
    durationMs: durationMs,
    frequencyHz: frequencyHz,
    velocity: velocity
  }
  sequencer_score.add(sequencer_note)

sequencer_score.sort_by_time()
```

---

## Layer 2: Sequencer Score (Low-Level)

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

### Key Properties

- **Sorted by time**: Notes are pre-sorted by `timeMs`
- **Pre-calculated**: All swing, tuplets, microtones already applied
- **Ready to play**: Sequencer reads and plays, no further conversion
- **Granular**: Millisecond precision on timing, Hz precision on pitch

---

## Conversion Reference

### Pitch to Frequency

Standard formula (A4 = 440 Hz):

```
frequencyHz = 440 * 2^((semitonesFromA4) / 12)
```

**Examples**:
- C4 = 261.63 Hz
- D4 = 293.66 Hz
- E4 = 329.63 Hz
- A4 = 440.0 Hz
- C4 + 50 cents = 261.63 * 2^(0.5/1200) = 261.63 * 2^(1/2400) ≈ 262.99 Hz

### Beat to Milliseconds

```
timeMs = (startBeat / bpm * 60) * 1000
       = startBeat * 60000 / bpm
```

**Examples** (at 120 BPM):
- Beat 0.0 = 0 ms
- Beat 1.0 = 500 ms
- Beat 2.0 = 1000 ms
- Beat 2.5 = 1250 ms

### Swing

Swing shifts notes slightly off the beat in a triplet feel.

```
swingOffsetMs = durationMs * swingAmount * swing_factor
timeMs += swingOffsetMs
```

Where `swing_factor` depends on beat subdivision (TBD, typically 0.33 for triplet swing).

---

## Extensibility

- **Consumer score**: Add any fields needed (tuplets, articulation, etc.)
- **Sequencer score**: Keep minimal (time, duration, frequency, velocity only)
- **Conversion**: Consumers handle their own fields → sequencer score conversion
