#pragma once

#include <cstdint>
#include <memory>

#include "ae/instrument.h"

namespace ae {

struct EngineImpl;

constexpr int kNumParts = 16;          // independent multi-timbral parts (like MIDI channels)
constexpr int kMaxVoices = 64;         // simultaneous notes across all parts
constexpr int kMaxInstruments = 64;
constexpr uint64_t kNow = UINT64_MAX;  // "start immediately" for scheduling calls

// Events the engine reports back to the control/UI thread.
struct EngineEvent {
  enum class Kind : uint8_t { NoteOn, NoteOff, VoiceStolen, CommandDropped };
  Kind kind;
  uint8_t part;
  uint8_t key;
  uint64_t sample;  // engine clock time when the event took effect
};

// Pure audio engine: renders audio from scheduled note events. It has no
// score, no tempo, no file I/O and no device code. Drive it from any
// sequencer, a keyboard, or a recording.
//
// Threading:
//   * Control thread (one caller, e.g. UI or JNI): all setters, noteOn/Off,
//     addInstrument, pollEvent. Never blocks.
//   * Audio thread: render() only.
class Engine {
public:
  explicit Engine(int sampleRate = 48000);
  ~Engine();

  Engine(const Engine&) = delete;
  Engine& operator=(const Engine&) = delete;

  // ---- Control thread ---------------------------------------------------

  // Takes ownership of an instrument and returns its id (or -1 if full).
  // Instruments live until the Engine is destroyed, so a part can keep
  // playing an instrument safely even after it has been replaced.
  int addInstrument(std::unique_ptr<Instrument> instrument);

  // Each setter can be applied now (kNow) or at a future engine sample.
  bool setPartInstrument(int part, int instrumentId, uint64_t atSample = kNow);
  bool setPartGain(int part, float gain, uint64_t atSample = kNow);
  bool setPartPan(int part, float pan, uint64_t atSample = kNow);  // -1 left .. +1 right

  bool noteOn(int part, int key, float velocity, uint64_t atSample = kNow);
  bool noteOff(int part, int key, uint64_t atSample = kNow);
  void allNotesOff(uint64_t atSample = kNow);

  // Drops every scheduled command that has not run yet (notes and part
  // changes with a future atSample). Sounding notes are not affected.
  // Commands submitted after this call are kept.
  void cancelScheduled();

  // Returns the next event, or false if none are queued.
  bool pollEvent(EngineEvent& out);

  // Samples rendered so far. Safe to read from any thread.
  uint64_t clock() const;

  int sampleRate() const { return sampleRate_; }

  // ---- Audio thread -----------------------------------------------------

  // Renders `frames` stereo frames (interleaved L,R floats) into out.
  void render(float* interleavedStereo, int frames);

private:
  std::unique_ptr<EngineImpl> impl_;
  int sampleRate_;
};

}  // namespace ae
