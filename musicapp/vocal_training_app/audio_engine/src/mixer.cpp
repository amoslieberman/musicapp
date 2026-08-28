#include "mixer.h"
#include <cmath>
#include <algorithm>
#include <iostream>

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

  std::string cacheKey = std::to_string(static_cast<int>(frequencyHz * 100)) + "_" +
                        std::to_string(durationMs) + "_" +
                        std::to_string(static_cast<int>(velocity * 100));

  const std::vector< float >* cachedSample = getCachedSample(cacheKey);

  if (cachedSample) {
    std::cout << "   Using cached sample: " << cacheKey << " (" << cachedSample->size() << " samples)\n";
  } else {
    std::cout << "   Cache MISS - synthesizing on-the-fly: " << cacheKey << "\n";
  }

  activeNotes_.push_back({
    instrument,
    frequencyHz,
    durationSamples,
    0.0,
    velocity,
    cacheKey,
    cachedSample,
    0
  });
}

void Mixer::fillBuffer(float* outputBuffer, int numSamples) {
  for (int i = 0; i < numSamples; i++) {
    outputBuffer[i] = 0.0f;
  }

  std::vector< ActiveNote > stillActive;

  for (auto& note : activeNotes_) {
    int samplesToPlay = std::min(numSamples, note.remainingSamples);

    if (note.cachedSample != nullptr && note.cachedSample->size() > 0) {
      for (int i = 0; i < samplesToPlay; i++) {
        int sampleIdx = note.sampleOffset + i;
        if (sampleIdx < static_cast<int>(note.cachedSample->size())) {
          outputBuffer[i] += (*note.cachedSample)[sampleIdx];
        }
      }
      note.sampleOffset += samplesToPlay;
    } else {
      float tempBuffer[samplesToPlay];
      for (int i = 0; i < samplesToPlay; i++) {
        tempBuffer[i] = 0.0f;
      }

      generateSineWave(note.frequencyHz, tempBuffer, samplesToPlay, note.velocity);

      for (int i = 0; i < samplesToPlay; i++) {
        outputBuffer[i] += tempBuffer[i];
      }
    }

    note.remainingSamples -= samplesToPlay;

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
