#pragma once

#include "types.h"
#include "sample_synthesizer.h"
#include <vector>
#include <map>
#include <string>
#include <memory>

class Mixer {
public:
  void initialize(int sampleRateHz);
  void playNote(const std::string& instrument, double frequencyHz, int durationMs, double velocity);
  void fillBuffer(float* outputBuffer, int numSamples);
  void clear();

  void cacheSample(const std::string& key, const std::vector< float >& audioData);
  const std::vector< float >* getCachedSample(const std::string& key) const;

private:
  struct ActiveNote {
    std::string instrument;
    double frequencyHz;
    int remainingSamples;
    double velocity;
    std::string cacheKey;
    const std::vector< float >* cachedSample = nullptr;
    int sampleOffset = 0;
  };

  int sampleRateHz_ = 48000;
  std::vector< ActiveNote > activeNotes_;
  std::map< std::string, std::vector< float > > sampleCache_;
  std::unique_ptr< SampleSynthesizer > synthesizer_;
  static constexpr int MAX_POLYPHONY = 32;

  void generateSineWave(double frequencyHz, float* buffer, int numSamples, double velocity);
};
