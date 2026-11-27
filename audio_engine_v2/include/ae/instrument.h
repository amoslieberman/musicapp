#pragma once

#include <cstdint>
#include <vector>

namespace ae {

// Amplitude envelope shape shared by all instruments.
struct EnvelopeParams {
  float attackSeconds = 0.005f;
  float decaySeconds = 0.10f;
  float sustainLevel = 0.8f;   // 0..1
  float releaseSeconds = 0.15f;
};

// Per-voice state that an instrument reads and writes while rendering.
// The engine owns one VoiceState per voice; instruments never allocate.
struct VoiceState {
  double sampleRate = 48000.0;
  int key = 60;
  float velocity = 1.0f;

  // Oscillator state (synth instruments).
  double phase = 0.0;      // 0..1
  double phaseInc = 0.0;   // cycles per output frame

  // Sample playback state (sampled instruments).
  const int16_t* src = nullptr;
  int srcLength = 0;
  double pos = 0.0;        // read position in src, in source frames
  double rate = 1.0;       // source frames per output frame
};

// An instrument turns a voice into mono audio. Implementations must be
// real-time safe in render(): no allocation, no locks, no file I/O.
class Instrument {
public:
  virtual ~Instrument() = default;

  // Called once when a note starts. Must not allocate.
  virtual void start(VoiceState& voice, int key, float velocity, double sampleRate) const = 0;

  // Writes `frames` mono samples (added to nothing; overwritten) into out.
  // Returns the number of frames produced. Returning fewer than requested
  // means the voice has run out of audio and should be freed.
  virtual int render(VoiceState& voice, float* out, int frames) const = 0;

  virtual const EnvelopeParams& envelope() const = 0;
};

// Classic periodic waveforms. Saw and square are naive (not band-limited),
// which is fine for now but can alias at high pitches.
class SynthInstrument final : public Instrument {
public:
  enum class Waveform { Sine, Saw, Square, Triangle };

  explicit SynthInstrument(Waveform waveform, EnvelopeParams envelope = {});

  void start(VoiceState& voice, int key, float velocity, double sampleRate) const override;
  int render(VoiceState& voice, float* out, int frames) const override;
  const EnvelopeParams& envelope() const override { return envelope_; }

private:
  Waveform waveform_;
  EnvelopeParams envelope_;
};

// Plays recorded samples, pitch-shifted by key. Zones are mapped by root key:
// each key uses the zone whose root key is nearest to it.
class SampleInstrument final : public Instrument {
public:
  explicit SampleInstrument(EnvelopeParams envelope = {});

  // Takes ownership of mono signed 16-bit samples recorded at sourceRate.
  // int16 keeps memory at 2 bytes per sample, which matters for a full
  // piano set on a phone. Call only on the control thread, before the
  // instrument is assigned to a part.
  void addZone(int rootKey, std::vector<int16_t> samples, int sourceRate);

  void start(VoiceState& voice, int key, float velocity, double sampleRate) const override;
  int render(VoiceState& voice, float* out, int frames) const override;
  const EnvelopeParams& envelope() const override { return envelope_; }

  int zoneCount() const { return static_cast<int>(zones_.size()); }

private:
  struct Zone {
    int rootKey;
    int sourceRate;
    std::vector<int16_t> samples;
  };

  void rebuildKeyMap();

  EnvelopeParams envelope_;
  std::vector<Zone> zones_;
  // For each MIDI key 0..127, index into zones_ of the nearest zone.
  int keyToZone_[128];
};

}  // namespace ae
