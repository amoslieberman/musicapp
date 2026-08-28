#include "mixer.h"
#include <cmath>
#include <algorithm>

constexpr double PI = 3.14159265359;

void Mixer::initialize(int sampleRateHz) {
  sampleRateHz_ = sampleRateHz;
  activeNotes_.clear();
}

void Mixer::playNote(const std::string& instrument, double frequencyHz, int durationMs, double velocity) {
  if (activeNotes_.size() >= MAX_POLYPHONY) {
    return;
  }

  int durationSamples = (durationMs * sampleRateHz_) / 1000;

  activeNotes_.push_back({
    instrument,
    frequencyHz,
    durationSamples,
    0.0,
    velocity
  });
}

void Mixer::fillBuffer(float* outputBuffer, int numSamples) {
  for (int i = 0; i < numSamples; i++) {
    outputBuffer[i] = 0.0f;
  }

  std::vector<ActiveNote> stillActive;

  for (auto& note : activeNotes_) {
    int samplesToGenerate = std::min(numSamples, note.remainingSamples);

    float tempBuffer[samplesToGenerate];
    for (int i = 0; i < samplesToGenerate; i++) {
      tempBuffer[i] = 0.0f;
    }

    generateSineWave(note.frequencyHz, tempBuffer, samplesToGenerate, note.velocity);

    for (int i = 0; i < samplesToGenerate; i++) {
      outputBuffer[i] += tempBuffer[i];
    }

    note.remainingSamples -= samplesToGenerate;

    if (note.remainingSamples > 0) {
      stillActive.push_back(note);
    }
  }

  activeNotes_ = stillActive;

  for (int i = 0; i < numSamples; i++) {
    outputBuffer[i] = std::clamp(outputBuffer[i], -1.0f, 1.0f);
  }
}

void Mixer::generateSineWave(double frequencyHz, float* buffer, int numSamples, double velocity) {
  double phaseIncrement = 2.0 * PI * frequencyHz / sampleRateHz_;
  static double phaseAccumulator = 0.0;

  for (int i = 0; i < numSamples; i++) {
    double sample = std::sin(phaseAccumulator);
    buffer[i] = static_cast<float>(sample * velocity * 0.3);
    phaseAccumulator += phaseIncrement;
  }
}

void Mixer::clear() {
  activeNotes_.clear();
}

void Mixer::cacheSample(const std::string& key, const std::vector< float >& audioData) {
  sampleCache_[key] = audioData;
}

const std::vector< float >* Mixer::getCachedSample(const std::string& key) const {
  auto it = sampleCache_.find(key);
  if (it != sampleCache_.end()) {
    return &it->second;
  }
  return nullptr;
}
