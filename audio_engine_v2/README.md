# Audio Engine v2

A pure, real-time audio engine. It renders notes; it knows nothing about
scores, tempo, files, or UI.

- **Synth and sampled instruments.** `SynthInstrument` (sine, saw, square,
  triangle) and `SampleInstrument` (recorded samples mapped by root key, with
  pitch shifting).
- **Multi-timbral.** 16 independent parts. Each part has its own instrument,
  gain, and pan, and parts can play at the same time.
- **Polyphonic.** Up to 64 voices across all parts, with voice stealing.
- **Sample-accurate scheduling.** Notes can start or stop at any engine sample.
- **Events out.** NoteOn, NoteOff, and VoiceStolen events carry the sample
  time they took effect, for driving a UI.

## Layout

| Path | Purpose |
| --- | --- |
| `include/ae/engine.h` | Public engine API |
| `include/ae/instrument.h` | Instrument interface, synth and sampler |
| `include/ae/spsc_ring.h` | Lock-free queue used between threads |
| `include/ae/sequencer.h` | Score, tempo map, and sequencer |
| `src/` | Engine, instrument, and sequencer implementation |
| `tests/test_engine.cpp` | Engine tests (`ae_tests`) |
| `tests/test_sequencer.cpp` | Sequencer tests, checked to the sample (`ae_sequencer_tests`) |
| `tools/player.cpp` | Demo: plays a score through the sequencer, real-time (with stdin commands) or `--render` to WAV |
| `third_party/miniaudio.h` | Vendored miniaudio (device output and decoding, used by tools only) |

## Threading

- **Control thread** (one caller, e.g. the UI or JNI thread): setters,
  `noteOn`/`noteOff`, `addInstrument`, `pollEvent`. These never block; they
  push commands into a lock-free queue.
- **Audio thread**: `render()` only. It does no allocation, locking, or I/O.

## Sequencer

The engine plays notes at the samples it is given. It has no notion of a
score or a tempo. `ae::Sequencer` (in `ae/sequencer.h`) provides that layer:

- `Score` holds notes in **beats** (part, key, velocity, length).
- `TempoMap` converts beats to engine samples and back. Each tempo change is a
  segment, so beats stay continuous across changes.
- `Sequencer` queues notes into the engine about 0.1 s ahead, each with its
  exact sample time. Timing depends on the sample, not on how often `tick()`
  runs, as long as `tick()` runs more often than the lookahead.
- `setBpm` changes tempo at the playhead. The sequencer cancels the notes it
  queued at the old tempo and queues them again at the new one. Notes that
  were sounding keep their note-off at the new time.
- `pause` releases sounding notes and cancels the queue. `play` resumes from
  the playhead.
- Live notes go straight to `Engine::noteOn`/`noteOff` and sound alongside
  the score.

For visual sync, poll `Engine::pollEvent`. Each NoteOn event has the sample it
took effect at. `Sequencer::beatAt(sample)` gives the beat, which is the
position to highlight.

Threading: `Sequencer` calls run on the same control thread as the engine.
Call `tick()` every 10 to 20 ms.

## Usage

```cpp
ae::Engine engine(48000);
int piano = engine.addInstrument(std::move(sampler));    // SampleInstrument
int pad   = engine.addInstrument(std::make_unique<ae::SynthInstrument>(
                ae::SynthInstrument::Waveform::Triangle));
engine.setPartInstrument(0, piano);
engine.setPartInstrument(1, pad);

engine.noteOn(0, 60, 0.8f);                       // now
engine.noteOn(1, 64, 0.3f, engine.clock() + 4800); // 0.1 s from now
engine.noteOff(0, 60);

// Audio callback:
engine.render(outInterleavedStereo, frames);

// UI thread:
ae::EngineEvent ev;
while (engine.pollEvent(ev)) { /* highlight key ev.key at ev.sample */ }
```

## Build and test

```bash
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build
./build/ae_tests
./build/ae_sequencer_tests
./build/ae_player --render song.wav 12   # render the demo to WAV
./build/ae_player                        # play through the default device
```

Demo commands on stdin, in real-time mode: `p` (pause or resume),
`bpm N`, `seek BEAT`, `n KEY` (live note), `q` (quit).

## Known limits

- Saw and square waves are naive (not band-limited), so they can alias at high pitches.
- Sample playback uses linear interpolation and has no loop points.
- No effects (reverb, filters, EQ) yet.
- The demo decodes MP3s at startup on the desktop. On Android, samples should be
  pre-decoded into raw PCM assets.
- The command queue holds 1024 pending events. The sequencer only queues about
  one lookahead ahead, so this is only a limit for very dense passages (more than
  about 1000 note events in 0.1 s). The engine reports `CommandDropped` when that happens.
- A pause releases the notes that are sounding. A tempo change keeps them
  sounding and moves their note-off to the new tempo. Either change takes effect
  within one lookahead (0.1 s by default).
- Live and score notes on the same key and part share a note-off, so a live
  `noteOff` can end a score note on that key.
