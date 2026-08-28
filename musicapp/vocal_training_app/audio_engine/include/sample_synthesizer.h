#pragma once

#include <vector>
#include <map>
#include <string>

class SampleSynthesizer {
public:
  SampleSynthesizer(int sampleRateHz = 48000);

  std::vector<float> synthesizeNote(double frequencyHz, int durationMs, double velocity);

  std::map<std::string, std::vector< float > > synthesizeInstrumentNotes(
    const std::vector<double>& frequenciesHz,
    int durationMs,
    double velocity
  );

private:
  int sampleRateHz_;

  std::vector<float> generateSineWave(double frequencyHz, int durationSamples, double velocity);
};
