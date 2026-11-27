#include "ae/instrument.h"

#include <cmath>
#include <cstdlib>

namespace ae {

namespace {
constexpr double kTwoPi = 6.283185307179586;

inline double keyToFrequency(int key) {
  return 440.0 * std::pow(2.0, (key - 69) / 12.0);
}
}  // namespace

// ---------------------------------------------------------------- Synth

SynthInstrument::SynthInstrument(Waveform waveform, EnvelopeParams envelope)
    : waveform_(waveform), envelope_(envelope) {}

void SynthInstrument::start(VoiceState& voice, int key, float velocity, double sampleRate) const {
  voice.sampleRate = sampleRate;
  voice.key = key;
  voice.velocity = velocity;
  voice.phase = 0.0;
  voice.phaseInc = keyToFrequency(key) / sampleRate;
}

int SynthInstrument::render(VoiceState& voice, float* out, int frames) const {
  double phase = voice.phase;
  const double inc = voice.phaseInc;
  constexpr float kLevel = 0.25f;

  for (int i = 0; i < frames; ++i) {
    float s = 0.0f;
    switch (waveform_) {
      case Waveform::Sine:
        s = static_cast<float>(std::sin(kTwoPi * phase));
        break;
      case Waveform::Saw:
        s = static_cast<float>(2.0 * phase - 1.0);
        break;
      case Waveform::Square:
        s = phase < 0.5 ? 1.0f : -1.0f;
        break;
      case Waveform::Triangle:
        s = static_cast<float>(4.0 * std::fabs(phase - 0.5) - 1.0);
        break;
    }
    out[i] = s * kLevel;

    phase += inc;
    if (phase >= 1.0) {
      phase -= 1.0;
    }
  }

  voice.phase = phase;
  return frames;  // synths sustain until the envelope releases them
}

// -------------------------------------------------------------- Sampler

SampleInstrument::SampleInstrument(EnvelopeParams envelope) : envelope_(envelope) {
  for (int& z : keyToZone_) {
    z = -1;
  }
}

void SampleInstrument::addZone(int rootKey, std::vector<int16_t> samples, int sourceRate) {
  zones_.push_back(Zone{rootKey, sourceRate, std::move(samples)});
  rebuildKeyMap();
}

void SampleInstrument::rebuildKeyMap() {
  for (int key = 0; key < 128; ++key) {
    int best = -1;
    int bestDistance = 1000;
    for (int z = 0; z < static_cast<int>(zones_.size()); ++z) {
      int distance = std::abs(key - zones_[z].rootKey);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = z;
      }
    }
    keyToZone_[key] = best;
  }
}

void SampleInstrument::start(VoiceState& voice, int key, float velocity, double sampleRate) const {
  voice.sampleRate = sampleRate;
  voice.key = key;
  voice.velocity = velocity;
  voice.pos = 0.0;

  const int clampedKey = key < 0 ? 0 : (key > 127 ? 127 : key);
  const int zoneIndex = keyToZone_[clampedKey];
  if (zoneIndex < 0) {
    voice.src = nullptr;
    voice.srcLength = 0;
    voice.rate = 0.0;
    return;
  }

  const Zone& zone = zones_[zoneIndex];
  voice.src = zone.samples.data();
  voice.srcLength = static_cast<int>(zone.samples.size());
  // Pitch shift by semitones from the zone's root, then correct for the
  // difference between the recording's rate and the engine's rate.
  const double semitones = key - zone.rootKey;
  voice.rate = std::pow(2.0, semitones / 12.0) *
               (static_cast<double>(zone.sourceRate) / sampleRate);
}

int SampleInstrument::render(VoiceState& voice, float* out, int frames) const {
  if (voice.src == nullptr) {
    return 0;
  }

  constexpr float kScale = 1.0f / 32768.0f;
  int i = 0;
  for (; i < frames; ++i) {
    const int index = static_cast<int>(voice.pos);
    if (index >= voice.srcLength) {
      break;  // ran out of audio
    }
    const float a = voice.src[index] * kScale;
    const float b = (index + 1 < voice.srcLength) ? voice.src[index + 1] * kScale : 0.0f;
    const float frac = static_cast<float>(voice.pos - index);
    out[i] = a + (b - a) * frac;  // linear interpolation
    voice.pos += voice.rate;
  }
  return i;
}

}  // namespace ae
