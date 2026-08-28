#pragma once

#include "types.h"
#include <vector>
#include <map>

class Mixer {
public:
  void initialize(int sampleRateHz);
  void playNote(const std::string& instrument, double frequencyHz, int durationMs, double velocity);
  void fillBuffer(float* outputBuffer, int numSamples);
  void clear();

private:
  struct ActiveNote {
    std::string instrument;
    double frequencyHz;
    int remainingSamples;
    double phaseAccumulator;
    double velocity;
  };

  int sampleRateHz_ = 48000;
  std::vector<ActiveNote> activeNotes_;
  static constexpr int MAX_POLYPHONY = 32;

  void generateSineWave(double frequencyHz, float* buffer, int numSamples, double velocity);
};
